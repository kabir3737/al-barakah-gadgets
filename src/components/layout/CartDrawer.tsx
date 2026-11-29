import { useEffect } from 'react'
import { Minus, Plus, ShoppingBag, Trash2, Truck, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import { DELIVERY_FEE, FREE_DELIVERY_OVER, formatPrice } from '../../data/products'
import { getCatalogProducts } from '../../lib/catalog'
import { getSettings } from '../../lib/settings'
import { resolveIcon } from '../../lib/icons'
import { useStore } from '../../store/StoreContext'

/** Slide-in cart drawer — opens from the header cart button. */
export default function CartDrawer() {
  const { isCartOpen, closeCart, cart, setQty, removeFromCart, clearCart, cartSubtotal } =
    useStore()

  useEffect(() => {
    if (!isCartOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeCart()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [isCartOpen, closeCart])

  if (!isCartOpen) return null

  const freeOver = getSettings().freeDeliveryOver || FREE_DELIVERY_OVER
  const delivery = cart.length === 0 || cartSubtotal >= freeOver ? 0 : (getSettings().deliveryFee ?? DELIVERY_FEE)
  const total = cartSubtotal + delivery
  const toFreeDelivery = Math.max(0, freeOver - cartSubtotal)

  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-label="Shopping cart" aria-modal="true">
      <button
        type="button"
        aria-label="Close cart"
        onClick={closeCart}
        className="absolute inset-0 bg-emerald-deep/60 backdrop-blur-[2px]"
      />
      <aside className="animate-drawer absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-gold/20 bg-ivory px-5 py-4">
          <h2 className="flex items-center gap-2 font-display text-xl text-emerald-deep">
            <ShoppingBag className="h-5 w-5 text-gold" /> Shopping Cart
            <span className="rounded-full bg-gold px-2 py-0.5 text-xs font-extrabold text-white">
              {cart.reduce((s, i) => s + i.qty, 0)}
            </span>
          </h2>
          <button type="button" onClick={closeCart} aria-label="Close cart" className="rounded-full p-2 text-ink/60 transition hover:bg-white hover:text-emerald-deep">
            <X className="h-5 w-5" />
          </button>
        </div>

        {cart.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
            <span className="flex h-20 w-20 items-center justify-center rounded-full bg-ivory text-gold ring-1 ring-gold/30">
              <ShoppingBag className="h-9 w-9" />
            </span>
            <div>
              <p className="font-display text-xl text-emerald-deep">Your cart is empty</p>
              <p className="mt-1 text-sm text-ink/60">Browse our best sellers and new arrivals to get started.</p>
            </div>
            <Link to="/shop" onClick={closeCart} className="rounded-full bg-emerald-forest px-6 py-3 text-sm font-bold text-white transition hover:bg-emerald-deep">
              Continue Shopping
            </Link>
          </div>
        ) : (
          <>
            <div className="border-b border-gold/20 bg-white px-5 py-3">
              {toFreeDelivery > 0 ? (
                <p className="flex items-center gap-2 text-sm text-ink/70">
                  <Truck className="h-4 w-4 shrink-0 text-gold" />
                  Add <strong className="text-emerald-deep">{formatPrice(toFreeDelivery)}</strong> more for free delivery
                </p>
              ) : (
                <p className="flex items-center gap-2 text-sm font-semibold text-emerald-forest">
                  <Truck className="h-4 w-4 text-gold" /> You have unlocked free delivery!
                </p>
              )}
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-ivory ring-1 ring-gold/20">
                <div
                  className="h-full rounded-full bg-gold transition-all"
                  style={{ width: `${Math.min(100, (cartSubtotal / freeOver) * 100)}%` }}
                />
              </div>
            </div>

            <ul className="flex-1 divide-y divide-ink/5 overflow-y-auto px-5">
              {cart.map((item) => {
                const p = getCatalogProducts().find((x) => x.id === item.productId)
                if (!p) return null
                const Icon = resolveIcon(p.icon)
                return (
                  <li key={item.productId} className="flex gap-3 py-4">
                    <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-ivory ring-1 ring-gold/20">
                      {p.image ? (
                        <img src={p.image} alt={p.name} width={1200} height={1200} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-emerald-deep text-gold-light">
                          <Icon className="h-7 w-7" />
                        </div>
                      )}
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col">
                      <p className="truncate text-sm font-bold text-emerald-deep">{p.name}</p>
                      <p className="text-xs text-ink/55">{formatPrice(p.price)} each</p>
                      <div className="mt-auto flex items-center justify-between pt-2">
                        <div className="flex items-center rounded-full border border-emerald-deep/15">
                          <button type="button" onClick={() => setQty(p.id, item.qty - 1)} aria-label="Decrease quantity" className="p-1.5 text-emerald-deep hover:text-gold">
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-7 text-center text-sm font-extrabold text-emerald-deep">{item.qty}</span>
                          <button type="button" onClick={() => setQty(p.id, item.qty + 1)} aria-label="Increase quantity" className="p-1.5 text-emerald-deep hover:text-gold">
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <span className="text-sm font-extrabold text-emerald-deep">{formatPrice(p.price * item.qty)}</span>
                      </div>
                    </div>
                    <button type="button" onClick={() => removeFromCart(p.id)} aria-label={`Remove ${p.name}`} className="self-start rounded-full p-1.5 text-ink/40 transition hover:bg-red-50 hover:text-red-600">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                )
              })}
            </ul>

            <div className="border-t border-gold/20 bg-ivory px-5 py-4">
              <div className="space-y-1.5 text-sm">
                <p className="flex justify-between text-ink/70"><span>Subtotal</span><span className="font-bold text-ink">{formatPrice(cartSubtotal)}</span></p>
                <p className="flex justify-between text-ink/70"><span>Delivery</span><span className="font-bold text-ink">{delivery === 0 ? 'Free' : formatPrice(delivery)}</span></p>
                <p className="flex justify-between border-t border-gold/20 pt-2 text-base font-extrabold text-emerald-deep"><span>Total</span><span>{formatPrice(total)}</span></p>
              </div>
              <Link to="/cart" onClick={closeCart} className="mt-4 block rounded-full border-2 border-gold py-3 text-center text-sm font-bold text-gold-dark transition hover:bg-gold hover:text-white">
                View Cart
              </Link>
              <Link to="/checkout" onClick={closeCart} className="mt-2 block rounded-full bg-emerald-forest py-3 text-center text-sm font-bold text-white transition hover:bg-emerald-deep">
                Proceed to Checkout
              </Link>
              <button type="button" onClick={clearCart} className="mt-2 w-full py-1 text-center text-xs font-semibold text-ink/50 underline-offset-2 hover:underline">
                Clear cart
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  )
}
