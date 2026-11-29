import { useEffect, useState } from 'react'
import { Seo } from '../lib/seo'
import {
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  Lock,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  ShoppingCart,
  Star,
  Truck,
  X,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import ProductCard from '../components/ui/ProductCard'
import SectionHeading from '../components/ui/SectionHeading'
import Badge from '../components/ui/Badge'
import Button from '../components/ui/Button'
import { discountPercent, formatPrice, paymentMethods, type Product } from '../data/products'
import { getCatalogProductById } from '../lib/catalog'
import { isReviewHidden } from '../lib/admin/data'
import { fetchReviews, isRemoteReady, submitReviewRow } from '../lib/supabaseDb'
import { resolveIcon } from '../lib/icons'
import { addRecentlyViewed, getRecentlyViewedIds } from '../lib/recentlyViewed'
import { getRelated, getSimilar, ratingDistribution, reviewsFor, warrantyFor } from '../lib/recommendations'
import { useStore } from '../store/StoreContext'

function Stars({ rating, size = 'h-4 w-4' }: { rating: number; size?: string }) {
  const filled = Math.round(rating)
  return (
    <span className="flex items-center gap-0.5" aria-label={`Rated ${rating} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={`${size} ${i <= filled ? 'fill-gold text-gold' : 'fill-ink/10 text-ink/20'}`} />
      ))}
    </span>
  )
}

type Slide = { id: string; label: string; kind: 'photo' | 'crop' | 'tile'; src?: string; transform?: string }

/**
 * Gallery slides for a product. A photo product gets the full photo plus
 * two real detail crops of the same photo (top-left and bottom-right);
 * a product without a photo yet gets its branded placeholder tile.
 * Real multi-angle photos replace these crops when they arrive.
 */
function buildSlides(p: Product): Slide[] {
  if (!p.image) return [{ id: 'tile', label: p.imageLabel, kind: 'tile' }]
  return [
    { id: 'main', label: 'Product view', kind: 'photo', src: p.image },
    { id: 'detail', label: 'Detail view', kind: 'crop', src: p.image, transform: 'scale(2.4) translate(20%, 20%)' },
    { id: 'closeup', label: 'Close-up', kind: 'crop', src: p.image, transform: 'scale(2.4) translate(-20%, -20%)' },
  ]
}

type TabId = 'description' | 'specs' | 'reviews' | 'warranty'

const tabs: Array<{ id: TabId; label: string }> = [
  { id: 'description', label: 'Product Description' },
  { id: 'specs', label: 'Specifications' },
  { id: 'reviews', label: 'Customer Reviews' },
  { id: 'warranty', label: 'Warranty & Return Policy' },
]

/** Premium product details page — /product/:productId (Step 4). */
export default function ProductDetail() {
  const { productId } = useParams<{ productId: string }>()
  const product = productId ? getCatalogProductById(productId) : undefined
  const { addToCart, openCart, toggleWishlist, isWishlisted, showToast, user } = useStore()
  const [qty, setQty] = useState(1)
  const [tab, setTab] = useState<TabId>('description')
  const [slide, setSlide] = useState(0)
  const [hoverZoom, setHoverZoom] = useState(false)
  const [origin, setOrigin] = useState({ x: 50, y: 50 })
  const [lightbox, setLightbox] = useState(false)
  const [lightboxZoom, setLightboxZoom] = useState(1)
  const [recent, setRecent] = useState<Product[]>([])
  const [remoteReviews, setRemoteReviews] = useState<Array<{ name: string; location: string; rating: number; text: string }> | null>(null)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [reviewRating, setReviewRating] = useState(5)
  const [reviewText, setReviewText] = useState('')
  const [reviewBusy, setReviewBusy] = useState(false)
  const [reviewError, setReviewError] = useState<string | null>(null)

  // Real reviews from Supabase when connected; otherwise the sample set.
  useEffect(() => {
    if (!product) return
    void (async () => {
      if (!(await isRemoteReady())) return
      const rows = await fetchReviews(product.id)
      if (rows) setRemoteReviews(rows.map((r) => ({ name: r.name, location: '', rating: r.rating, text: r.text })))
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.id])

  // New product: reset the page, scroll up, record the view.
  useEffect(() => {
    if (!product) return
    window.scrollTo({ top: 0 })
    setQty(1)
    setTab('description')
    setSlide(0)
    setLightbox(false)
    setLightboxZoom(1)
    addRecentlyViewed(product.id)
    setRecent(
      getRecentlyViewedIds()
        .filter((id) => id !== product.id)
        .map((id) => getCatalogProductById(id))
        .filter((p): p is Product => Boolean(p))
        .slice(0, 4),
    )
  }, [product?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // Lightbox keyboard: Esc closes, arrows change the slide.
  useEffect(() => {
    if (!lightbox) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightbox(false)
      if (e.key === 'ArrowLeft') setSlide((s) => (s - 1 + slides.length) % slides.length)
      if (e.key === 'ArrowRight') setSlide((s) => (s + 1) % slides.length)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lightbox])

  if (!product) {
    return (
      <main className="bg-white py-20">
        <div className="mx-auto max-w-xl px-4 text-center sm:px-6">
          <SectionHeading eyebrow="404" title="Product Not Found" subtitle="This product does not exist or has been removed." />
          <div className="mt-8">
            <Link to="/shop"><Button>Back to Shop</Button></Link>
          </div>
        </div>
      </main>
    )
  }

  const slides = buildSlides(product)
  const current = slides[slide]
  const discount = discountPercent(product)
  const outOfStock = product.stock <= 0
  const lowStock = !outOfStock && product.stock <= 10
  const wished = isWishlisted(product.id)
  const Icon = resolveIcon(product.icon)
  const related = getRelated(product)
  const similar = getSimilar(product)
  const reviews = remoteReviews ?? reviewsFor(product)
    .map((r, i) => ({ ...r, id: `${product.id}-${i}` }))
    .filter((r) => !isReviewHidden(r.id))
  const displayRating = remoteReviews && remoteReviews.length > 0
    ? Math.round((remoteReviews.reduce((s, r) => s + r.rating, 0) / remoteReviews.length) * 10) / 10
    : product.rating
  const displayReviewCount = remoteReviews ? remoteReviews.length : product.reviews
  const distribution = ratingDistribution(displayRating)

  const submitReview = async () => {
    if (!product) return
    if (reviewText.trim().length < 10) { setReviewError('Please write at least a few words about the product.'); return }
    if (!user) { setReviewError('Please sign in to write a review.'); return }
    setReviewBusy(true)
    setReviewError(null)
    try {
      await submitReviewRow({ productId: product.id, userId: user.id, reviewerName: user.name, rating: reviewRating, text: reviewText.trim() })
      const rows = await fetchReviews(product.id)
      if (rows) setRemoteReviews(rows.map((r) => ({ name: r.name, location: '', rating: r.rating, text: r.text })))
      setReviewOpen(false)
      setReviewText('')
      showToast('Thank you — your review is now visible.')
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Could not submit your review.')
    } finally {
      setReviewBusy(false)
    }
  }
  const warranty = warrantyFor(product.categoryId)

  const handleAdd = () => addToCart(product, qty)
  const handleBuyNow = () => {
    addToCart(product, qty)
    openCart()
  }
  const onStageMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    setOrigin({
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
    })
  }

  const renderSlideVisual = (s: Slide, size: 'stage' | 'thumb' | 'lightbox') => {
    if (s.kind === 'tile') {
      return (
        <div className={`pattern-geometric flex h-full w-full flex-col items-center justify-center gap-3 bg-emerald-deep ${size === 'thumb' ? 'gap-1' : ''}`}>
          <span className={`flex items-center justify-center rounded-full bg-white/10 text-gold-light ring-1 ring-gold/50 ${size === 'thumb' ? 'h-8 w-8' : 'h-20 w-20'}`}>
            <Icon className={size === 'thumb' ? 'h-4 w-4' : 'h-10 w-10'} />
          </span>
          {size !== 'thumb' ? (
            <span className="font-display text-2xl tracking-wide text-white/75">{product.imageLabel}</span>
          ) : null}
        </div>
      )
    }
    const style: React.CSSProperties =
      s.kind === 'crop'
        ? { transform: s.transform }
        : size === 'stage'
          ? { transform: hoverZoom ? 'scale(2)' : 'scale(1)', transformOrigin: `${origin.x}% ${origin.y}%` }
          : size === 'lightbox'
            ? { transform: `scale(${lightboxZoom})` }
            : {}
    return (
      <img
        src={s.src}
        alt={`${product.name} — ${s.label}`}
        width={1200}
        height={1200}
        loading={size === 'stage' ? 'eager' : 'lazy'}
        decoding="async"
        style={style}
        className={`h-full w-full object-cover ${size === 'stage' && s.kind === 'photo' ? 'transition-transform duration-300' : ''} ${size === 'lightbox' ? 'transition-transform duration-200' : ''}`}
      />
    )
  }

  return (
    <main className="bg-white py-10">
      <Seo
        title={product.name}
        description={`${product.name} by ${product.brand} — ${formatPrice(product.price)} at Al-Barakah Gadgets. Genuine product with warranty, delivered across Bangladesh.`}
        ogType="product"
        ogImage={product.image}
        jsonLd={{
          id: 'product',
          data: {
            '@context': 'https://schema.org',
            '@type': 'Product',
            name: product.name,
            brand: { '@type': 'Brand', name: product.brand },
            description: product.description,
            image: product.image,
            offers: {
              '@type': 'Offer',
              priceCurrency: 'BDT',
              price: product.price,
              availability: product.stock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
            },
            aggregateRating: { '@type': 'AggregateRating', ratingValue: product.rating, reviewCount: product.reviews },
          },
        }}
      />
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-sm text-ink/55">
          <Link to="/" className="hover:text-gold-dark">Home</Link>
          <ChevronRight className="h-4 w-4" />
          <Link to="/shop" className="hover:text-gold-dark">Shop</Link>
          <ChevronRight className="h-4 w-4" />
          <Link to={`/shop/category/${product.categoryId}`} className="hover:text-gold-dark">{product.category}</Link>
          <ChevronRight className="h-4 w-4" />
          <span className="font-semibold text-emerald-deep">{product.name}</span>
        </nav>

        {/* Two-column layout: gallery left, buy box right */}
        <div className="mt-8 grid gap-10 lg:grid-cols-2">
          {/* Gallery */}
          <div>
            <div
              className="relative cursor-zoom-in overflow-hidden rounded-3xl border border-gold/25 bg-ivory shadow-card ring-1 ring-gold/15"
              onMouseMove={current.kind === 'photo' ? onStageMove : undefined}
              onMouseEnter={() => setHoverZoom(true)}
              onMouseLeave={() => setHoverZoom(false)}
              onClick={() => setLightbox(true)}
              role="button"
              tabIndex={0}
              aria-label={`${product.name} — click to open the image viewer`}
              onKeyDown={(e) => { if (e.key === 'Enter') setLightbox(true) }}
            >
              <div className="aspect-square w-full">{renderSlideVisual(current, 'stage')}</div>
              <div className="absolute left-4 top-4 flex flex-col items-start gap-1.5">
                {discount ? (
                  <span className="rounded-full bg-gold px-3 py-1 text-sm font-extrabold text-white shadow-sm">-{discount}%</span>
                ) : null}
                {product.badge ? <Badge tone={product.badge === 'Offer' ? 'gold' : 'emerald'}>{product.badge}</Badge> : null}
                {outOfStock ? (
                  <span className="rounded-full bg-emerald-deep px-3 py-1 text-sm font-extrabold text-white shadow-sm">Out of Stock</span>
                ) : null}
              </div>
              <span className="absolute bottom-4 right-4 flex items-center gap-1.5 rounded-full bg-emerald-deep/80 px-3 py-1.5 text-xs font-bold text-white backdrop-blur-sm">
                <ZoomIn className="h-3.5 w-3.5" /> Click to zoom
              </span>
            </div>

            {/* Thumbnails */}
            <div className="mt-4 flex gap-3" role="tablist" aria-label="Product images">
              {slides.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={slide === i}
                  aria-label={`${s.label} — image ${i + 1} of ${slides.length}`}
                  onClick={() => setSlide(i)}
                  className={`relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border-2 transition ${
                    slide === i ? 'border-gold ring-2 ring-gold/30' : 'border-gold/20 hover:border-gold/60'
                  }`}
                >
                  {renderSlideVisual(s, 'thumb')}
                  <span className="absolute inset-x-0 bottom-0 bg-emerald-deep/70 px-1 py-0.5 text-[10px] font-bold text-white">
                    {s.label}
                  </span>
                </button>
              ))}
            </div>

            <div className="mt-4 grid grid-cols-3 gap-3 text-center text-xs font-semibold text-emerald-deep">
              {[
                { icon: ShieldCheck, label: '100% Genuine' },
                { icon: Truck, label: 'Fast Delivery' },
                { icon: RotateCcw, label: '7-Day Easy Return' },
              ].map(({ icon: I, label }) => (
                <div key={label} className="flex flex-col items-center gap-1.5 rounded-2xl border border-gold/20 bg-ivory px-2 py-3">
                  <I className="h-5 w-5 text-gold" />
                  {label}
                </div>
              ))}
            </div>
          </div>

          {/* Buy box */}
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-gold-dark">
              {product.brand} • {product.category}
            </p>
            <h1 className="mt-2 font-display text-3xl leading-tight text-emerald-deep sm:text-4xl">{product.name}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
              <Stars rating={product.rating} />
              <span className="font-bold text-ink">{product.rating}</span>
              <button type="button" onClick={() => setTab('reviews')} className="text-ink/50 underline-offset-2 hover:text-gold-dark hover:underline">
                ({displayReviewCount} reviews)
              </button>
              <span className="text-ink/25">•</span>
              <span className="font-semibold text-emerald-forest">{product.sold.toLocaleString('en-US')} sold</span>
            </div>

            <div className="mt-5 flex flex-wrap items-baseline gap-3">
              <span className="font-display text-4xl text-emerald-deep">{formatPrice(product.price)}</span>
              {product.oldPrice ? (
                <>
                  <span className="text-lg text-ink/40 line-through">{formatPrice(product.oldPrice)}</span>
                  <span className="rounded-full bg-gold/10 px-3 py-1 text-sm font-bold text-gold-dark ring-1 ring-gold/40">
                    Save {formatPrice(product.oldPrice - product.price)} ({discount}% off)
                  </span>
                </>
              ) : null}
            </div>

            <p className="mt-3 text-sm font-semibold">
              {outOfStock ? (
                <span className="text-red-600">● Out of Stock — more units on the way</span>
              ) : lowStock ? (
                <span className="text-gold-dark">● In Stock — only {product.stock} left, order soon</span>
              ) : (
                <span className="text-emerald-forest">● In Stock — {product.stock} available</span>
              )}
            </p>

            <p className="mt-5 leading-relaxed text-ink/75">{product.description}</p>

            {/* Quantity + actions */}
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <div className="flex items-center rounded-full border-2 border-emerald-forest/20 px-1 py-1">
                <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={outOfStock} aria-label="Decrease quantity" className="rounded-full p-2 text-emerald-deep transition hover:bg-ivory disabled:opacity-40">
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-10 text-center text-base font-extrabold text-emerald-deep" aria-label={`Quantity ${qty}`}>{qty}</span>
                <button type="button" onClick={() => setQty((q) => Math.min(product.stock || 1, q + 1))} disabled={outOfStock || qty >= product.stock} aria-label="Increase quantity" className="rounded-full p-2 text-emerald-deep transition hover:bg-ivory disabled:opacity-40">
                  <Plus className="h-4 w-4" />
                </button>
              </div>
              {outOfStock ? (
                <Button variant="secondary" size="lg" onClick={() => showToast(`We'll notify you when ${product.name} is back in stock.`)}>
                  <Bell className="h-4 w-4" /> Notify Me
                </Button>
              ) : (
                <>
                  <Button size="lg" onClick={handleAdd}>
                    <ShoppingCart className="h-4 w-4" /> Add to Cart
                  </Button>
                  <Button variant="gold" size="lg" onClick={handleBuyNow}>
                    <Zap className="h-4 w-4" /> Buy Now
                  </Button>
                </>
              )}
              <button
                type="button"
                onClick={() => toggleWishlist(product)}
                aria-pressed={wished}
                className={`flex items-center gap-2 rounded-full border-2 px-5 py-3 text-sm font-bold transition ${
                  wished ? 'border-gold bg-gold text-emerald-deep' : 'border-emerald-deep/15 text-emerald-deep hover:border-gold hover:text-gold-dark'
                }`}
              >
                <Heart className={`h-4 w-4 ${wished ? 'fill-emerald-deep' : ''}`} />
                {wished ? 'Saved' : 'Add to Wishlist'}
              </button>
            </div>

            {/* Delivery box */}
            <div className="mt-7 rounded-2xl border border-gold/25 bg-ivory p-5">
              <ul className="space-y-2.5 text-sm text-ink/75">
                <li className="flex items-start gap-2.5">
                  <Truck className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                  {product.price >= 3000 ? (
                    <span><strong className="text-emerald-deep">Free delivery</strong> on this order (over ৳3,000) — 2–3 days inside Dhaka, 3–5 days outside.</span>
                  ) : (
                    <span>Delivery ৳60 — <strong className="text-emerald-deep">free over ৳3,000</strong>. 2–3 days inside Dhaka, 3–5 days outside.</span>
                  )}
                </li>
                <li className="flex items-start gap-2.5">
                  <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                  7-day easy return on damaged or wrong items.
                </li>
                <li className="flex items-start gap-2.5">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                  Secure payment — bKash, Nagad, cards or Cash on Delivery.
                </li>
              </ul>
              <div className="mt-4 flex flex-wrap gap-2">
                {paymentMethods.map((m) => (
                  <span key={m} className="rounded-full border border-gold/40 bg-white px-3 py-1 text-xs font-bold text-gold-dark">
                    {m}
                  </span>
                ))}
              </div>
            </div>

            {/* Meta */}
            <dl className="mt-6 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              {[
                ['SKU', `ABG-${product.id.toUpperCase()}`],
                ['Brand', product.brand],
                ['Category', product.category],
                ['Availability', outOfStock ? 'Out of Stock' : 'In Stock'],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-ivory px-3 py-2.5 ring-1 ring-gold/15">
                  <dt className="text-xs font-bold uppercase tracking-wider text-ink/45">{k}</dt>
                  <dd className="mt-0.5 font-bold text-emerald-deep">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        {/* Information tabs */}
        <section className="mt-14">
          <div className="flex gap-1 overflow-x-auto border-b border-gold/25" role="tablist" aria-label="Product information">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`whitespace-nowrap border-b-2 px-4 py-3 text-sm font-bold transition sm:px-6 ${
                  tab === t.id
                    ? 'border-gold text-emerald-deep'
                    : 'border-transparent text-ink/50 hover:text-emerald-deep'
                }`}
              >
                {t.label}
                {t.id === 'reviews' ? ` (${displayReviewCount})` : null}
              </button>
            ))}
          </div>

          <div className="py-8">
            {tab === 'description' ? (
              <div className="max-w-3xl">
                <p className="leading-relaxed text-ink/80">{product.description}</p>
                <h3 className="mt-6 font-display text-xl text-emerald-deep">Key Highlights</h3>
                <ul className="mt-3 space-y-2.5">
                  {product.specs.slice(0, 3).map(([label, value]) => (
                    <li key={label} className="flex items-start gap-2.5 text-sm text-ink/75">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
                      <span><strong className="text-emerald-deep">{label}:</strong> {value}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {tab === 'specs' ? (
              <div className="overflow-hidden rounded-2xl border border-gold/25">
                {product.specs.map(([label, value], i) => (
                  <div key={label} className={`grid grid-cols-2 gap-4 px-5 py-3.5 text-sm sm:grid-cols-[220px_1fr] ${i % 2 === 0 ? 'bg-ivory' : 'bg-white'}`}>
                    <span className="font-bold text-emerald-deep">{label}</span>
                    <span className="text-ink/75">{value}</span>
                  </div>
                ))}
              </div>
            ) : null}

            {tab === 'reviews' ? (
              <div>
                <div className="flex flex-col gap-6 rounded-2xl border border-gold/25 bg-ivory p-6 sm:flex-row sm:items-center">
                  <div className="text-center sm:text-left">
                    <span className="font-display text-5xl text-emerald-deep">{displayRating}</span>
                    <div className="mt-1 flex justify-center sm:justify-start"><Stars rating={displayRating} size="h-5 w-5" /></div>
                    <p className="mt-1 text-sm text-ink/60">Based on {displayReviewCount} reviews</p>
                  </div>
                  <div className="flex-1 space-y-1.5">
                    {distribution.map(({ stars, percent }) => (
                      <div key={stars} className="flex items-center gap-3 text-sm">
                        <span className="w-8 shrink-0 font-bold text-emerald-deep">{stars} ★</span>
                        <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white ring-1 ring-gold/20">
                          <div className="h-full rounded-full bg-gold" style={{ width: `${percent}%` }} />
                        </div>
                        <span className="w-10 shrink-0 text-right font-semibold text-ink/60">{percent}%</span>
                      </div>
                    ))}
                  </div>
                  {remoteReviews ? (
                    <Button variant="secondary" size="sm" onClick={() => setReviewOpen((v) => !v)}>
                      {reviewOpen ? 'Close Form' : 'Write a Review'}
                    </Button>
                  ) : (
                    <Button variant="secondary" size="sm" onClick={() => showToast('Reviews open once the Supabase backend is connected — the admin can enable it from the dashboard.')}>
                      Write a Review
                    </Button>
                  )}
                </div>

                {reviewOpen && remoteReviews ? (
                  <div className="mt-5 rounded-2xl border border-gold/25 bg-white p-6 shadow-card">
                    <h3 className="font-display text-lg text-emerald-deep">Write a Review</h3>
                    {!user ? (
                      <p className="mt-2 text-sm text-ink/65">
                        Please <Link to="/login" className="font-bold text-gold-dark hover:underline">sign in</Link> to write a review.
                      </p>
                    ) : (
                      <>
                        <div className="mt-3 flex items-center gap-1" role="radiogroup" aria-label="Your rating">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <button
                              key={n}
                              type="button"
                              role="radio"
                              aria-checked={reviewRating === n}
                              aria-label={`${n} star${n > 1 ? 's' : ''}`}
                              onClick={() => setReviewRating(n)}
                              className="rounded-full p-1"
                            >
                              <Star className={`h-6 w-6 ${n <= reviewRating ? 'fill-gold text-gold' : 'fill-ink/10 text-ink/20'}`} />
                            </button>
                          ))}
                          <span className="ml-2 text-sm font-bold text-emerald-deep">{reviewRating} out of 5</span>
                        </div>
                        <textarea
                          value={reviewText}
                          onChange={(e) => setReviewText(e.target.value)}
                          rows={3}
                          placeholder="How is the product? What did you like?"
                          className="mt-3 w-full resize-none rounded-xl border border-emerald-deep/15 bg-white px-4 py-3 text-sm outline-none placeholder:text-ink/35 focus:border-gold focus:ring-2 focus:ring-gold/25"
                        />
                        {reviewError ? <p className="mt-2 text-xs font-semibold text-red-600" role="alert">{reviewError}</p> : null}
                        <div className="mt-3 flex gap-3">
                          <Button size="sm" onClick={() => void submitReview()} disabled={reviewBusy}>
                            {reviewBusy ? 'Submitting…' : 'Submit Review'}
                          </Button>
                          <Button type="button" variant="secondary" size="sm" onClick={() => setReviewOpen(false)}>Cancel</Button>
                        </div>
                      </>
                    )}
                  </div>
                ) : null}

                <div className="mt-5 grid gap-5 md:grid-cols-3">
                  {reviews.length === 0 ? (
                    <p className="rounded-2xl border border-gold/25 bg-white p-6 text-sm text-ink/60 shadow-card md:col-span-3">
                      No reviews yet — be the first to share your experience with this product.
                    </p>
                  ) : (
                    reviews.map((r) => (
                      <figure key={r.name} className="rounded-2xl border border-gold/25 bg-white p-6 shadow-card">
                        <Stars rating={r.rating} />
                        <blockquote className="mt-3 leading-relaxed text-ink/80">“{r.text}”</blockquote>
                        <figcaption className="mt-4 text-sm font-bold text-emerald-deep">
                          {r.name} <span className="font-medium text-ink/50">{r.location ? `• ${r.location} • ` : '• '}Verified Buyer</span>
                        </figcaption>
                      </figure>
                    ))
                  )}
                </div>
                {remoteReviews ? (
                  <p className="mt-4 text-xs text-ink/45">Real customer reviews, stored in Supabase.</p>
                ) : (
                  <p className="mt-4 text-xs text-ink/45">Sample reviews for demonstration — replace with real customer reviews before launch.</p>
                )}
              </div>
            ) : null}

            {tab === 'warranty' ? (
              <div className="max-w-3xl">
                <div className="flex items-center gap-4 rounded-2xl border border-gold/25 bg-ivory p-6">
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-emerald-forest text-gold-light">
                    <ShieldCheck className="h-7 w-7" />
                  </span>
                  <div>
                    <p className="font-display text-2xl text-emerald-deep">{warranty.label}</p>
                    <p className="text-sm text-ink/60">Official warranty on the {product.name}, from the date of delivery.</p>
                  </div>
                </div>
                <h3 className="mt-6 font-display text-xl text-emerald-deep">What the warranty covers</h3>
                <ul className="mt-3 space-y-2.5">
                  {['Manufacturing defects and hardware faults', 'Battery and charging issues (where applicable)', 'Free repair or replacement for covered faults'].map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-sm text-ink/75">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-gold" />{item}
                    </li>
                  ))}
                </ul>
                <h3 className="mt-6 font-display text-xl text-emerald-deep">7-Day Easy Return</h3>
                <p className="mt-2 leading-relaxed text-sm text-ink/75">
                  Return the product within 7 days of delivery if it arrives damaged, defective or different from what
                  you ordered. The item must be unused and in its original packaging. Refunds go back to your original
                  payment method, or as store credit if you prefer.
                </p>
                <h3 className="mt-6 font-display text-xl text-emerald-deep">How to claim</h3>
                <p className="mt-2 leading-relaxed text-sm text-ink/75">
                  Message us on WhatsApp or call customer support with your order number and a photo of the issue.
                  We will arrange pickup and a repair or replacement.
                </p>
                <p className="mt-4 text-xs text-ink/45">Warranty terms are a sample — confirm the official terms with your supplier before launch.</p>
              </div>
            ) : null}
          </div>
        </section>

        {/* Related products */}
        {related.length > 0 ? (
          <section className="mt-6">
            <SectionHeading eyebrow="You May Also Like" title="Related Products" subtitle={`More from ${product.category}.`} />
            <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
              {related.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        ) : null}

        {/* Similar products */}
        {similar.length > 0 ? (
          <section className="mt-14">
            <SectionHeading eyebrow="Similar Picks" title="Similar Products" subtitle={`Same brand or a similar price — other customers also viewed these.`} />
            <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
              {similar.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        ) : null}

        {/* Recently viewed */}
        {recent.length > 0 ? (
          <section className="mt-14">
            <SectionHeading eyebrow="Your History" title="Recently Viewed Products" subtitle="Products you looked at earlier." />
            <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
              {recent.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        ) : null}
      </div>

      {/* Image lightbox with zoom */}
      {lightbox ? (
        <div className="fixed inset-0 z-[70] flex flex-col bg-emerald-deep/95 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label={`${product.name} — image viewer`}>
          <div className="flex items-center justify-between px-4 py-4 sm:px-8">
            <p className="truncate text-sm font-bold text-white sm:text-base">
              {product.name} <span className="font-medium text-white/60">— {current.label} ({slide + 1} / {slides.length})</span>
            </p>
            <button type="button" onClick={() => setLightbox(false)} aria-label="Close image viewer" className="rounded-full bg-white/10 p-2 text-white transition hover:bg-white/20">
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="flex min-h-0 flex-1 items-center justify-center gap-2 px-2 sm:gap-4 sm:px-6">
            <button type="button" onClick={() => setSlide((s) => (s - 1 + slides.length) % slides.length)} aria-label="Previous image" className="shrink-0 rounded-full bg-white/10 p-3 text-white transition hover:bg-white/20">
              <ChevronLeft className="h-6 w-6" />
            </button>
            <div className="flex max-h-full min-w-0 items-center justify-center overflow-hidden rounded-2xl">
              <div className="aspect-square max-h-[62vh] w-full max-w-[62vh] overflow-hidden rounded-2xl">
                {renderSlideVisual(current, 'lightbox')}
              </div>
            </div>
            <button type="button" onClick={() => setSlide((s) => (s + 1) % slides.length)} aria-label="Next image" className="shrink-0 rounded-full bg-white/10 p-3 text-white transition hover:bg-white/20">
              <ChevronRight className="h-6 w-6" />
            </button>
          </div>
          <div className="flex flex-col items-center gap-3 px-4 py-5">
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setLightboxZoom((z) => Math.max(1, z - 0.5))} disabled={lightboxZoom <= 1} aria-label="Zoom out" className="rounded-full bg-white/10 p-2.5 text-white transition hover:bg-white/20 disabled:opacity-40">
                <ZoomOut className="h-5 w-5" />
              </button>
              <span className="w-14 text-center text-sm font-bold text-white">{Math.round(lightboxZoom * 100)}%</span>
              <button type="button" onClick={() => setLightboxZoom((z) => Math.min(3, z + 0.5))} disabled={lightboxZoom >= 3} aria-label="Zoom in" className="rounded-full bg-white/10 p-2.5 text-white transition hover:bg-white/20 disabled:opacity-40">
                <ZoomIn className="h-5 w-5" />
              </button>
            </div>
            <div className="flex gap-2">
              {slides.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSlide(i)}
                  aria-label={`${s.label} — image ${i + 1}`}
                  className={`h-14 w-14 overflow-hidden rounded-lg border-2 transition ${slide === i ? 'border-gold' : 'border-white/20 hover:border-white/50'}`}
                >
                  {renderSlideVisual(s, 'thumb')}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </main>
  )
}
