/** Order storage (localStorage) — the demo order book until Supabase lands. */
export type PaymentMethod = 'cod' | 'bkash' | 'nagad' | 'sslcommerz'

export const paymentLabels: Record<PaymentMethod, string> = {
  cod: 'Cash on Delivery',
  bkash: 'bKash',
  nagad: 'Nagad',
  sslcommerz: 'SSLCommerz (Card / Mobile Banking)',
}

export interface OrderItem {
  productId: string
  name: string
  brand: string
  category: string
  price: number
  oldPrice?: number
  qty: number
  image?: string
}

export interface OrderTotals {
  subtotal: number
  discount: number
  delivery: number
  total: number
}

export type OrderStatus = 'Confirmed' | 'Payment Pending' | 'Processing' | 'Shipped' | 'Delivered' | 'Cancelled'

export interface Order {
  id: string // e.g. ABG-20261128-0001
  placedAt: string // ISO date
  items: OrderItem[]
  customer: { name: string; phone: string; email?: string }
  delivery: { division: string; district: string; area: string; address: string; notes?: string }
  paymentMethod: PaymentMethod
  status: OrderStatus
  /** Paid once the shop has received the money (COD: on delivery). */
  paymentStatus?: 'Paid' | 'Unpaid' | 'Refunded'
  /** Courier tracking number, set by an admin. */
  trackingNumber?: string
  /** Courier that carries this order (booked from the admin dashboard). */
  courier?: 'steadfast' | 'pathao'
  /** Courier-side delivery status (e.g. in_review, in_transit, delivered). */
  deliveryStatus?: string
  /** Courier consignment id (Steadfast number / Pathao consignment code). */
  consignmentId?: string
  /** Delivery fee actually charged by the courier, if known. */
  courierFee?: number
  /** True for the labelled sample orders the admin demo seeds. */
  sample?: boolean
  totals: OrderTotals
}

const KEY = 'abg-orders'
const MAX_ORDERS = 200

/**
 * Unique order number: ABG-YYYYMMDD-NNNN, where NNNN is a per-day
 * sequence kept in localStorage — so two orders can never share a
 * number on this device. Falls back to a random suffix when storage
 * is unavailable.
 */
export function generateOrderNumber(): string {
  const d = new Date()
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`
  try {
    const key = 'abg-order-seq'
    const raw = localStorage.getItem(key)
    const parsed: unknown = raw ? JSON.parse(raw) : null
    const seq =
      parsed && typeof parsed === 'object' && (parsed as { date?: unknown }).date === ymd
        ? Number((parsed as { seq?: unknown }).seq ?? 0) + 1
        : 1
    localStorage.setItem(key, JSON.stringify({ date: ymd, seq }))
    return `ABG-${ymd}-${String(seq).padStart(4, '0')}`
  } catch {
    return `ABG-${ymd}-${Math.floor(1000 + Math.random() * 9000)}`
  }
}

export function saveOrder(order: Order): void {
  try {
    const existing = listOrders()
    localStorage.setItem(KEY, JSON.stringify([order, ...existing].slice(0, MAX_ORDERS)))
  } catch {
    // storage unavailable — the order still shows on the confirmation page
  }
}

export function listOrders(): Order[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as Order[]) : []
  } catch {
    return []
  }
}

export function getOrderById(id: string): Order | undefined {
  return listOrders().find((o) => o.id === id)
}

/** Updates one order in the local order book (e.g. cancelling). Returns the updated order, if found. */
export function updateOrder(id: string, patch: Partial<Order>): Order | undefined {
  const orders = listOrders()
  const i = orders.findIndex((o) => o.id === id)
  if (i < 0) return undefined
  orders[i] = { ...orders[i], ...patch }
  try {
    localStorage.setItem(KEY, JSON.stringify(orders))
  } catch {
    /* ignore */
  }
  return orders[i]
}

/** Only the customer's own orders — matched on the email used at checkout. */
export function ordersForEmail(email: string): Order[] {
  const clean = email.trim().toLowerCase()
  return listOrders().filter((o) => (o.customer.email ?? '').trim().toLowerCase() === clean)
}

/** Order status shown in the account area. */
export type DisplayStatus = 'Pending' | 'Confirmed' | 'Processing' | 'Shipped' | 'Delivered' | 'Cancelled'

export function displayStatus(order: Order): DisplayStatus {
  if (order.status === 'Cancelled') return 'Cancelled'
  if (order.status === 'Payment Pending') return 'Pending'
  return order.status // Confirmed | Processing | Shipped | Delivered
}

/** Delivery timeline for order tracking. Statuses advance when the shop updates the order. */
export function trackingSteps(order: Order): Array<{ label: string; state: 'done' | 'current' | 'todo' | 'cancelled' }> {
  const status = displayStatus(order)
  if (status === 'Cancelled') {
    return [
      { label: 'Order Placed', state: 'done' },
      { label: 'Cancelled', state: 'cancelled' },
    ]
  }
  const flow: DisplayStatus[] = ['Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered']
  const currentIndex = flow.indexOf(status)
  return flow.map((label, i) => ({
    label,
    state: (i < currentIndex ? 'done' : i === currentIndex ? 'current' : 'todo') as 'done' | 'current' | 'todo',
  }))
}
