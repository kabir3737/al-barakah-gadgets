import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Banknote, CreditCard, Info, Loader2, ShoppingBag, Smartphone, Tag, Wallet, X } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import CheckoutSteps from '../components/shop/CheckoutSteps'
import OrderSummary from '../components/shop/OrderSummary'
import Button from '../components/ui/Button'
import SectionHeading from '../components/ui/SectionHeading'
import { districtsFor, divisions } from '../data/locations'
import { formatPrice } from '../data/products'
import { getCatalogProducts } from '../lib/catalog'
import { computeTotals, type AppliedCoupon } from '../lib/cartTotals'
import { generateOrderNumber, paymentLabels, saveOrder, type Order, type PaymentMethod } from '../lib/orders'
import { initiatePayment, isOnlinePaymentMethod } from '../lib/payments'
import { deliveryZoneFor } from '../lib/settings'
import { decrementStock, readCoupons } from '../lib/admin/data'
import { fetchActiveCoupons, isRemoteReady, placeOrderRpc } from '../lib/supabaseDb'
import { isValidBdPhone, isValidEmail, normalizeBdPhone } from '../lib/validation'
import { useStore } from '../store/StoreContext'
import { usePageMeta } from '../lib/seo'

type FormState = {
  name: string
  phone: string
  email: string
  division: string
  district: string
  area: string
  address: string
  notes: string
  paymentMethod: PaymentMethod
}

const initialForm: FormState = {
  name: '',
  phone: '',
  email: '',
  division: '',
  district: '',
  area: '',
  address: '',
  notes: '',
  paymentMethod: 'cod',
}

const paymentOptions: Array<{ id: PaymentMethod; title: string; desc: string; badge?: string; icon: typeof Banknote }> = [
  { id: 'cod', title: 'Cash on Delivery', desc: 'Pay in cash when your order arrives at your door.', badge: 'Most popular', icon: Banknote },
  { id: 'sslcommerz', title: 'SSLCommerz — Card / Mobile Banking', desc: 'Pay securely with Visa, Mastercard, bKash, Nagad or Rocket through SSLCommerz. You will be redirected to the secure payment page.', badge: 'Cards & wallets', icon: CreditCard },
  { id: 'bkash', title: 'bKash', desc: 'Pay with bKash. You will be redirected to bKash to pay securely.', icon: Wallet },
  { id: 'nagad', title: 'Nagad', desc: 'Pay with Nagad. You will be redirected to Nagad to pay securely.', icon: Smartphone },
]

function Field({ id, label, required, error, hint, children }: { id: string; label: string; required?: boolean; error?: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-bold text-emerald-deep">
        {label} {required ? <span className="text-gold-dark">*</span> : <span className="font-medium text-ink/45">(optional)</span>}
      </label>
      {children}
      {hint && !error ? <p className="mt-1 text-xs text-ink/50">{hint}</p> : null}
      {error ? <p className="mt-1 text-xs font-semibold text-red-600" role="alert">{error}</p> : null}
    </div>
  )
}

const inputCls = (hasError?: boolean) =>
  `w-full rounded-xl border bg-white px-4 py-3 text-sm outline-none transition placeholder:text-ink/35 focus:ring-2 ${
    hasError ? 'border-red-400 focus:border-red-400 focus:ring-red-100' : 'border-emerald-deep/15 focus:border-gold focus:ring-gold/25'
  }`

/** Checkout page — /checkout (Steps 5 + 8: secure RPC order placement + coupons). */
export default function Checkout() {
  usePageMeta('Checkout', 'Secure checkout at Al-Barakah Gadgets — delivery details, Cash on Delivery or online payment via SSLCommerz, bKash or Nagad.')
  const { cart, clearCart, showToast, user } = useStore()
  const navigate = useNavigate()
  const [form, setForm] = useState<FormState>(initialForm)
  const [errors, setErrors] = useState<Partial<Record<keyof FormState | 'stock' | 'order', string>>>({})
  const [isPlacing, setIsPlacing] = useState(false)
  const placingRef = useRef(false)
  const [couponInput, setCouponInput] = useState('')
  const [coupon, setCoupon] = useState<AppliedCoupon | null>(null)
  const [couponError, setCouponError] = useState<string | null>(null)
  const [couponBusy, setCouponBusy] = useState(false)
  // Delivery charge follows the district: Dhaka = inside Dhaka,
  // every other district = outside Dhaka (see lib/settings.ts).
  const totals = computeTotals(cart, coupon, deliveryZoneFor(form.district))
  const districts = districtsFor(form.division)

  // Signed-in customers get their name, phone and email prefilled.
  useEffect(() => {
    if (!user) return
    setForm((f) => ({
      ...f,
      name: f.name || user.name,
      phone: f.phone || user.phone,
      email: f.email || user.email,
    }))
  }, [user])

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((e) => ({ ...e, [key]: undefined }))
  }

  const validate = (): Partial<Record<keyof FormState | 'stock', string>> => {
    const errs: Partial<Record<keyof FormState | 'stock', string>> = {}
    if (form.name.trim().length < 3) errs.name = 'Please enter your full name.'
    if (!form.phone.trim()) errs.phone = 'Phone number is required.'
    else if (!isValidBdPhone(form.phone)) errs.phone = 'Enter a valid Bangladeshi mobile number (e.g. 01712-345678).'
    if (form.email.trim() && !isValidEmail(form.email)) errs.email = 'Enter a valid email address.'
    if (!form.division) errs.division = 'Please select your division.'
    if (!form.district) errs.district = 'Please select your district.'
    if (form.area.trim().length < 2) errs.area = 'Please enter your area / thana.'
    if (form.address.trim().length < 10) errs.address = 'Please enter your full delivery address (house, road, area).'
    for (const item of cart) {
      const p = getCatalogProducts().find((x) => x.id === item.productId)
      if (!p) { errs.stock = 'A product in your cart is no longer available. Please review your cart.'; break }
      if (item.qty > p.stock) { errs.stock = `${p.name}: only ${p.stock} left in stock. Please reduce the quantity.`; break }
    }
    return errs
  }

  const placeOrder = async (e: React.FormEvent) => {
    e.preventDefault()
    if (placingRef.current) return // duplicate-submission guard
    const errs = validate()
    if (Object.keys(errs).length > 0) {
      setErrors(errs)
      const firstKey = Object.keys(errs)[0]
      document.getElementById(`field-${firstKey}`)?.focus()
      document.getElementById('checkout-errors')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    placingRef.current = true
    setIsPlacing(true)
    setErrors({})

    const items = cart
      .map((item) => {
        const p = getCatalogProducts().find((x) => x.id === item.productId)
        if (!p) return null
        return { productId: p.id, name: p.name, brand: p.brand, category: p.category, price: p.price, oldPrice: p.oldPrice, qty: item.qty, image: p.image }
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))

    try {
      if (await isRemoteReady()) {
        // Secure path: the database validates stock, the coupon and all
        // money, decrements inventory and creates the order atomically.
        // If it throws (e.g. not enough stock), nothing is written and
        // the customer sees the real reason — no fake success.
        const placed = await placeOrderRpc({
          userId: user?.id ?? null,
          customer: { name: form.name.trim(), phone: normalizeBdPhone(form.phone), email: (user?.email || form.email.trim()) || undefined },
          delivery: {
            division: form.division,
            district: form.district,
            area: form.area.trim(),
            address: form.address.trim(),
            notes: form.notes.trim() || undefined,
          },
          items: items.map((i) => ({ productId: i.productId, qty: i.qty })),
          paymentMethod: form.paymentMethod,
          couponCode: coupon?.code ?? null,
        })
        const order: Order = {
          id: placed.id,
          placedAt: new Date().toISOString(),
          items,
          customer: { name: form.name.trim(), phone: normalizeBdPhone(form.phone), email: (user?.email || form.email.trim()) || undefined },
          delivery: {
            division: form.division,
            district: form.district,
            area: form.area.trim(),
            address: form.address.trim(),
            notes: form.notes.trim() || undefined,
          },
          paymentMethod: form.paymentMethod,
          status: form.paymentMethod === 'cod' ? 'Confirmed' : 'Payment Pending',
          totals: { subtotal: placed.subtotal, discount: placed.discount, delivery: placed.delivery, total: placed.totalAmount },
        }
        saveOrder(order) // local copy so My Orders shows it immediately
        clearCart()
        setCoupon(null)
        if (isOnlinePaymentMethod(form.paymentMethod)) {
          // Online payment: start a real gateway session and send
          // the customer to the gateway. If the gateway is not
          // configured, the error is shown honestly and the order
          // stays "Payment Pending" — the customer can retry from
          // the order page. Nothing is ever marked paid here.
          try {
            const started = await initiatePayment(order.id, form.paymentMethod)
            window.location.href = started.gatewayUrl
          } catch (payErr) {
            const payMessage = payErr instanceof Error ? payErr.message : 'Could not start the payment.'
            showToast(`Order ${order.id} is saved as Payment Pending. ${payMessage}`)
            navigate(`/order/${order.id}`)
          }
          return
        }
        showToast(`Order ${order.id} placed successfully`)
        navigate(`/order/${order.id}`)
        return
      }

      // Demo mode (Supabase not connected): same validation, local save,
      // and the stock is decremented in the admin overlay.
      const order: Order = {
        id: generateOrderNumber(),
        placedAt: new Date().toISOString(),
        items,
        customer: { name: form.name.trim(), phone: normalizeBdPhone(form.phone), email: (user?.email || form.email.trim()) || undefined },
        delivery: {
          division: form.division,
          district: form.district,
          area: form.area.trim(),
          address: form.address.trim(),
          notes: form.notes.trim() || undefined,
        },
        paymentMethod: form.paymentMethod,
        status: form.paymentMethod === 'cod' ? 'Confirmed' : 'Payment Pending',
        totals: { subtotal: totals.subtotal, discount: totals.discount, delivery: totals.delivery, total: totals.total },
      }
      saveOrder(order)
      decrementStock(items.map((i) => ({ productId: i.productId, qty: i.qty })))
      clearCart()
      setCoupon(null)
      if (isOnlinePaymentMethod(form.paymentMethod)) {
        // Demo mode has no gateway: the order stays Payment Pending
        // and the customer retries from the order page once the
        // payment functions are deployed. No payment is simulated.
        try {
          const started = await initiatePayment(order.id, form.paymentMethod)
          window.location.href = started.gatewayUrl
        } catch (payErr) {
          const payMessage = payErr instanceof Error ? payErr.message : 'Could not start the payment.'
          showToast(`Order ${order.id} is saved as Payment Pending. ${payMessage}`)
          navigate(`/order/${order.id}`)
        }
        return
      }
      showToast(`Order ${order.id} placed successfully`)
      navigate(`/order/${order.id}`)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not place the order. Please try again.'
      setErrors({ order: message })
      document.getElementById('checkout-errors')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    } finally {
      placingRef.current = false
      setIsPlacing(false)
    }
  }

  const applyCoupon = async () => {
    const code = couponInput.trim().toUpperCase()
    if (!code) return
    setCouponBusy(true)
    setCouponError(null)
    try {
      const remote = (await isRemoteReady()) ? await fetchActiveCoupons() : null
      const list = remote ?? readCoupons().filter((c) => c.active)
      const found = list.find((c) => c.code.toUpperCase() === code)
      if (!found) throw new Error('This coupon code is not valid.')
      if (found.expiresAt && new Date(found.expiresAt).getTime() < Date.now()) {
        throw new Error('This coupon has expired.')
      }
      if (totals.itemsTotal < found.minOrder) {
        throw new Error(`This coupon needs a minimum order of ${formatPrice(found.minOrder)}.`)
      }
      setCoupon({ code: found.code, type: found.type, value: found.value, minOrder: found.minOrder })
      setCouponError(null)
    } catch (err) {
      setCouponError(err instanceof Error ? err.message : 'Could not apply the coupon.')
      setCoupon(null)
    } finally {
      setCouponBusy(false)
    }
  }

  if (cart.length === 0) {
    return (
      <main className="bg-white py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionHeading eyebrow="Checkout" title="Checkout" subtitle="Your cart is empty — add something first." />
          <div className="mx-auto mt-12 flex max-w-lg flex-col items-center gap-4 rounded-3xl border border-gold/25 bg-ivory px-6 py-14 text-center">
            <span className="flex h-20 w-20 items-center justify-center rounded-full bg-white text-gold ring-1 ring-gold/30">
              <ShoppingBag className="h-9 w-9" />
            </span>
            <p className="font-display text-2xl text-emerald-deep">Nothing to check out</p>
            <p className="text-sm text-ink/60">Your cart is empty. Browse the shop and add products first.</p>
            <Link to="/shop"><Button>Continue Shopping</Button></Link>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="bg-white py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <SectionHeading eyebrow="Checkout" title="Checkout" subtitle="Delivery details and payment — it takes less than a minute." />
        <div className="mt-8">
          <CheckoutSteps current="checkout" />
        </div>

        {Object.keys(errors).length > 0 ? (
          <div id="checkout-errors" className="mx-auto mt-8 max-w-3xl rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-semibold text-red-700" role="alert">
            Please fix the highlighted fields below before placing your order.
            {errors.stock ? <p className="mt-1">{errors.stock}</p> : null}
            {errors.order ? <p className="mt-1">{errors.order}</p> : null}
          </div>
        ) : null}

        <form onSubmit={placeOrder} noValidate className="mt-10 grid items-start gap-8 lg:grid-cols-[1fr_380px]">
          <div className="space-y-8">
            {/* Customer information */}
            <section className="rounded-3xl border border-gold/25 bg-ivory/60 p-6 sm:p-8">
              <h2 className="font-display text-xl text-emerald-deep">Customer Information</h2>
              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                <Field id="field-name" label="Full Name" required error={errors.name}>
                  <input id="field-name" value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Tanvir Hasan" autoComplete="name" className={inputCls(!!errors.name)} />
                </Field>
                <Field id="field-phone" label="Phone Number" required error={errors.phone} hint="We will call this number to confirm your order.">
                  <input id="field-phone" value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="01712-345678" autoComplete="tel" inputMode="tel" className={inputCls(!!errors.phone)} />
                </Field>
                <div className="sm:col-span-2">
                  <Field id="field-email" label="Email Address" error={errors.email}>
                    <input id="field-email" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="you@example.com" autoComplete="email" inputMode="email" className={inputCls(!!errors.email)} />
                  </Field>
                </div>
              </div>
            </section>

            {/* Delivery information */}
            <section className="rounded-3xl border border-gold/25 bg-ivory/60 p-6 sm:p-8">
              <h2 className="font-display text-xl text-emerald-deep">Delivery Information</h2>
              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                <Field id="field-division" label="Division" required error={errors.division}>
                  <select id="field-division" value={form.division} onChange={(e) => { set('division', e.target.value); set('district', '') }} autoComplete="address-level1" className={inputCls(!!errors.division)}>
                    <option value="">Select division</option>
                    {divisions.map((d) => (
                      <option key={d.name} value={d.name}>{d.name}</option>
                    ))}
                  </select>
                </Field>
                <Field id="field-district" label="District" required error={errors.district}>
                  <select id="field-district" value={form.district} onChange={(e) => set('district', e.target.value)} disabled={!form.division} autoComplete="address-level2" className={`${inputCls(!!errors.district)} disabled:opacity-50`}>
                    <option value="">{form.division ? 'Select district' : 'Select division first'}</option>
                    {districts.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </Field>
                <Field id="field-area" label="Area / Thana" required error={errors.area}>
                  <input id="field-area" value={form.area} onChange={(e) => set('area', e.target.value)} placeholder="e.g. Dhanmondi" className={inputCls(!!errors.area)} />
                </Field>
                <div className="sm:col-span-2">
                  <Field id="field-address" label="Full Delivery Address" required error={errors.address}>
                    <textarea id="field-address" value={form.address} onChange={(e) => set('address', e.target.value)} rows={3} placeholder="House, road, building, landmark…" autoComplete="street-address" className={`${inputCls(!!errors.address)} resize-none`} />
                  </Field>
                </div>
                <div className="sm:col-span-2">
                  <Field id="field-notes" label="Delivery Notes" error={errors.notes}>
                    <textarea id="field-notes" value={form.notes} onChange={(e) => set('notes', e.target.value)} rows={2} placeholder="Anything the delivery rider should know (optional)" className={`${inputCls()} resize-none`} />
                  </Field>
                </div>
              </div>
            </section>

            {/* Payment options */}
            <section className="rounded-3xl border border-gold/25 bg-ivory/60 p-6 sm:p-8">
              <h2 className="font-display text-xl text-emerald-deep">Payment Method</h2>
              <div className="mt-5 grid gap-3" role="radiogroup" aria-label="Payment method">
                {paymentOptions.map(({ id, title, desc, badge, icon: Icon }) => {
                  const selected = form.paymentMethod === id
                  return (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => set('paymentMethod', id)}
                      className={`flex items-start gap-4 rounded-2xl border-2 bg-white p-4 text-left transition ${
                        selected ? 'border-gold ring-2 ring-gold/25' : 'border-emerald-deep/10 hover:border-gold/50'
                      }`}
                    >
                      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${selected ? 'bg-gold text-emerald-deep' : 'bg-ivory text-emerald-forest'}`}>
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-2 font-bold text-emerald-deep">
                          {title}
                          {badge ? (
                            <span className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${id === 'cod' ? 'bg-emerald-forest text-white' : 'bg-gold/15 text-gold-dark ring-1 ring-gold/40'}`}>
                              {badge}
                            </span>
                          ) : null}
                        </span>
                        <span className="mt-1 block text-sm leading-relaxed text-ink/65">{desc}</span>
                      </span>
                      <span className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${selected ? 'border-gold bg-gold' : 'border-ink/20 bg-white'}`}>
                        {selected ? <span className="h-2 w-2 rounded-full bg-emerald-deep" /> : null}
                      </span>
                    </button>
                  )
                })}
              </div>
              <p className="mt-4 flex items-start gap-2 rounded-2xl bg-white px-4 py-3 text-xs leading-relaxed text-ink/65 ring-1 ring-gold/25">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                Online payments run through the secure gateway page — we never see or store your
                card or wallet PIN. Your order is only confirmed after the gateway verifies the
                payment. Never pay anyone who contacts you without verifying your order number first.
              </p>
            </section>

            <div className="lg:hidden">
              <Button type="submit" size="lg" className="w-full" disabled={isPlacing}>
                {isPlacing ? (<><Loader2 className="h-4 w-4 animate-spin" /> Placing Your Order…</>) : (isOnlinePaymentMethod(form.paymentMethod) ? `Place Order & Continue to Payment • ${formatPrice(totals.total)}` : `Place Order • ${formatPrice(totals.total)}`)}
              </Button>
            </div>
          </div>

          {/* Order summary */}
          <div className="lg:sticky lg:top-40">
            {/* Coupon code */}
            <div className="mb-4 rounded-3xl border border-gold/25 bg-white p-5">
              <p className="flex items-center gap-2 text-sm font-bold text-emerald-deep">
                <Tag className="h-4 w-4 text-gold" /> Coupon Code
              </p>
              {coupon ? (
                <div className="mt-3 flex items-center justify-between rounded-xl bg-emerald-forest px-4 py-3 text-sm text-white">
                  <span>
                    <span className="font-extrabold tracking-wider">{coupon.code}</span>
                    <span className="ml-2 text-white/80">
                      {coupon.type === 'percent' ? `${coupon.value}% off` : `${formatPrice(coupon.value)} off`} applied
                    </span>
                  </span>
                  <button type="button" onClick={() => { setCoupon(null); setCouponInput('') }} aria-label="Remove coupon" className="rounded-full p-1 hover:bg-white/15">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div className="mt-3 flex gap-2">
                  <input
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void applyCoupon() } }}
                    placeholder="Enter code, e.g. WELCOME10"
                    className="min-w-0 flex-1 rounded-xl border border-emerald-deep/15 bg-white px-4 py-2.5 text-sm outline-none placeholder:text-ink/35 focus:border-gold focus:ring-2 focus:ring-gold/25"
                  />
                  <Button type="button" variant="secondary" onClick={() => void applyCoupon()} disabled={couponBusy || !couponInput.trim()}>
                    {couponBusy ? 'Checking…' : 'Apply'}
                  </Button>
                </div>
              )}
              {couponError ? <p className="mt-2 text-xs font-semibold text-red-600" role="alert">{couponError}</p> : null}
            </div>
            <OrderSummary totals={totals}>
              <div className="rounded-2xl border border-gold/20 bg-ivory/70 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-gold-dark">Your Items</p>
                <ul className="mt-3 space-y-3">
                  {cart.map((item) => {
                    const p = getCatalogProducts().find((x) => x.id === item.productId)
                    if (!p) return null
                    return (
                      <li key={item.productId} className="flex items-center gap-3 text-sm">
                        <span className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-white ring-1 ring-gold/20">
                          {p.image ? (
                            <img src={p.image} alt="" width={1200} height={1200} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                          ) : (
                            <span className="flex h-full w-full items-center justify-center bg-emerald-deep text-xs font-bold text-gold-light">{p.brand.slice(0, 2)}</span>
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-bold text-emerald-deep">{p.name}</span>
                          <span className="text-xs text-ink/55">Qty {item.qty} × {formatPrice(p.price)}</span>
                        </span>
                        <span className="shrink-0 font-bold text-emerald-deep">{formatPrice(p.price * item.qty)}</span>
                      </li>
                    )
                  })}
                </ul>
              </div>
              <Button type="submit" size="lg" className="w-full" disabled={isPlacing}>
                {isPlacing ? (<><Loader2 className="h-4 w-4 animate-spin" /> Placing Your Order…</>) : (isOnlinePaymentMethod(form.paymentMethod) ? `Place Order & Continue to Payment • ${formatPrice(totals.total)}` : `Place Order • ${formatPrice(totals.total)}`)}
              </Button>
              <p className="text-center text-xs leading-relaxed text-ink/50">
                Paying with {paymentLabels[form.paymentMethod]}. By placing this order you agree to our delivery
                and 7-day return policy.
              </p>
            </OrderSummary>
          </div>
        </form>
      </div>
    </main>
  )
}
