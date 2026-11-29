// couriers-track — check the live courier status of an order.
//
// POST { orderId }
// Auth: the customer who placed the order, or an admin.
//
// The status is always fetched fresh from the courier (the stored
// delivery_status is only a mirror). The order is updated with
// the fresh status, and when the courier confirms delivery while
// the order is Shipped, the order becomes Delivered.
import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'
import { handleCors } from '../_shared/cors.ts'
import { authedUser, isAdminUser, serviceClient } from '../_shared/db.ts'
import { errorJson, json } from '../_shared/http.ts'
import { getSteadfastStatusByTrackingCode } from '../_shared/couriers/steadfast.ts'
import { getPathaoOrder } from '../_shared/couriers/pathao.ts'

serve(async (req) => {
  const cors = handleCors(req)
  if (cors) return cors
  if (req.method !== 'POST') return errorJson('Method not allowed', 405)

  try {
    const user = await authedUser(req)
    if (!user) return errorJson('Please sign in.', 401)
    const service = serviceClient()

    const body = (await req.json()) as { orderId?: unknown }
    const orderId = typeof body.orderId === 'string' ? body.orderId : ''
    if (!orderId) return errorJson('orderId is required.', 400)

    const { data: order, error } = await service
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .single()
    if (error || !order) return errorJson('Order not found.', 404)

    const isOwner =
      order.user_id === user.id ||
      (typeof order.customer_email === 'string' &&
        order.customer_email.toLowerCase() === (user.email ?? '').toLowerCase())
    const isAdmin = await isAdminUser(service, user.id)
    if (!isOwner && !isAdmin) return errorJson('This order belongs to another account.', 403)

    if (!order.courier || !order.tracking_number) {
      return errorJson('This order has no courier booking yet.', 400)
    }

    let deliveryStatus: string
    if (order.courier === 'steadfast') {
      const status = await getSteadfastStatusByTrackingCode(String(order.tracking_number))
      deliveryStatus = status.deliveryStatus
    } else if (order.courier === 'pathao') {
      const status = await getPathaoOrder(String(order.consignment_id ?? order.tracking_number))
      deliveryStatus = status.orderStatus
    } else {
      return errorJson(`Unknown courier: ${String(order.courier)}`, 400)
    }

    const patch: Record<string, unknown> = { delivery_status: deliveryStatus }
    if (
      deliveryStatus.toLowerCase() === 'delivered' &&
      order.order_status === 'Shipped'
    ) {
      patch.order_status = 'Delivered'
    }
    await service.from('orders').update(patch).eq('id', orderId)

    return json({
      orderId,
      courier: order.courier,
      trackingNumber: order.tracking_number,
      deliveryStatus,
      orderStatus: (patch.order_status as string | undefined) ?? order.order_status,
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not check the delivery status.'
    return errorJson(message, 500)
  }
})
