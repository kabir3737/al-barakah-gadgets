// Payments & couriers from the shop (Step 9).
//
// These functions call the Supabase Edge Functions — the gateway
// and courier API keys live server-side and never reach the
// browser. Every call throws a real Error with the server's
// message when something is not configured or fails, so the UI
// can show the truth instead of pretending.
//
// Honest status: if Supabase is not connected, or the functions
// are not deployed, or a gateway has no credentials, the call
// throws and the order simply stays "Payment Pending" — no fake
// success, ever.
import { supabase } from './supabase'
import type { PaymentMethod } from './orders'

export type OnlinePaymentMethod = 'sslcommerz' | 'bkash' | 'nagad'

export function isOnlinePaymentMethod(method: PaymentMethod): method is OnlinePaymentMethod {
  return method === 'sslcommerz' || method === 'bkash' || method === 'nagad'
}

function mustSupabase() {
  if (!supabase) {
    throw new Error(
      'Supabase is not connected, so online payments are not available yet. Cash on Delivery still works — or connect Supabase and deploy the Edge Functions (see supabase/functions/README.md).',
    )
  }
  return supabase
}

function functionError(result: { data: unknown; error: unknown }): Error {
  const err = result.error as { message?: string } | null
  const data = result.data as { error?: string } | null
  return new Error(
    data?.error || err?.message || 'The server could not complete this request.',
  )
}

/**
 * Start a real payment for an order that is already placed
 * (status "Payment Pending"). Returns the gateway URL — the
 * caller redirects the customer there with window.location.href.
 */
export async function initiatePayment(
  orderId: string,
  method: OnlinePaymentMethod,
): Promise<{ gatewayUrl: string; transactionId: string }> {
  const client = mustSupabase()
  const result = await client.functions.invoke('payments-initiate', {
    body: { orderId, method },
  })
  if (result.error || !result.data) throw functionError(result)
  const data = result.data as { gatewayUrl?: string; transactionId?: string; error?: string }
  if (data.error) throw new Error(data.error)
  if (!data.gatewayUrl || !data.transactionId) {
    throw new Error('The payment gateway did not return a payment URL. Please try again.')
  }
  return { gatewayUrl: data.gatewayUrl, transactionId: data.transactionId }
}

export type CourierName = 'steadfast' | 'pathao'

export interface CourierBooking {
  courier: CourierName
  trackingNumber: string
  consignmentId: string | number
  deliveryStatus: string
  trackingUrl?: string
  deliveryFee?: number
}

/**
 * Book a courier delivery for an order (admin only — the function
 * enforces it). Pathao also needs cityId / zoneId / areaId from
 * the Pathao merchant panel.
 */
export async function createCourierDelivery(args: {
  orderId: string
  courier: CourierName
  itemWeight?: number
  note?: string
  cityId?: number
  zoneId?: number
  areaId?: number
}): Promise<CourierBooking> {
  const client = mustSupabase()
  const result = await client.functions.invoke('couriers-create', { body: args })
  if (result.error || !result.data) throw functionError(result)
  const data = result.data as CourierBooking & { error?: string }
  if (data.error) throw new Error(data.error)
  return data
}

/** Fresh courier status for one order (owner or admin). */
export async function trackCourierDelivery(orderId: string): Promise<{
  deliveryStatus: string
  orderStatus: string
  trackingNumber: string
  courier: CourierName
}> {
  const client = mustSupabase()
  const result = await client.functions.invoke('couriers-track', { body: { orderId } })
  if (result.error || !result.data) throw functionError(result)
  const data = result.data as { error?: string } & {
    deliveryStatus: string
    orderStatus: string
    trackingNumber: string
    courier: CourierName
  }
  if (data.error) throw new Error(data.error)
  return data
}
