import { useEffect, useState } from 'react'
import { Check, ChevronLeft, X } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { displayStatus, getOrderById, paymentLabels, trackingSteps, updateOrder, type Order } from '../../lib/orders'
import { enrichOrders } from '../../lib/orderEnrich'
import { cancelOwnOrderRpc, fetchOrdersByEmail, isRemoteReady } from '../../lib/supabaseDb'
import { formatPrice } from '../../data/products'
import { useStore } from '../../store/StoreContext'
import StatusBadge from './StatusBadge'
import { usePageMeta } from '../../lib/seo'

/** Order tracking — /account/orders/:orderId (own orders only; live from Supabase when connected). */
export default function AccountOrderDetail() {
  usePageMeta('Order Details', 'Order details and delivery tracking at Al-Barakah Gadgets.')
  const { orderId } = useParams<{ orderId: string }>()
  const { user, showToast } = useStore()
  const [order, setOrder] = useState<Order | undefined>(() => (orderId ? getOrderById(orderId) : undefined))
  const [confirmingCancel, setConfirmingCancel] = useState(false)
  const [cancelling, setCancelling] = useState(false)

  useEffect(() => {
    if (!orderId || !user || order) return
    void (async () => {
      if (!(await isRemoteReady())) return
      const remote = await fetchOrdersByEmail(user.email)
      const found = remote ? enrichOrders(remote).find((o) => o.id === orderId) : undefined
      if (found) setOrder(found)
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId, user?.email])

  const isOwn = Boolean(order && user && (order.customer.email ?? '').trim().toLowerCase() === user.email.trim().toLowerCase())

  if (!order || !isOwn) {
    return (
      <div className="rounded-3xl border border-gold/25 bg-white p-8 text-center shadow-card">
        <h2 className="font-display text-2xl text-emerald-deep">Order Not Found</h2>
        <p className="mt-2 text-sm text-ink/60">This order does not exist, or it belongs to a different account.</p>
        <Link to="/account/orders" className="mt-5 inline-block rounded-full bg-emerald-forest px-6 py-3 text-sm font-bold text-white transition hover:bg-emerald-deep">
          Back to My Orders
        </Link>
      </div>
    )
  }

  const status = displayStatus(order)
  const steps = trackingSteps(order)
  const canCancel = status === 'Pending' || status === 'Confirmed'

  const cancelOrder = async () => {
    if (cancelling) return
    setCancelling(true)
    try {
      if (await isRemoteReady()) {
        // Server-side cancel: restores stock via cancel_own_order().
        await cancelOwnOrderRpc(order.id)
        const updated = updateOrder(order.id, { status: 'Cancelled' })
        setOrder(updated ?? { ...order, status: 'Cancelled' })
      } else {
        const updated = updateOrder(order.id, { status: 'Cancelled' })
        if (updated) setOrder(updated)
      }
      setConfirmingCancel(false)
      showToast(`Order ${order.id} cancelled`)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not cancel the order.')
    } finally {
      setCancelling(false)
    }
  }

  return (
    <div className="space-y-6">
      <Link to="/account/orders" className="inline-flex items-center gap-1 text-sm font-bold text-gold-dark hover:underline">
        <ChevronLeft className="h-4 w-4" /> Back to My Orders
      </Link>

      <div className="rounded-3xl border border-gold/25 bg-white p-6 shadow-card sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-gold-dark">Order Tracking</p>
            <h2 className="mt-1 font-mono text-xl font-extrabold text-emerald-deep sm:text-2xl">{order.id}</h2>
            <p className="mt-1 text-sm text-ink/55">
              Placed on {new Date(order.placedAt).toLocaleString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' })}
              {' '}• {paymentLabels[order.paymentMethod]} • Total {formatPrice(order.totals.total)}
            </p>
          </div>
          <StatusBadge status={status} />
        </div>

        {/* Tracking timeline */}
        <ol className="mt-8 space-y-0">
          {steps.map((step, i) => (
            <li key={step.label} className="relative flex gap-4 pb-7 last:pb-0">
              {i < steps.length - 1 ? (
                <span className={`absolute left-[15px] top-8 h-full w-0.5 ${step.state === 'done' || step.state === 'current' ? 'bg-emerald-forest' : 'bg-gold/25'}`} />
              ) : null}
              <span
                className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ring-2 ${
                  step.state === 'done'
                    ? 'bg-emerald-forest text-white ring-emerald-forest'
                    : step.state === 'current'
                      ? 'bg-gold text-emerald-deep ring-gold'
                      : step.state === 'cancelled'
                        ? 'bg-red-500 text-white ring-red-500'
                        : 'bg-white text-ink/40 ring-gold/30'
                }`}
              >
                {step.state === 'done' ? <Check className="h-4 w-4" /> : step.state === 'cancelled' ? <X className="h-4 w-4" /> : <span className="h-2.5 w-2.5 rounded-full bg-current" />}
              </span>
              <span className="pt-1">
                <span className={`block text-sm font-bold ${step.state === 'todo' ? 'text-ink/45' : 'text-emerald-deep'}`}>{step.label}</span>
                {step.state === 'current' ? (
                  <span className="text-xs text-gold-dark">Current status — we will update this as your order moves.</span>
                ) : null}
              </span>
            </li>
          ))}
        </ol>

        {status === 'Pending' ? (
          <p className="mt-6 rounded-2xl bg-gold/10 px-4 py-3 text-sm leading-relaxed text-ink/70 ring-1 ring-gold/30">
            Payment is pending. {order.paymentMethod === 'cod'
              ? 'You will pay in cash when the order arrives.'
              : 'You can pay now from the order confirmation page, or contact us if you need help.'}
          </p>
        ) : null}
      </div>

      {/* Items */}
      <div className="rounded-3xl border border-gold/25 bg-white p-6 shadow-card sm:p-8">
        <h3 className="font-display text-xl text-emerald-deep">Items in This Order</h3>
        <ul className="mt-4 divide-y divide-gold/15">
          {order.items.map((item) => (
            <li key={item.productId} className="flex items-center gap-4 py-3.5 first:pt-0 last:pb-0">
              <span className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-ivory ring-1 ring-gold/20">
                {item.image ? <img src={item.image} alt={item.name} width={1200} height={1200} loading="lazy" decoding="async" className="h-full w-full object-cover" /> : null}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold text-emerald-deep">{item.name}</span>
                <span className="text-xs text-ink/55">Qty {item.qty} × {formatPrice(item.price)}</span>
              </span>
              <span className="font-extrabold text-emerald-deep">{formatPrice(item.price * item.qty)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-5 space-y-2 border-t border-gold/20 pt-4 text-sm">
          <div className="flex justify-between text-ink/70"><dt>Subtotal</dt><dd className="font-bold text-ink">{formatPrice(order.totals.subtotal)}</dd></div>
          <div className="flex justify-between text-ink/70"><dt>Discount</dt><dd className="font-bold text-emerald-forest">− {formatPrice(order.totals.discount)}</dd></div>
          <div className="flex justify-between text-ink/70"><dt>Delivery</dt><dd className="font-bold text-ink">{order.totals.delivery === 0 ? 'Free' : formatPrice(order.totals.delivery)}</dd></div>
          <div className="flex justify-between border-t border-gold/20 pt-2 text-base font-extrabold text-emerald-deep"><dt>Total</dt><dd>{formatPrice(order.totals.total)}</dd></div>
        </dl>
      </div>

      {/* Delivery + cancel */}
      <div className="rounded-3xl border border-gold/25 bg-ivory/60 p-6 sm:p-8">
        <h3 className="font-display text-xl text-emerald-deep">Deliver To</h3>
        <p className="mt-3 text-sm leading-relaxed text-ink/75">
          {order.customer.name} • {order.customer.phone}<br />
          {order.delivery.address}, {order.delivery.area}, {order.delivery.district}, {order.delivery.division}
          {order.delivery.notes ? <><br />Note: {order.delivery.notes}</> : null}
        </p>
        {order.trackingNumber ? (
          <div className="mt-5 rounded-2xl bg-white px-4 py-3 text-sm ring-1 ring-gold/25">
            <p className="font-bold text-emerald-deep">
              {order.courier === 'steadfast' ? 'Steadfast Courier' : order.courier === 'pathao' ? 'Pathao Courier' : 'Courier'}
              {' '}• Tracking: <span className="font-mono">{order.trackingNumber}</span>
            </p>
            {order.deliveryStatus ? (
              <p className="mt-1 text-ink/65">Delivery status: <strong className="text-emerald-deep">{order.deliveryStatus}</strong></p>
            ) : null}
            {order.courier === 'steadfast' ? (
              <a href={`https://steadfast.com.bd/t/${order.trackingNumber}`} target="_blank" rel="noreferrer" className="mt-2 inline-block font-bold text-gold-dark hover:underline">
                Track your parcel on Steadfast →
              </a>
            ) : null}
          </div>
        ) : null}
        {canCancel ? (
          <div className="mt-5">
            {confirmingCancel ? (
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-sm font-bold text-red-600">Cancel this order?</span>
                <button type="button" onClick={cancelOrder} className="rounded-full bg-red-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-red-700">
                  Yes, Cancel Order
                </button>
                <button type="button" onClick={() => setConfirmingCancel(false)} className="rounded-full border-2 border-emerald-deep/15 px-5 py-2.5 text-sm font-bold text-emerald-deep transition hover:border-gold">
                  Keep Order
                </button>
              </div>
            ) : (
              <button type="button" onClick={() => setConfirmingCancel(true)} className="rounded-full border-2 border-red-300 px-5 py-2.5 text-sm font-bold text-red-600 transition hover:bg-red-50">
                Cancel Order
              </button>
            )}
          </div>
        ) : null}
      </div>
    </div>
  )
}
