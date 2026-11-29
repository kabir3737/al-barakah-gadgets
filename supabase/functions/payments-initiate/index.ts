// payments-initiate — create a real payment session with a gateway.
//
// POST { orderId, method: 'sslcommerz' | 'bkash' | 'nagad' }
// Auth: the signed-in customer who placed the order (or an admin).
// Returns { gatewayUrl, transactionId } — the shop redirects the
// customer to gatewayUrl to pay.
//
// Security, by design:
//  * The amount always comes from the order row in the database —
//    never from the request body. A tampered amount is impossible.
//  * No payment is ever marked Paid here. Only the callback
//    function (after server-side verification with the gateway)
//    settles a payment, through the idempotent
//    apply_payment_result() database function.
//  * Every attempt is a row in public.payments with its own unique
//    transaction_id, so a duplicate payment can never be recorded
//    twice and every attempt is visible in the admin dashboard.
//  * All gateway secrets live in Edge Function secrets — the
//    frontend never sees them.
import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'
import { handleCors } from '../_shared/cors.ts'
import { requireEnv } from '../_shared/env.ts'
import { authedUser, isAdminUser, serviceClient } from '../_shared/db.ts'
import { errorJson, json, randomHex } from '../_shared/http.ts'
import { initiateSslcommerz } from '../_shared/gateways/sslcommerz.ts'
import { createBkashPayment } from '../_shared/gateways/bkash.ts'
import { createNagadPayment } from '../_shared/gateways/nagad.ts'

type Gateway = 'sslcommerz' | 'bkash' | 'nagad'

function callbackBase(): string {
  const url = requireEnv('SUPABASE_URL')
  return `${url.replace(/\/$/, '')}/functions/v1/payments-callback`
}

serve(async (req) => {
  const cors = handleCors(req)
  if (cors) return cors
  if (req.method !== 'POST') return errorJson('Method not allowed', 405)

  try {
    const user = await authedUser(req)
    if (!user) return errorJson('Please sign in to pay for this order.', 401)

    const body = (await req.json()) as { orderId?: unknown; method?: unknown }
    const orderId = typeof body.orderId === 'string' ? body.orderId : ''
    const method = body.method as Gateway
    if (!orderId) return errorJson('orderId is required.', 400)
    if (!['sslcommerz', 'bkash', 'nagad'].includes(method)) {
      return errorJson(`Unsupported payment method: ${String(body.method)}`, 400)
    }

    const service = serviceClient()
    const { data: order, error: orderError } = await service
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .single()
    if (orderError || !order) return errorJson('Order not found.', 404)

    const isOwner =
      order.user_id === user.id ||
      (typeof order.customer_email === 'string' &&
        order.customer_email.toLowerCase() === (user.email ?? '').toLowerCase())
    const isAdmin = await isAdminUser(service, user.id)
    if (!isOwner && !isAdmin) return errorJson('This order belongs to another account.', 403)

    if (order.payment_status === 'Paid') {
      return errorJson('This order is already paid.', 409)
    }
    if (order.status === 'Cancelled') {
      return errorJson('This order was cancelled.', 409)
    }
    if (order.payment_method === 'cod') {
      return errorJson('Cash on Delivery orders do not use a payment gateway.', 400)
    }
    if (order.payment_method !== method) {
      return errorJson(
        `This order was placed with ${order.payment_method}; it cannot be paid with ${method}.`,
        400,
      )
    }

    // A paid payment for this order already exists — never pay twice.
    const { data: paid } = await service
      .from('payments')
      .select('id')
      .eq('order_id', orderId)
      .eq('status', 'paid')
      .limit(1)
    if (paid && paid.length > 0) {
      return errorJson('This order is already paid.', 409)
    }

    const amount = Number(order.total_amount)
    if (!Number.isFinite(amount) || amount <= 0) {
      return errorJson('This order has no payable amount.', 400)
    }

    const transactionId = `TXN-${orderId}-${randomHex(3)}`
    const { error: insertError } = await service.from('payments').insert({
      order_id: orderId,
      gateway: method,
      transaction_id: transactionId,
      amount,
      currency: 'BDT',
      status: 'initiated',
      payload: {},
    })
    if (insertError) {
      return errorJson(`Could not record the payment attempt: ${insertError.message}`, 500)
    }

    const cb = callbackBase()
    const delivery = (order.delivery_address ?? {}) as Record<string, unknown>
    const customerAddress = [
      delivery.address,
      delivery.area,
      delivery.district,
      delivery.division,
    ]
      .filter(Boolean)
      .join(', ')

    try {
      if (method === 'sslcommerz') {
        const init = await initiateSslcommerz({
          tranId: transactionId,
          amount,
          customerName: String(order.customer_name ?? ''),
          customerEmail: (order.customer_email as string | null) ?? undefined,
          customerPhone: String(order.customer_phone ?? ''),
          customerAddress,
          successUrl: `${cb}?gateway=sslcommerz&outcome=success`,
          failUrl: `${cb}?gateway=sslcommerz&outcome=failed`,
          cancelUrl: `${cb}?gateway=sslcommerz&outcome=cancelled`,
          ipnUrl: `${cb}?gateway=sslcommerz&ipn=1`,
        })
        await service
          .from('payments')
          .update({ payload: { gateway_url: init.gatewayUrl, session_key: init.sessionKey } })
          .eq('transaction_id', transactionId)
        return json({ gatewayUrl: init.gatewayUrl, transactionId, gateway: method })
      }

      if (method === 'bkash') {
        const created = await createBkashPayment({
          amount,
          invoice: orderId,
          callbackUrl: `${cb}?gateway=bkash&txn=${encodeURIComponent(transactionId)}`,
          payerReference: String(order.customer_phone ?? orderId),
        })
        await service
          .from('payments')
          .update({
            gateway_ref: created.paymentID,
            payload: { gateway_url: created.bkashURL, payment_id: created.paymentID },
          })
          .eq('transaction_id', transactionId)
        return json({ gatewayUrl: created.bkashURL, transactionId, gateway: method })
      }

      // nagad — Nagad's orderId is capped at 20 characters, so derive
      // a short unique ref from the transaction id (keeps the random
      // suffix, so it stays unique) and store it for verification.
      const nagadOrderId = `N${transactionId.replace(/[^A-Za-z0-9]/g, '').slice(-19)}`
      const clientIp = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? '0.0.0.0'
      const created = await createNagadPayment({
        orderId: nagadOrderId,
        amount,
        callbackUrl: `${cb}?gateway=nagad&txn=${encodeURIComponent(transactionId)}`,
        clientIp,
      })
      await service
        .from('payments')
        .update({
          gateway_ref: created.paymentReferenceId,
          payload: {
            gateway_url: created.callBackUrl,
            payment_reference_id: created.paymentReferenceId,
            nagad_order_id: created.nagadOrderId,
          },
        })
        .eq('transaction_id', transactionId)
      return json({ gatewayUrl: created.callBackUrl, transactionId, gateway: method })
    } catch (gatewayError) {
      // The gateway refused — record the failure honestly and tell
      // the customer the real reason. Nothing is marked Paid.
      const message =
        gatewayError instanceof Error ? gatewayError.message : 'Payment gateway error.'
      await service
        .from('payments')
        .update({ status: 'failed', payload: { error: message } })
        .eq('transaction_id', transactionId)
      return errorJson(message, 502)
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not start the payment.'
    return errorJson(message, 500)
  }
})
