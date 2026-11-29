// couriers-create — book a delivery with Steadfast or Pathao.
//
// POST { orderId, courier: 'steadfast' | 'pathao',
//        itemWeight?, note?,
//        cityId?, zoneId?, areaId? }   // Pathao only
// Auth: admin only.
//
// The courier call runs server-side (the API keys never leave the
// server). On success the order is updated with the courier, the
// tracking number, the consignment id and the courier's status.
// The booking is stored immediately — a tracking code is only
// ever returned on creation, so losing it would mean losing the
// parcel from the system.
//
// Duplicate prevention: an order that already has a tracking
// number cannot be booked again (clear the tracking number in
// the admin panel first if a re-booking is genuinely needed).
//
// Cash on delivery: cod_amount / amount_to_collect is the order
// total for COD orders, and 0 for orders already paid online.
import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'
import { handleCors } from '../_shared/cors.ts'
import { authedUser, isAdminUser, serviceClient } from '../_shared/db.ts'
import { errorJson, json } from '../_shared/http.ts'
import {
  createSteadfastOrder,
  steadfastTrackingUrl,
} from '../_shared/couriers/steadfast.ts'
import { createPathaoOrder, pathaoConfig } from '../_shared/couriers/pathao.ts'

function normalizeBdPhone(raw: string): string {
  const digits = raw.replace(/[^0-9]/g, '')
  if (digits.startsWith('880') && digits.length === 13) return `0${digits.slice(3)}`
  return digits
}

serve(async (req) => {
  const cors = handleCors(req)
  if (cors) return cors
  if (req.method !== 'POST') return errorJson('Method not allowed', 405)

  try {
    const user = await authedUser(req)
    if (!user) return errorJson('Please sign in.', 401)
    const service = serviceClient()
    if (!(await isAdminUser(service, user.id))) {
      return errorJson('Only administrators can book a courier delivery.', 403)
    }

    const body = (await req.json()) as Record<string, unknown>
    const orderId = typeof body.orderId === 'string' ? body.orderId : ''
    const courier = body.courier as 'steadfast' | 'pathao'
    if (!orderId) return errorJson('orderId is required.', 400)
    if (!['steadfast', 'pathao'].includes(courier)) {
      return errorJson(`Unsupported courier: ${String(body.courier)}`, 400)
    }

    const { data: order, error } = await service
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .single()
    if (error || !order) return errorJson('Order not found.', 404)
    if (order.status === 'Cancelled') return errorJson('This order was cancelled.', 409)
    if (order.tracking_number) {
      return errorJson(
        `This order is already booked (${order.courier ?? 'courier'} ${order.tracking_number}). Clear the tracking number first to re-book.`,
        409,
      )
    }

    const delivery = (order.delivery_address ?? {}) as Record<string, unknown>
    const address = [
      delivery.address,
      delivery.area,
      delivery.district,
      delivery.division,
    ]
      .filter(Boolean)
      .join(', ')
    const recipientPhone = normalizeBdPhone(String(order.customer_phone ?? ''))
    const codAmount =
      order.payment_method === 'cod' ? Number(order.total_amount ?? 0) : 0
    const itemWeight = Number(body.itemWeight ?? 0.5) || 0.5
    const note = typeof body.note === 'string' ? body.note : ''

    if (courier === 'steadfast') {
      const created = await createSteadfastOrder({
        invoice: orderId,
        recipientName: String(order.customer_name ?? ''),
        recipientPhone,
        recipientAddress: address,
        codAmount,
        note,
      })
      await service
        .from('orders')
        .update({
          courier: 'steadfast',
          tracking_number: created.trackingCode,
          consignment_id: String(created.consignmentId),
          delivery_status: created.status || 'in_review',
        })
        .eq('id', orderId)
      return json({
        courier: 'steadfast',
        trackingNumber: created.trackingCode,
        consignmentId: created.consignmentId,
        deliveryStatus: created.status || 'in_review',
        trackingUrl: steadfastTrackingUrl(created.trackingCode),
      })
    }

    // Pathao needs the delivery area as Pathao city/zone/area ids.
    // They come from the Pathao merchant panel (Developer API →
    // city / zone / area lists) and the admin supplies them here.
    const cityId = Number(body.cityId)
    const zoneId = Number(body.zoneId)
    const areaId = Number(body.areaId)
    if (!cityId || !zoneId || !areaId) {
      return errorJson(
        'Pathao needs cityId, zoneId and areaId for the delivery address. Find them in the Pathao merchant panel (Developer API → city / zone / area lists) and send them with this request.',
        400,
      )
    }
    const cfg = pathaoConfig()
    const { data: items } = await service
      .from('order_items')
      .select('quantity')
      .eq('order_id', orderId)
    const itemQuantity = (items as Array<{ quantity?: number }> | null)?.reduce(
      (sum, row) => sum + Number(row.quantity ?? 0),
      0,
    ) || 1
    const created = await createPathaoOrder(
      {
        storeId: cfg.storeId,
        merchantOrderId: orderId,
        recipientName: String(order.customer_name ?? ''),
        recipientPhone,
        recipientAddress: address,
        cityId,
        zoneId,
        areaId,
        deliveryType: 48,
        itemType: 2,
        itemQuantity,
        itemWeight,
        amountToCollect: codAmount,
        specialInstruction: note,
        itemDescription: 'Al-Barakah Gadgets order',
      },
      cfg,
    )
    await service
      .from('orders')
      .update({
        courier: 'pathao',
        tracking_number: created.consignmentId,
        consignment_id: created.consignmentId,
        delivery_status: created.orderStatus || 'Pending',
        courier_fee: created.deliveryFee ?? null,
      })
      .eq('id', orderId)
    return json({
      courier: 'pathao',
      trackingNumber: created.consignmentId,
      consignmentId: created.consignmentId,
      deliveryStatus: created.orderStatus || 'Pending',
      deliveryFee: created.deliveryFee,
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not book the delivery.'
    return errorJson(message, 500)
  }
})
