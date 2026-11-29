import { useEffect, useState } from 'react'
import { ChevronLeft, Loader2, RefreshCw, Truck } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { formatPrice } from '../../data/products'
import { getCatalogProductById } from '../../lib/catalog'
import { cancelOrderAdmin, updateOrderAdmin } from '../../lib/admin/data'
import { fetchAllOrders, fetchPaymentsForOrder, isRemoteReady, type PaymentRecord } from '../../lib/supabaseDb'
import { createCourierDelivery, trackCourierDelivery, type CourierName } from '../../lib/payments'
import { displayStatus, getOrderById, paymentLabels, trackingSteps, type Order, type OrderStatus } from '../../lib/orders'
import { useStore } from '../../store/StoreContext'
import StatusBadge from '../../pages/account/StatusBadge'
import Button from '../../components/ui/Button'
import { usePageMeta } from '../../lib/seo'

const statusOptions: OrderStatus[] = ['Payment Pending', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled']
const paymentOptions: Array<NonNullable<Order['paymentStatus']>> = ['Unpaid', 'Paid', 'Refunded']

const inputCls = 'w-full rounded-xl border border-emerald-deep/15 bg-white px-4 py-3 text-sm outline-none transition placeholder:text-ink/35 focus:border-gold focus:ring-2 focus:ring-gold/25'

/** Admin order detail — /admin/orders/:id (Step 8: live Supabase order when connected) */
export default function AdminOrderDetail() {
  usePageMeta('Order Details — Admin', 'Order details, payment attempts and courier booking for Al-Barakah Gadgets.')
  const { orderId } = useParams<{ orderId: string }>()
  const { user, showToast } = useStore()
  const [order, setOrder] = useState<Order | undefined>(() => (orderId ? getOrderById(orderId) : undefined))
  const [status, setStatus] = useState<OrderStatus>(order?.status ?? 'Confirmed')
  const [paymentStatus, setPaymentStatus] = useState<NonNullable<Order['paymentStatus']>>(order?.paymentStatus ?? 'Unpaid')
  const [tracking, setTracking] = useState(order?.trackingNumber ?? '')
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notFound, setNotFound] = useState(false)
  const [payments, setPayments] = useState<PaymentRecord[] | null>(null)
  const [remoteReady, setRemoteReady] = useState(false)
  const [courierChoice, setCourierChoice] = useState<CourierName>('steadfast')
  const [itemWeight, setItemWeight] = useState('0.5')
  const [cityId, setCityId] = useState('')
  const [zoneId, setZoneId] = useState('')
  const [areaId, setAreaId] = useState('')
  const [courierBusy, setCourierBusy] = useState(false)
  const [courierError, setCourierError] = useState<string | null>(null)
  const [courierMsg, setCourierMsg] = useState<string | null>(null)
  const [trackBusy, setTrackBusy] = useState(false)

  useEffect(() => {
    if (!orderId) return
    void (async () => {
      if (!(await isRemoteReady())) return
      setRemoteReady(true)
      const remote = await fetchAllOrders()
      const found = remote?.find((o) => o.id === orderId)
      if (found) {
        setOrder(found)
        setStatus(found.status)
        setPaymentStatus(found.paymentStatus ?? 'Unpaid')
        setTracking(found.trackingNumber ?? '')
        if (found.courier) setCourierChoice(found.courier)
      } else if (!getOrderById(orderId)) {
        setNotFound(true)
      }
      setPayments(await fetchPaymentsForOrder(orderId))
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId])

  if (!order && !notFound) {
    return (
      <div className="rounded-3xl border border-gold/25 bg-white p-8 text-center shadow-card">
        <h1 className="font-display text-2xl text-emerald-deep">Loading Order…</h1>
      </div>
    )
  }

  if (!order) {
    return (
      <div className="rounded-3xl border border-gold/25 bg-white p-8 text-center shadow-card">
        <h1 className="font-display text-2xl text-emerald-deep">Order Not Found</h1>
        <Link to="/admin/orders" className="mt-4 inline-block font-bold text-gold-dark hover:underline">Back to Orders →</Link>
      </div>
    )
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      const updated = await updateOrderAdmin(user, order.id, {
        status,
        paymentStatus,
        trackingNumber: tracking.trim() || undefined,
      })
      if (updated) {
        setOrder(updated)
        setSaved(true)
        showToast(`Order ${order.id} updated`)
        setTimeout(() => setSaved(false), 3000)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update the order.')
    } finally {
      setBusy(false)
    }
  }

  const cancel = async () => {
    setStatus('Cancelled')
    setBusy(true)
    setError(null)
    try {
      // Remote: cancel_order() restores stock server-side. Local:
      // the same restore happens in the admin data layer.
      const updated = await cancelOrderAdmin(user, order.id)
      if (updated) {
        setOrder(updated)
        showToast(`Order ${order.id} cancelled`)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not cancel the order.')
    } finally {
      setBusy(false)
    }
  }

  const bookCourier = async () => {
    if (courierBusy || !order) return
    setCourierBusy(true)
    setCourierError(null)
    setCourierMsg(null)
    try {
      const booked = await createCourierDelivery({
        orderId: order.id,
        courier: courierChoice,
        itemWeight: Number(itemWeight) || 0.5,
        cityId: cityId ? Number(cityId) : undefined,
        zoneId: zoneId ? Number(zoneId) : undefined,
        areaId: areaId ? Number(areaId) : undefined,
      })
      setOrder((o) =>
        o
          ? {
              ...o,
              courier: booked.courier,
              trackingNumber: booked.trackingNumber,
              consignmentId: String(booked.consignmentId),
              deliveryStatus: booked.deliveryStatus,
              courierFee: booked.deliveryFee ?? o.courierFee,
            }
          : o,
      )
      setTracking(booked.trackingNumber)
      setCourierMsg(
        `Booked with ${booked.courier === 'steadfast' ? 'Steadfast' : 'Pathao'} — tracking ${booked.trackingNumber}.`,
      )
      showToast(`Delivery booked: ${booked.trackingNumber}`)
    } catch (err) {
      setCourierError(err instanceof Error ? err.message : 'Could not book the delivery.')
    } finally {
      setCourierBusy(false)
    }
  }

  const checkTracking = async () => {
    if (trackBusy || !order) return
    setTrackBusy(true)
    setCourierError(null)
    try {
      const result = await trackCourierDelivery(order.id)
      setOrder((o) =>
        o ? { ...o, deliveryStatus: result.deliveryStatus, status: result.orderStatus as OrderStatus } : o,
      )
      setCourierMsg(`Delivery status: ${result.deliveryStatus}.`)
    } catch (err) {
      setCourierError(err instanceof Error ? err.message : 'Could not check the delivery status.')
    } finally {
      setTrackBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <Link to="/admin/orders" className="inline-flex items-center gap-1 text-sm font-bold text-gold-dark hover:underline">
        <ChevronLeft className="h-4 w-4" /> Back to Orders
      </Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-gold-dark">Order Management</p>
          <h1 className="mt-1 font-mono text-2xl font-extrabold text-emerald-deep sm:text-3xl">{order.id}</h1>
          <p className="mt-1 text-sm text-ink/55">
            Placed {new Date(order.placedAt).toLocaleString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: 'numeric', minute: '2-digit' })}
            {order.sample ? ' • Sample order' : ''}
          </p>
        </div>
        <StatusBadge status={displayStatus(order)} />
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          {/* Items */}
          <section className="rounded-3xl border border-gold/25 bg-white p-6 shadow-card sm:p-8">
            <h2 className="font-display text-xl text-emerald-deep">Items</h2>
            <ul className="mt-4 divide-y divide-gold/15">
              {order.items.map((item) => {
                const p = getCatalogProductById(item.productId)
                return (
                  <li key={item.productId} className="flex items-center gap-4 py-3.5 first:pt-0 last:pb-0">
                    <span className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-ivory ring-1 ring-gold/20">
                      {item.image ? <img src={item.image} alt={item.name} width={1200} height={1200} loading="lazy" decoding="async" className="h-full w-full object-cover" /> : null}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold text-emerald-deep">{p ? <Link to={`/product/${p.id}`} className="hover:text-gold-dark">{item.name}</Link> : item.name}</span>
                      <span className="text-xs text-ink/55">{item.brand} • Qty {item.qty} × {formatPrice(item.price)}</span>
                    </span>
                    <span className="font-extrabold text-emerald-deep">{formatPrice(item.price * item.qty)}</span>
                  </li>
                )
              })}
            </ul>
            <dl className="mt-5 space-y-2 border-t border-gold/20 pt-4 text-sm">
              <div className="flex justify-between text-ink/70"><dt>Subtotal</dt><dd className="font-bold text-ink">{formatPrice(order.totals.subtotal)}</dd></div>
              <div className="flex justify-between text-ink/70"><dt>Discount</dt><dd className="font-bold text-emerald-forest">− {formatPrice(order.totals.discount)}</dd></div>
              <div className="flex justify-between text-ink/70"><dt>Delivery</dt><dd className="font-bold text-ink">{order.totals.delivery === 0 ? 'Free' : formatPrice(order.totals.delivery)}</dd></div>
              <div className="flex justify-between border-t border-gold/20 pt-2 text-base font-extrabold text-emerald-deep"><dt>Total</dt><dd>{formatPrice(order.totals.total)}</dd></div>
            </dl>
          </section>

          {/* Customer + delivery */}
          <section className="rounded-3xl border border-gold/25 bg-ivory/60 p-6 sm:p-8">
            <h2 className="font-display text-xl text-emerald-deep">Customer &amp; Delivery</h2>
            <dl className="mt-4 space-y-2.5 text-sm">
              {[
                ['Customer', order.customer.name],
                ['Phone', order.customer.phone],
                ['Email', order.customer.email ?? '—'],
                ['Address', `${order.delivery.address}, ${order.delivery.area}, ${order.delivery.district}, ${order.delivery.division}`],
                ['Notes', order.delivery.notes ?? '—'],
                ['Payment', `${paymentLabels[order.paymentMethod]} — ${order.paymentStatus ?? 'Unpaid'}`],
                ['Tracking', order.trackingNumber ?? 'Not set'],
              ].map(([k, v]) => (
                <div key={k} className="flex gap-3">
                  <dt className="w-24 shrink-0 font-bold text-emerald-deep">{k}</dt>
                  <dd className="text-ink/75">{v}</dd>
                </div>
              ))}
            </dl>
            {order.customer.email ? (
              <Link to={`/admin/customers/${encodeURIComponent(order.customer.email)}`} className="mt-4 inline-block text-sm font-bold text-gold-dark hover:underline">
                View customer history →
              </Link>
            ) : null}
          </section>

          {/* Payments — every gateway attempt for this order */}
          <section className="rounded-3xl border border-gold/25 bg-white p-6 shadow-card sm:p-8">
            <h2 className="font-display text-xl text-emerald-deep">Payments</h2>
            {!remoteReady ? (
              <p className="mt-3 text-sm leading-relaxed text-ink/60">
                Connect Supabase and run migration 003 to see gateway payment attempts here.
                Until then, payment status is the one set manually in the Update panel.
              </p>
            ) : payments === null ? (
              <p className="mt-3 text-sm text-ink/60">Loading payment attempts…</p>
            ) : payments.length === 0 ? (
              <p className="mt-3 text-sm text-ink/60">
                No gateway payment attempts yet
                {order.paymentMethod === 'cod' ? ' — this is a Cash on Delivery order.' : '.'}
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[520px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-gold/20 text-xs uppercase tracking-wider text-ink/50">
                      <th className="py-2 pr-3">Gateway</th>
                      <th className="py-2 pr-3">Transaction</th>
                      <th className="py-2 pr-3">Amount</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2">When</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((p) => (
                      <tr key={p.id} className="border-b border-gold/10 last:border-0">
                        <td className="py-2.5 pr-3 font-bold capitalize text-emerald-deep">{p.gateway}</td>
                        <td className="py-2.5 pr-3 font-mono text-xs text-ink/75">
                          {p.transactionId}
                          {p.gatewayRef ? <span className="block text-ink/50">ref: {p.gatewayRef}</span> : null}
                        </td>
                        <td className="py-2.5 pr-3 font-bold">{formatPrice(p.amount)}</td>
                        <td className="py-2.5 pr-3">
                          <span className={`rounded-full px-2.5 py-1 text-xs font-extrabold ${
                            p.status === 'paid' ? 'bg-emerald-forest text-white'
                              : p.status === 'failed' || p.status === 'cancelled' ? 'bg-red-100 text-red-700'
                              : 'bg-gold/15 text-gold-dark'
                          }`}>
                            {p.status}
                          </span>
                        </td>
                        <td className="py-2.5 text-xs text-ink/55">
                          {new Date(p.createdAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Courier — book delivery, track the parcel */}
          <section className="rounded-3xl border border-gold/25 bg-ivory/60 p-6 sm:p-8">
            <h2 className="flex items-center gap-2 font-display text-xl text-emerald-deep">
              <Truck className="h-5 w-5 text-gold" /> Courier Delivery
            </h2>
            {order.trackingNumber ? (
              <dl className="mt-4 space-y-2.5 text-sm">
                {[
                  ['Courier', order.courier === 'steadfast' ? 'Steadfast' : order.courier === 'pathao' ? 'Pathao' : '—'],
                  ['Tracking', order.trackingNumber],
                  ['Consignment', order.consignmentId ?? '—'],
                  ['Delivery Status', order.deliveryStatus ?? '—'],
                  ['Courier Fee', order.courierFee != null ? formatPrice(order.courierFee) : '—'],
                ].map(([k, v]) => (
                  <div key={k} className="flex gap-3">
                    <dt className="w-32 shrink-0 font-bold text-emerald-deep">{k}</dt>
                    <dd className="text-ink/75">{v}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="mt-3 text-sm leading-relaxed text-ink/60">
                No courier booking yet. Book a delivery below — the tracking number is saved
                on this order as soon as the courier confirms it.
              </p>
            )}
            {courierMsg ? (
              <p className="mt-4 rounded-2xl border border-emerald-forest/25 bg-emerald-forest/5 px-4 py-3 text-sm font-semibold text-emerald-forest" role="status">{courierMsg}</p>
            ) : null}
            {courierError ? (
              <p className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700" role="alert">{courierError}</p>
            ) : null}
            {order.trackingNumber ? (
              <div className="mt-5 flex flex-wrap gap-3">
                {order.courier === 'steadfast' ? (
                  <a href={`https://steadfast.com.bd/t/${order.trackingNumber}`} target="_blank" rel="noreferrer" className="rounded-full bg-emerald-deep px-5 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-forest">
                    Track on Steadfast →
                  </a>
                ) : null}
                <Button variant="secondary" onClick={checkTracking} disabled={trackBusy || !remoteReady}>
                  {trackBusy ? (<><Loader2 className="h-4 w-4 animate-spin" /> Checking…</>) : (<><RefreshCw className="h-4 w-4" /> Check Status Now</>)}
                </Button>
              </div>
            ) : remoteReady ? (
              <div className="mt-5 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="ao-courier" className="mb-1.5 block text-sm font-bold text-emerald-deep">Courier</label>
                    <select id="ao-courier" value={courierChoice} onChange={(e) => setCourierChoice(e.target.value as CourierName)} className={inputCls}>
                      <option value="steadfast">Steadfast Courier</option>
                      <option value="pathao">Pathao Courier</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="ao-weight" className="mb-1.5 block text-sm font-bold text-emerald-deep">Parcel Weight (kg)</label>
                    <input id="ao-weight" value={itemWeight} onChange={(e) => setItemWeight(e.target.value)} inputMode="decimal" placeholder="0.5" className={inputCls} />
                  </div>
                </div>
                {courierChoice === 'pathao' ? (
                  <div className="grid gap-4 sm:grid-cols-3">
                    {[
                      { id: 'ao-city', label: 'Pathao City ID', value: cityId, set: setCityId },
                      { id: 'ao-zone', label: 'Pathao Zone ID', value: zoneId, set: setZoneId },
                      { id: 'ao-area', label: 'Pathao Area ID', value: areaId, set: setAreaId },
                    ].map((f) => (
                      <div key={f.id}>
                        <label htmlFor={f.id} className="mb-1.5 block text-sm font-bold text-emerald-deep">{f.label}</label>
                        <input id={f.id} value={f.value} onChange={(e) => f.set(e.target.value)} inputMode="numeric" placeholder="e.g. 1" className={inputCls} />
                      </div>
                    ))}
                    <p className="text-xs leading-relaxed text-ink/55 sm:col-span-3">
                      Pathao needs the delivery area as city / zone / area ids — find them in the
                      Pathao merchant panel (Developer API → city / zone / area lists).
                    </p>
                  </div>
                ) : (
                  <p className="text-xs leading-relaxed text-ink/55">
                    Steadfast collects {order.paymentMethod === 'cod' ? formatPrice(order.totals.total) : '৳0 (already paid online)'} on delivery.
                    Steadfast has no sandbox — a booking is a real parcel.
                  </p>
                )}
                <Button onClick={bookCourier} disabled={courierBusy}>
                  {courierBusy ? (<><Loader2 className="h-4 w-4 animate-spin" /> Booking…</>) : (`Book ${courierChoice === 'steadfast' ? 'Steadfast' : 'Pathao'} Delivery`)}
                </Button>
              </div>
            ) : (
              <p className="mt-4 text-sm leading-relaxed text-ink/60">
                Courier booking needs Supabase connected and the Edge Functions deployed
                (see supabase/functions/README.md). Until then, enter the tracking number
                manually in the Update panel.
              </p>
            )}
          </section>
        </div>

        {/* Update panel */}
        <form onSubmit={submit} noValidate className="rounded-3xl border border-gold/25 bg-white p-6 shadow-card sm:p-7 lg:sticky lg:top-6">
          <h2 className="font-display text-xl text-emerald-deep">Update Order</h2>
          {error ? (
            <p className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700" role="alert">{error}</p>
          ) : null}
          {saved ? (
            <p className="mt-4 rounded-2xl border border-emerald-forest/25 bg-emerald-forest/5 px-4 py-3 text-sm font-semibold text-emerald-forest" role="status">Order updated.</p>
          ) : null}
          <div className="mt-5 space-y-4">
            <div>
              <label htmlFor="ao-status" className="mb-1.5 block text-sm font-bold text-emerald-deep">Order Status</label>
              <select id="ao-status" value={status} onChange={(e) => setStatus(e.target.value as OrderStatus)} className={inputCls}>
                {statusOptions.map((s) => (<option key={s} value={s}>{s === 'Payment Pending' ? 'Pending' : s}</option>))}
              </select>
            </div>
            <div>
              <label htmlFor="ao-payment" className="mb-1.5 block text-sm font-bold text-emerald-deep">Payment Status</label>
              <select id="ao-payment" value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value as NonNullable<Order['paymentStatus']>)} className={inputCls}>
                {paymentOptions.map((s) => (<option key={s} value={s}>{s}</option>))}
              </select>
              <p className="mt-1 text-xs text-ink/50">Mark Paid only after the money is actually received.</p>
            </div>
            <div>
              <label htmlFor="ao-tracking" className="mb-1.5 block text-sm font-bold text-emerald-deep">Courier Tracking Number</label>
              <input id="ao-tracking" value={tracking} onChange={(e) => setTracking(e.target.value)} placeholder="e.g. SX-100137" className={inputCls} />
            </div>
          </div>
          <Button type="submit" size="lg" className="mt-6 w-full" disabled={busy}>
            {busy ? (<><Loader2 className="h-4 w-4 animate-spin" /> Saving…</>) : 'Save Changes'}
          </Button>
          {order.status !== 'Cancelled' ? (
            <button type="button" onClick={cancel} disabled={busy} className="mt-3 w-full rounded-full border-2 border-red-300 py-3 text-sm font-bold text-red-600 transition hover:bg-red-50 disabled:opacity-50">
              Cancel This Order
            </button>
          ) : null}
          <div className="mt-6 border-t border-gold/15 pt-4">
            <h3 className="text-sm font-bold text-emerald-deep">Tracking Timeline</h3>
            <ol className="mt-3 space-y-2">
              {trackingSteps(order).map((step) => (
                <li key={step.label} className="flex items-center gap-2 text-sm">
                  <span className={`h-2.5 w-2.5 rounded-full ${step.state === 'done' ? 'bg-emerald-forest' : step.state === 'current' ? 'bg-gold' : step.state === 'cancelled' ? 'bg-red-500' : 'bg-ink/20'}`} />
                  <span className={step.state === 'todo' ? 'text-ink/45' : 'font-semibold text-emerald-deep'}>{step.label}</span>
                </li>
              ))}
            </ol>
          </div>
        </form>
      </div>
    </div>
  )
}
