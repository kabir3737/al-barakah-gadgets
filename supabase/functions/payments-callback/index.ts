// payments-callback — gateway returns, IPN and verification.
//
// verify_jwt = false (see supabase/config.toml): the gateways call
// this URL directly and cannot send a Supabase JWT.
//
// THE RULE: a browser redirect is only a claim. An order is marked
// Paid ONLY after this function verifies the payment server-side
// with the gateway and the amount matches the order total:
//   SSLCommerz → Order Validation API (val_id)
//   bKash      → Execute + status query (paymentID)
//   Nagad      → verify/payment (paymentReferenceId)
// The outcome is recorded through the idempotent
// apply_payment_result() database function, so a duplicated
// callback (or a replayed one) can never pay an order twice.
//
// After verification the customer is redirected to the shop:
//   {SITE_URL}/#/order/{orderId}?payment=success|failed|cancelled|pending
// SITE_URL must be set as an Edge Function secret
// (e.g. https://yourname.github.io/al-barakah-gadgets).
import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'
import { handleCors } from '../_shared/cors.ts'
import { requireEnv } from '../_shared/env.ts'
import { serviceClient } from '../_shared/db.ts'
import { readBody, redirectTo } from '../_shared/http.ts'
import { validateSslcommerz } from '../_shared/gateways/sslcommerz.ts'
import { executeBkashPayment, queryBkashPayment } from '../_shared/gateways/bkash.ts'
import { verifyNagadPayment } from '../_shared/gateways/nagad.ts'

type Outcome = 'paid' | 'failed' | 'cancelled' | 'pending'

function siteUrl(): string {
  return requireEnv('SITE_URL').replace(/\/$/, '')
}

function orderUrl(orderId: string, payment: string): string {
  return `${siteUrl()}/#/order/${orderId}?payment=${payment}`
}

serve(async (req) => {
  const cors = handleCors(req)
  if (cors) return cors

  const url = new URL(req.url)
  const gateway = url.searchParams.get('gateway') ?? ''
  const isIpn = url.searchParams.get('ipn') === '1'

  try {
    const service = serviceClient()
    const body = req.method === 'POST' ? await readBody(req) : {}
    const query = Object.fromEntries(url.searchParams.entries())
    const params = { ...query, ...body } as Record<string, unknown>
    const str = (v: unknown) => (typeof v === 'string' ? v : '')

    async function settle(
      transactionId: string,
      gatewayRef: string | null,
      result: 'paid' | 'failed' | 'cancelled',
      payload: Record<string, unknown>,
    ): Promise<{ orderId: string; outcome: string } | null> {
      if (!transactionId) return null
      const { data, error } = await service.rpc('apply_payment_result', {
        p_transaction_id: transactionId,
        p_gateway_ref: gatewayRef,
        p_result: result,
        p_payload: payload,
      })
      if (error) {
        // Already settled with a conflicting outcome — do not
        // overwrite it; treat as already applied.
        return null
      }
      return data as { orderId: string; outcome: string }
    }

    async function loadPayment(transactionId: string) {
      const { data, error } = await service
        .from('payments')
        .select('*')
        .eq('transaction_id', transactionId)
        .single()
      if (error || !data) return null
      return data as Record<string, unknown>
    }

    // ---------------- SSLCommerz ----------------
    if (gateway === 'sslcommerz') {
      const tranId = str(params.tran_id)
      const valId = str(params.val_id)
      const payment = tranId ? await loadPayment(tranId) : null
      if (!payment) {
        return isIpn
          ? new Response('unknown transaction', { status: 400 })
          : redirectTo(siteUrl())
      }
      const orderId = String(payment.order_id)
      let outcome: Outcome = url.searchParams.get('outcome') === 'cancelled'
        ? 'cancelled'
        : 'failed'
      if (valId) {
        const validation = await validateSslcommerz(valId)
        const amountOk =
          Number.isFinite(validation.amount) &&
          Math.abs(validation.amount - Number(payment.amount)) < 0.01
        if (
          validation.status === 'VALID' &&
          validation.tranId === tranId &&
          validation.currency === 'BDT' &&
          amountOk
        ) {
          const applied = await settle(tranId, valId, 'paid', validation.raw)
          if (applied) outcome = 'paid'
        } else {
          await settle(tranId, valId, 'failed', validation.raw)
          outcome = 'failed'
        }
      } else if (outcome === 'cancelled') {
        await settle(tranId, null, 'cancelled', params)
      } else {
        await settle(tranId, null, 'failed', params)
      }
      if (isIpn) return new Response('OK', { status: 200 })
      return redirectTo(orderUrl(orderId, outcome))
    }

    // ---------------- bKash ----------------
    if (gateway === 'bkash') {
      const txn = str(params.txn)
      const paymentID = str(params.paymentID)
      const status = str(params.status).toLowerCase()
      const payment = txn ? await loadPayment(txn) : null
      if (!payment) return redirectTo(siteUrl())
      const orderId = String(payment.order_id)

      if (status === 'cancel' || status === 'cancelled' || status === 'canceled') {
        await settle(txn, paymentID || null, 'cancelled', params)
        return redirectTo(orderUrl(orderId, 'cancelled'))
      }
      if (status === 'failure' || status === 'fail' || status === 'failed') {
        await settle(txn, paymentID || null, 'failed', params)
        return redirectTo(orderUrl(orderId, 'failed'))
      }
      if (!paymentID || status !== 'success') {
        return redirectTo(orderUrl(orderId, 'failed'))
      }

      // status=success is only a claim — execute, then confirm.
      let outcome: Outcome = 'failed'
      try {
        const executed = await executeBkashPayment(paymentID)
        const txStatus = String(executed.transactionStatus ?? '')
        const amountOk =
          Math.abs(Number(executed.amount ?? NaN) - Number(payment.amount)) < 0.01
        if (txStatus === 'Completed' && amountOk) {
          const applied = await settle(
            txn,
            String(executed.trxID ?? paymentID),
            'paid',
            executed,
          )
          if (applied) outcome = 'paid'
        } else if (txStatus === 'Initiated' || txStatus === 'Pending') {
          const queried = await queryBkashPayment(paymentID)
          const qStatus = String(queried.transactionStatus ?? '')
          const qAmountOk =
            Math.abs(Number(queried.amount ?? NaN) - Number(payment.amount)) < 0.01
          if (qStatus === 'Completed' && qAmountOk) {
            const applied = await settle(
              txn,
              String(queried.trxID ?? paymentID),
              'paid',
              queried,
            )
            if (applied) outcome = 'paid'
            else outcome = 'pending'
          } else {
            outcome = 'pending'
          }
        }
      } catch (executeError) {
        // Execute can fail when the payment was already executed
        // (e.g. a retried callback). Re-check with a status query.
        try {
          const queried = await queryBkashPayment(paymentID)
          const qStatus = String(queried.transactionStatus ?? '')
          const qAmountOk =
            Math.abs(Number(queried.amount ?? NaN) - Number(payment.amount)) < 0.01
          if (qStatus === 'Completed' && qAmountOk) {
            const applied = await settle(
              txn,
              String(queried.trxID ?? paymentID),
              'paid',
              queried,
            )
            if (applied) outcome = 'paid'
          }
        } catch {
          outcome = 'failed'
        }
        if (outcome === 'failed' && executeError instanceof Error) {
          await settle(txn, paymentID, 'failed', { error: executeError.message })
        }
      }
      return redirectTo(orderUrl(orderId, outcome))
    }

    // ---------------- Nagad ----------------
    if (gateway === 'nagad') {
      const txn = str(params.txn)
      const paymentRefId = str(params.payment_ref_id)
      const payment = txn ? await loadPayment(txn) : null
      if (!payment) return redirectTo(siteUrl())
      const orderId = String(payment.order_id)
      if (!paymentRefId) return redirectTo(orderUrl(orderId, 'failed'))

      const verified = await verifyNagadPayment(paymentRefId)
      const vStatus = String(verified.status ?? '')
      const payload = (payment.payload ?? {}) as Record<string, unknown>
      const orderIdOk =
        String(verified.orderId ?? '') === String(payload.nagad_order_id ?? '')
      const amountOk =
        Math.abs(Number(verified.amount ?? NaN) - Number(payment.amount)) < 0.01

      if (vStatus === 'Success' && orderIdOk && amountOk) {
        const applied = await settle(
          txn,
          String(verified.issuerPaymentRefNo ?? paymentRefId),
          'paid',
          verified,
        )
        return redirectTo(orderUrl(orderId, applied ? 'success' : 'pending'))
      }
      if (vStatus === 'Aborted' || vStatus === 'Failed') {
        await settle(txn, paymentRefId, 'failed', verified)
        return redirectTo(orderUrl(orderId, 'failed'))
      }
      if (vStatus === 'Cancelled') {
        await settle(txn, paymentRefId, 'cancelled', verified)
        return redirectTo(orderUrl(orderId, 'cancelled'))
      }
      return redirectTo(orderUrl(orderId, 'failed'))
    }

    return new Response('Unknown gateway.', { status: 400 })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Callback error.'
    // A callback must never leave the customer stranded on a blank
    // page: send them back to the shop when we still can.
    try {
      return redirectTo(siteUrl())
    } catch {
      return new Response(message, { status: 500 })
    }
  }
})
