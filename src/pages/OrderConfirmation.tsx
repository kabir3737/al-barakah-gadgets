import { useEffect, useState } from 'react'
import { Banknote, CheckCircle2, Clock, Copy, Home, Loader2, MapPin, Package, Phone, ShieldCheck, ShoppingBag, XCircle } from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import CheckoutSteps from '../components/shop/CheckoutSteps'
import Button from '../components/ui/Button'
import SectionHeading from '../components/ui/SectionHeading'
import { formatPrice } from '../data/products'
import { getOrderById, paymentLabels, updateOrder, type Order } from '../lib/orders'
import { initiatePayment, isOnlinePaymentMethod } from '../lib/payments'
import { resolveIcon } from '../lib/icons'
import { getCatalogProductById } from '../lib/catalog'
import { useStore } from '../store/StoreContext'
import { usePageMeta } from '../lib/seo'

/** Order confirmation page — /order/:orderId (Steps 5 + 9: payment result + Pay Now). */
export default function OrderConfirmation() {
  usePageMeta('Order Confirmation', 'Your order at Al-Barakah Gadgets is placed. Track its status and delivery here.')
  const { orderId } = useParams<{ orderId: string }>()
  const [searchParams] = useSearchParams()
  const { showToast } = useStore()
  const [order, setOrder] = useState<Order | undefined>(() => (orderId ? getOrderById(orderId) : undefined))
  const [payBusy, setPayBusy] = useState(false)
  const [payError, setPayError] = useState<string | null>(null)
  const paymentResult = searchParams.get('payment')

  // The gateway redirects back here with ?payment=success|failed|
  // cancelled|pending. The database is the truth about payment —
  // but the local copy is what this page (and My Orders in demo
  // mode) reads, so mirror a verified success into it.
  useEffect(() => {
    if (paymentResult === 'success' && order && order.paymentStatus !== 'Paid') {
      const updated = updateOrder(order.id, { paymentStatus: 'Paid', status: 'Confirmed' })
      if (updated) setOrder(updated)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paymentResult, orderId])

  if (!order) {
    return (
      <main className="bg-white py-20">
        <div className="mx-auto max-w-xl px-4 text-center sm:px-6">
          <SectionHeading eyebrow="Order" title="Order Not Found" subtitle="We could not find this order on this device. Orders are saved in this browser — check the order number and try again." />
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link to="/shop"><Button>Continue Shopping</Button></Link>
            <Link to="/"><Button variant="secondary">Back to Home</Button></Link>
          </div>
        </div>
      </main>
    )
  }

  const placedDate = new Date(order.placedAt).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
  const isCod = order.paymentMethod === 'cod'
  const firstName = order.customer.name.split(' ')[0]
  const canPayNow =
    !isCod && isOnlinePaymentMethod(order.paymentMethod) && order.status === 'Payment Pending'

  const payNow = async () => {
    if (!order || payBusy || !isOnlinePaymentMethod(order.paymentMethod)) return
    setPayBusy(true)
    setPayError(null)
    try {
      const started = await initiatePayment(order.id, order.paymentMethod)
      window.location.href = started.gatewayUrl
    } catch (err) {
      setPayError(err instanceof Error ? err.message : 'Could not start the payment. Please try again.')
    } finally {
      setPayBusy(false)
    }
  }

  return (
    <main className="bg-white py-14">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <div className="flex flex-col items-center text-center">
          <span className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-forest text-gold-light ring-4 ring-gold/30">
            <CheckCircle2 className="h-10 w-10" />
          </span>
          <h1 className="mt-5 font-display text-3xl text-emerald-deep sm:text-4xl">Thank you, {firstName}!</h1>
          <p className="mt-2 max-w-lg text-ink/65">
            Your order has been placed successfully. We will call you shortly to confirm the delivery.
          </p>
          <p className="mt-4 flex flex-wrap items-center justify-center gap-2 text-sm">
            <span className="text-ink/55">Order Number:</span>
            <span className="rounded-full bg-ivory px-4 py-1.5 font-mono text-base font-extrabold tracking-wide text-emerald-deep ring-1 ring-gold/40">
              {order.id}
            </span>
            <button
              type="button"
              onClick={() => { navigator.clipboard?.writeText(order.id).catch(() => undefined); showToast('Order number copied') }}
              aria-label="Copy order number"
              className="rounded-full p-2 text-ink/50 transition hover:bg-ivory hover:text-gold-dark"
            >
              <Copy className="h-4 w-4" />
            </button>
          </p>
          <p className="mt-1 text-sm text-ink/50">Placed on {placedDate} • Status: <strong className={isCod ? 'text-emerald-forest' : 'text-gold-dark'}>{order.status}</strong></p>
        </div>

        <div className="mt-8">
          <CheckoutSteps current="confirmation" />
        </div>

        {/* Payment result — set by the gateway callback redirect */}
        {paymentResult === 'success' ? (
          <div className="mt-8 flex items-start gap-3 rounded-2xl border border-emerald-forest/25 bg-emerald-forest/5 px-5 py-4">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-forest" />
            <p className="text-sm leading-relaxed text-ink/75">
              <strong className="text-emerald-deep">Payment received — thank you!</strong> Your payment
              was verified with {paymentLabels[order.paymentMethod]} and your order is confirmed.
            </p>
          </div>
        ) : paymentResult === 'failed' ? (
          <div className="mt-8 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4">
            <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            <p className="text-sm leading-relaxed text-ink/75">
              <strong className="text-emerald-deep">The payment did not go through.</strong> No money
              was taken. Your order is still saved as Payment Pending — you can try again below.
            </p>
          </div>
        ) : paymentResult === 'cancelled' ? (
          <div className="mt-8 flex items-start gap-3 rounded-2xl border border-gold/40 bg-gold/10 px-5 py-4">
            <Clock className="mt-0.5 h-5 w-5 shrink-0 text-gold-dark" />
            <p className="text-sm leading-relaxed text-ink/75">
              <strong className="text-emerald-deep">You cancelled the payment.</strong> No money was
              taken. Your order is still saved as Payment Pending — you can pay below, or switch to
              Cash on Delivery by contacting us.
            </p>
          </div>
        ) : paymentResult === 'pending' ? (
          <div className="mt-8 flex items-start gap-3 rounded-2xl border border-gold/40 bg-gold/10 px-5 py-4">
            <Clock className="mt-0.5 h-5 w-5 shrink-0 text-gold-dark" />
            <p className="text-sm leading-relaxed text-ink/75">
              <strong className="text-emerald-deep">Payment status is still being confirmed.</strong>{' '}
              We are checking with the gateway. If the payment went through, this order will show as
              Confirmed shortly — otherwise you can try again below.
            </p>
          </div>
        ) : null}

        {/* Status banner */}
        {isCod ? (
          <div className="mt-8 flex items-start gap-3 rounded-2xl border border-emerald-forest/25 bg-emerald-forest/5 px-5 py-4">
            <Banknote className="mt-0.5 h-5 w-5 shrink-0 text-emerald-forest" />
            <p className="text-sm leading-relaxed text-ink/75">
              <strong className="text-emerald-deep">Order Confirmed — Cash on Delivery.</strong> Please keep
              {' '}{formatPrice(order.totals.total)} ready. Our team will call {order.customer.phone} to confirm your delivery time.
            </p>
          </div>
        ) : (
          <div className="mt-8 flex items-start gap-3 rounded-2xl border border-gold/40 bg-gold/10 px-5 py-4">
            <Clock className="mt-0.5 h-5 w-5 shrink-0 text-gold-dark" />
            <p className="text-sm leading-relaxed text-ink/75">
              <strong className="text-emerald-deep">Payment Pending — no payment has been taken.</strong> You chose{' '}
              {paymentLabels[order.paymentMethod]}. Our team will contact you with payment instructions for{' '}
              {formatPrice(order.totals.total)}. Please do not pay anyone until you have verified your order number {order.id}.
            </p>
          </div>
        )}

        {/* Pay Now — retry a pending online payment */}
        {canPayNow ? (
          <div className="mt-8 rounded-3xl border border-gold/25 bg-ivory/60 p-6 text-center sm:p-8">
            <h2 className="font-display text-xl text-emerald-deep">Complete Your Payment</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-ink/65">
              Pay {formatPrice(order.totals.total)} securely with {paymentLabels[order.paymentMethod]}.
              You will be redirected to the gateway — we never see your wallet PIN or card details.
            </p>
            {payError ? (
              <p className="mx-auto mt-4 max-w-md rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700" role="alert">{payError}</p>
            ) : null}
            <Button size="lg" className="mt-5" onClick={payNow} disabled={payBusy}>
              {payBusy ? (<><Loader2 className="h-4 w-4 animate-spin" /> Starting Payment…</>) : (`Pay Now • ${formatPrice(order.totals.total)}`)}
            </Button>
          </div>
        ) : null}

        {/* Purchased products */}
        <section className="mt-8 rounded-3xl border border-gold/25 bg-white p-6 shadow-card sm:p-8">
          <h2 className="flex items-center gap-2 font-display text-xl text-emerald-deep">
            <Package className="h-5 w-5 text-gold" /> Purchased Products
          </h2>
          <ul className="mt-5 divide-y divide-gold/15">
            {order.items.map((item) => {
              const p = getCatalogProductById(item.productId)
              const Icon = p ? resolveIcon(p.icon) : null
              return (
                <li key={item.productId} className="flex items-center gap-4 py-4 first:pt-0 last:pb-0">
                  <span className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-ivory ring-1 ring-gold/20">
                    {item.image ? (
                      <img src={item.image} alt={item.name} width={1200} height={1200} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center bg-emerald-deep text-gold-light">
                        {Icon ? <Icon className="h-6 w-6" /> : <ShoppingBag className="h-6 w-6" />}
                      </span>
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold text-emerald-deep">{item.name}</span>
                    <span className="text-xs text-ink/55">{item.brand} • {item.category}</span>
                    <span className="mt-0.5 block text-sm text-ink/70">Qty {item.qty} × {formatPrice(item.price)}</span>
                  </span>
                  <span className="shrink-0 font-extrabold text-emerald-deep">{formatPrice(item.price * item.qty)}</span>
                </li>
              )
            })}
          </ul>
        </section>

        <div className="mt-8 grid gap-8 md:grid-cols-2">
          {/* Delivery details */}
          <section className="rounded-3xl border border-gold/25 bg-ivory/60 p-6 sm:p-8">
            <h2 className="flex items-center gap-2 font-display text-xl text-emerald-deep">
              <MapPin className="h-5 w-5 text-gold" /> Delivery Details
            </h2>
            <dl className="mt-5 space-y-3 text-sm">
              {[
                ['Name', order.customer.name],
                ['Phone', order.customer.phone],
                ['Email', order.customer.email ?? '—'],
                ['Division', order.delivery.division],
                ['District', order.delivery.district],
                ['Area / Thana', order.delivery.area],
                ['Address', order.delivery.address],
                ['Delivery Notes', order.delivery.notes ?? '—'],
              ].map(([k, v]) => (
                <div key={k} className="flex gap-3">
                  <dt className="w-28 shrink-0 font-bold text-emerald-deep">{k}</dt>
                  <dd className="text-ink/75">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-5 flex items-start gap-2 text-xs leading-relaxed text-ink/55">
              <Phone className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold" />
              Delivery in 2–3 days inside Dhaka, 3–5 days outside Dhaka. We will call before dispatch.
            </p>
          </section>

          {/* Payment + totals */}
          <section className="rounded-3xl border border-gold/25 bg-white p-6 shadow-card sm:p-8">
            <h2 className="flex items-center gap-2 font-display text-xl text-emerald-deep">
              <Banknote className="h-5 w-5 text-gold" /> Payment &amp; Total
            </h2>
            <dl className="mt-5 space-y-2.5 text-sm">
              <div className="flex justify-between text-ink/70">
                <dt>Payment Method</dt>
                <dd className="font-bold text-emerald-deep">{paymentLabels[order.paymentMethod]}</dd>
              </div>
              <div className="flex justify-between text-ink/70">
                <dt>Status</dt>
                <dd className={`font-bold ${isCod ? 'text-emerald-forest' : 'text-gold-dark'}`}>{order.status}</dd>
              </div>
              <div className="flex justify-between text-ink/70">
                <dt>Subtotal</dt>
                <dd className="font-bold text-ink">{formatPrice(order.totals.subtotal)}</dd>
              </div>
              <div className="flex justify-between text-ink/70">
                <dt>Discount</dt>
                <dd className="font-bold text-emerald-forest">{order.totals.discount > 0 ? `− ${formatPrice(order.totals.discount)}` : formatPrice(0)}</dd>
              </div>
              <div className="flex justify-between text-ink/70">
                <dt>Delivery Charge</dt>
                <dd className="font-bold text-ink">{order.totals.delivery === 0 ? 'Free' : formatPrice(order.totals.delivery)}</dd>
              </div>
              <div className="flex justify-between border-t border-gold/25 pt-3 text-lg font-extrabold text-emerald-deep">
                <dt>Total Amount</dt>
                <dd>{formatPrice(order.totals.total)}</dd>
              </div>
            </dl>
            <p className="mt-4 rounded-2xl bg-ivory px-4 py-3 text-xs leading-relaxed text-ink/60">
              Your order details are saved on this device. Keep your order number safe — you will need it for any
              question about this order.
            </p>
          </section>
        </div>

        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <Link to="/shop"><Button size="lg">Continue Shopping</Button></Link>
          <Link to="/"><Button variant="secondary" size="lg"><Home className="h-4 w-4" /> Back to Home</Button></Link>
        </div>
      </div>
    </main>
  )
}
