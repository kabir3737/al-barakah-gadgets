import { Bell, Heart, Minus, Plus, ShoppingCart, Star } from 'lucide-react'
import { Link } from 'react-router-dom'
import { discountPercent, formatPrice, type Product } from '../../data/products'
import { resolveIcon } from '../../lib/icons'
import { useStore } from '../../store/StoreContext'
import Badge from './Badge'
import Button from './Button'

function Stars({ rating }: { rating: number }) {
  const filled = Math.round(rating)
  return (
    <span className="flex items-center gap-0.5" aria-label={`Rated ${rating} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={`h-3.5 w-3.5 ${i <= filled ? 'fill-gold text-gold' : 'fill-ink/10 text-ink/20'}`}
        />
      ))}
    </span>
  )
}

/**
 * Product card — white, subtle gold border, soft shadow.
 * Price in BDT (৳) in deep emerald, discount in gold.
 * The image and title link to the product details page; wishlist
 * and cart buttons act without navigating. Out-of-stock products
 * show a badge and a Notify Me action instead of Add to Cart.
 */
export default function ProductCard({ product }: { product: Product }) {
  const { addToCart, toggleWishlist, isWishlisted, isInCart, qtyInCart, setQty, openCart, showToast } =
    useStore()
  const discount = discountPercent(product)
  const wished = isWishlisted(product.id)
  const inCart = isInCart(product.id)
  const outOfStock = product.stock <= 0
  const Icon = resolveIcon(product.icon)

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-gold/25 bg-white shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-gold/60 hover:shadow-card-hover">
      <div className="relative h-52 overflow-hidden bg-ivory">
        <Link to={`/product/${product.id}`} aria-label={`View ${product.name}`} className="block h-full w-full">
          {product.image ? (
            <img
              src={product.image}
              alt={product.name}
              width={1200}
              height={1200}
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="pattern-geometric flex h-full w-full flex-col items-center justify-center gap-3 bg-emerald-deep">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white/10 text-gold-light ring-1 ring-gold/50">
                <Icon className="h-8 w-8" />
              </span>
              <span className="font-display text-lg tracking-wide text-white/75">
                {product.imageLabel}
              </span>
            </div>
          )}
        </Link>

        <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
          {outOfStock ? (
            <span className="rounded-full bg-emerald-deep px-2.5 py-1 text-xs font-extrabold text-white shadow-sm ring-1 ring-gold/40">
              Out of Stock
            </span>
          ) : (
            <>
              {discount ? (
                <span className="rounded-full bg-gold px-2.5 py-1 text-xs font-extrabold text-white shadow-sm">
                  -{discount}%
                </span>
              ) : null}
              {product.badge ? <Badge tone={product.badge === 'Offer' ? 'gold' : 'emerald'}>{product.badge}</Badge> : null}
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => toggleWishlist(product)}
          aria-label={wished ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          aria-pressed={wished}
          className={`absolute right-3 top-3 rounded-full p-2 shadow-sm ring-1 ring-black/5 transition hover:scale-105 ${
            wished ? 'bg-gold text-white' : 'bg-white text-emerald-deep hover:text-gold'
          }`}
        >
          <Heart className={`h-4 w-4 ${wished ? 'fill-white' : ''}`} />
        </button>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-5">
        <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-gold-dark">
          {product.brand} • {product.category}
        </span>
        <h3 className="line-clamp-2 min-h-[2.75rem] text-base font-bold leading-snug text-emerald-deep">
          <Link to={`/product/${product.id}`} className="transition hover:text-emerald-forest">
            {product.name}
          </Link>
        </h3>
        <div className="flex items-center gap-1.5 text-sm">
          <Stars rating={product.rating} />
          <span className="font-semibold text-ink">{product.rating}</span>
          <span className="text-ink/50">({product.reviews})</span>
        </div>
        <div className="mt-1 flex flex-wrap items-baseline gap-2">
          <span className="font-display text-2xl text-emerald-deep">
            {formatPrice(product.price)}
          </span>
          {product.oldPrice ? (
            <span className="text-sm text-ink/40 line-through">
              {formatPrice(product.oldPrice)}
            </span>
          ) : null}
        </div>
        {product.oldPrice ? (
          <p className="text-xs font-semibold text-gold-dark">
            You save {formatPrice(product.oldPrice - product.price)}
          </p>
        ) : null}

        <div className="mt-auto pt-3">
          {outOfStock ? (
            <Button
              variant="secondary"
              size="sm"
              className="w-full"
              onClick={() => showToast(`We'll notify you when ${product.name} is back in stock.`)}
            >
              <Bell className="h-4 w-4" /> Notify Me
            </Button>
          ) : inCart ? (
            <div className="flex items-center gap-2">
              <div className="flex flex-1 items-center justify-between rounded-full border-2 border-emerald-forest/20 px-1 py-1">
                <button
                  type="button"
                  onClick={() => setQty(product.id, qtyInCart(product.id) - 1)}
                  aria-label="Decrease quantity"
                  className="rounded-full p-1.5 text-emerald-deep transition hover:bg-ivory"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="text-sm font-extrabold text-emerald-deep">
                  {qtyInCart(product.id)} in cart
                </span>
                <button
                  type="button"
                  onClick={() => addToCart(product)}
                  aria-label="Increase quantity"
                  className="rounded-full p-1.5 text-emerald-deep transition hover:bg-ivory"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={openCart}
                className="shrink-0 rounded-full bg-emerald-forest px-4 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-deep"
              >
                View Cart
              </button>
            </div>
          ) : (
            <Button className="w-full" size="sm" onClick={() => addToCart(product)}>
              <ShoppingCart className="h-4 w-4" /> Add to Cart
            </Button>
          )}
        </div>
      </div>
    </article>
  )
}
