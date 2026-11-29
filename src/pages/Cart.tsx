import { Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import CheckoutSteps from '../components/shop/CheckoutSteps'
import OrderSummary from '../components/shop/OrderSummary'
import Button from '../components/ui/Button'
import SectionHeading from '../components/ui/SectionHeading'
import { formatPrice } from '../data/products'
import { getCatalogProducts } from '../lib/catalog'
import { computeTotals } from '../lib/cartTotals'
import { resolveIcon } from '../lib/icons'
import { useStore } from '../store/StoreContext'
import { usePageMeta } from '../lib/seo'

/** Shopping cart page — /cart (Step 5). */
export default function Cart() {
  usePageMeta('Your Cart', 'Review your cart at Al-Barakah Gadgets — update quantities and check out securely with bKash, Nagad, cards or Cash on Delivery.')
  const { cart, setQty, removeFromCart, clearCart, showToast } = useStore()
  const totals = computeTotals(cart)

  return (
    <main className="bg-white py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <SectionHeading eyebrow="Your Cart" title="Shopping Cart" subtitle="Review your items before checkout." />
        <div className="mt-8">
          <CheckoutSteps current="cart" />
        </div>

        {cart.length === 0 ? (
          <div className="mx-auto mt-12 flex max-w-lg flex-col items-center gap-4 rounded-3xl border border-gold/25 bg-ivory px-6 py-14 text-center">
            <span className="flex h-20 w-20 items-center justify-center rounded-full bg-white text-gold ring-1 ring-gold/30">
              <ShoppingBag className="h-9 w-9" />
            </span>
            <div>
              <p className="font-display text-2xl text-emerald-deep">Your cart is empty</p>
              <p className="mt-1 text-sm text-ink/60">Browse our best sellers and new arrivals to get started.</p>
            </div>
            <Link to="/shop"><Button>Continue Shopping</Button></Link>
          </div>
        ) : (
          <div className="mt-10 grid items-start gap-8 lg:grid-cols-[1fr_380px]">
            {/* Items */}
            <div>
              <ul className="divide-y divide-gold/15 overflow-hidden rounded-3xl border border-gold/25 bg-white shadow-card">
                {cart.map((item) => {
                  const p = getCatalogProducts().find((x) => x.id === item.productId)
                  if (!p) return null
                  const Icon = resolveIcon(p.icon)
                  const lowStock = item.qty >= p.stock
                  return (
                    <li key={item.productId} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
                      <Link to={`/product/${p.id}`} className="h-24 w-24 shrink-0 overflow-hidden rounded-2xl bg-ivory ring-1 ring-gold/20">
                        {p.image ? (
                          <img src={p.image} alt={p.name} width={1200} height={1200} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                        ) : (
                          <span className="flex h-full w-full items-center justify-center bg-emerald-deep text-gold-light">
                            <Icon className="h-9 w-9" />
                          </span>
                        )}
                      </Link>
                      <div className="min-w-0 flex-1">
                        <Link to={`/product/${p.id}`} className="font-bold text-emerald-deep hover:text-emerald-forest">
                          {p.name}
                        </Link>
                        <p className="mt-0.5 text-xs font-semibold text-ink/50">{p.brand} • {p.category}</p>
                        <p className="mt-1 text-sm text-ink/70">
                          Unit price: <span className="font-bold text-emerald-deep">{formatPrice(p.price)}</span>
                          {p.oldPrice ? (
                            <span className="ml-2 text-ink/40 line-through">{formatPrice(p.oldPrice)}</span>
                          ) : null}
                        </p>
                        {lowStock ? (
                          <p className="mt-1 text-xs font-bold text-gold-dark">Only {p.stock} left in stock</p>
                        ) : null}
                      </div>
                      <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
                        <div className="flex items-center rounded-full border-2 border-emerald-forest/20 px-1 py-1">
                          <button type="button" onClick={() => setQty(p.id, item.qty - 1)} aria-label={`Decrease quantity of ${p.name}`} className="rounded-full p-1.5 text-emerald-deep transition hover:bg-ivory">
                            <Minus className="h-4 w-4" />
                          </button>
                          <span className="w-8 text-center text-sm font-extrabold text-emerald-deep">{item.qty}</span>
                          <button
                            type="button"
                            onClick={() => setQty(p.id, Math.min(p.stock, item.qty + 1))}
                            disabled={item.qty >= p.stock}
                            aria-label={`Increase quantity of ${p.name}`}
                            className="rounded-full p-1.5 text-emerald-deep transition hover:bg-ivory disabled:opacity-40"
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-base font-extrabold text-emerald-deep">{formatPrice(p.price * item.qty)}</span>
                          <button
                            type="button"
                            onClick={() => { removeFromCart(p.id); showToast(`${p.name} removed from cart`) }}
                            aria-label={`Remove ${p.name} from cart`}
                            className="rounded-full p-2 text-ink/40 transition hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
              <div className="mt-4 flex items-center justify-between">
                <Link to="/shop" className="text-sm font-bold text-gold-dark underline-offset-2 hover:underline">
                  ← Continue Shopping
                </Link>
                <button
                  type="button"
                  onClick={() => { clearCart(); showToast('Cart cleared') }}
                  className="text-sm font-semibold text-ink/50 underline-offset-2 hover:underline"
                >
                  Clear Cart
                </button>
              </div>
            </div>

            {/* Summary */}
            <div className="lg:sticky lg:top-40">
              <OrderSummary totals={totals}>
                <Link to="/checkout" className="block">
                  <Button className="w-full" size="lg">Proceed to Checkout →</Button>
                </Link>
                <p className="text-center text-xs text-ink/50">
                  Secure checkout • Cash on Delivery available
                </p>
              </OrderSummary>
            </div>
          </div>
        )}
      </div>
    </main>
  )
}
