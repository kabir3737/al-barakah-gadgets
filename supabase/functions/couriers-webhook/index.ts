// couriers-webhook — courier status updates (Steadfast / Pathao).
//
// verify_jwt = false (see supabase/config.toml): the couriers call
// this URL directly. Register it in the courier panel:
//   {SUPABASE_URL}/functions/v1/couriers-webhook?courier=steadfast
//   {SUPABASE_URL}/functions/v1/couriers-webhook?courier=pathao
//
// Trust rule: a webhook is only a HINT. The stored status is
// updated from a fresh lookup against the courier API, never from
// the webhook payload alone — unless the webhook signature
// verified AND the API lookup fails. An unsigned or invalid
// webhook is acknowledged (200) but changes nothing.
import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'
import { handleCors } from '../_shared/cors.ts'
import { serviceClient } from '../_shared/db.ts'
import {
  getSteadfastStatusByTrackingCode,
  verifySteadfastWebhook,
} from '../_shared/couriers/steadfast.ts'
import {
  getPathaoOrder,
  verifyPathaoWebhook,
} from '../_shared/couriers/pathao.ts'

function pick(...values: unknown[]): string {
  for (const v of values) if (typeof v === 'string' && v) return v
  return ''
}

serve(async (req) => {
  const cors = handleCors(req)
  if (cors) return cors
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 })
  }

  const url = new URL(req.url)
  const courier = url.searchParams.get('courier') ?? ''

  // Pathao's one-time webhook verification: the panel sends a
  // challenge secret and expects it echoed back in the response.
  const pathaoChallenge = req.headers.get('x-pathao-merchant-webhook-integration-secret')
  if (courier === 'pathao' && pathaoChallenge) {
    return new Response('OK', {
      status: 200,
      headers: {
        'x-pathao-merchant-webhook-integration-secret': pathaoChallenge,
      },
    })
  }

  const rawBody = await req.text()
  let payload: Record<string, unknown> = {}
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>
  } catch {
    return new Response('Invalid JSON', { status: 400 })
  }

  try {
    const service = serviceClient()
    let trackingCode = ''
    let webhookStatus = ''
    let verified = false
    let deliveryStatus: string | null = null

    if (courier === 'steadfast') {
      const signature =
        req.headers.get('x-steadfast-signature') ??
        req.headers.get('x-signature') ??
        req.headers.get('signature')
      verified = await verifySteadfastWebhook(rawBody, signature)
      if (signature && !verified) return new Response('Invalid signature', { status: 401 })
      const consignment = (payload.consignment ?? {}) as Record<string, unknown>
      trackingCode = pick(payload.tracking_code, consignment.tracking_code)
      webhookStatus = pick(payload.delivery_status, consignment.delivery_status)
      if (trackingCode) {
        try {
          const live = await getSteadfastStatusByTrackingCode(trackingCode)
          deliveryStatus = live.deliveryStatus
        } catch {
          deliveryStatus = verified ? webhookStatus || null : null
        }
      }
    } else if (courier === 'pathao') {
      const signature = req.headers.get('x-pathao-signature')
      verified = await verifyPathaoWebhook(rawBody, signature)
      if (signature && !verified) return new Response('Invalid signature', { status: 401 })
      trackingCode = pick(payload.consignment_id)
      webhookStatus = pick(payload.order_status, payload.delivery_status)
      if (trackingCode) {
        try {
          const live = await getPathaoOrder(trackingCode)
          deliveryStatus = live.orderStatus
        } catch {
          deliveryStatus = verified ? webhookStatus || null : null
        }
      }
    } else {
      return new Response('Unknown courier. Use ?courier=steadfast or ?courier=pathao', {
        status: 400,
      })
    }

    if (!trackingCode || !deliveryStatus) {
      // Nothing actionable — acknowledge so the courier stops retrying.
      return new Response('OK', { status: 200 })
    }

    // Find the order by tracking number or consignment id.
    const { data: orders } = await service
      .from('orders')
      .select('id, order_status, tracking_number, consignment_id')
      .or(`tracking_number.eq.${trackingCode},consignment_id.eq.${trackingCode}`)
      .limit(1)
    const order = (orders as Array<Record<string, unknown>> | null)?.[0]
    if (!order) return new Response('OK', { status: 200 })

    const patch: Record<string, unknown> = { delivery_status: deliveryStatus }
    if (
      deliveryStatus.toLowerCase() === 'delivered' &&
      order.order_status === 'Shipped'
    ) {
      patch.order_status = 'Delivered'
    }
    await service.from('orders').update(patch).eq('id', order.id as string)
    return new Response('OK', { status: 200 })
  } catch (err) {
    // Webhooks must not crash loudly — log and acknowledge.
    console.error('couriers-webhook error:', err)
    return new Response('OK', { status: 200 })
  }
})
