import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Check, ChevronLeft, ChevronRight, Headphones, Lock, ShieldCheck, Star, Truck } from 'lucide-react'
import { Link } from 'react-router-dom'
import CategoryCard from '../components/ui/CategoryCard'
import CountdownTimer from '../components/ui/CountdownTimer'
import ProductCard from '../components/ui/ProductCard'
import SectionHeading from '../components/ui/SectionHeading'
import Button from '../components/ui/Button'
import { discountPercent, formatPrice, testimonials } from '../data/products'
import { getActiveBanner, type PromoBanner } from '../lib/admin/data'
import { fetchBanners, isRemoteReady } from '../lib/supabaseDb'
import { getCatalogCategories, getCatalogProductById, getCatalogProducts } from '../lib/catalog'
import { useBrandAssets } from '../lib/brand'
import { brand } from '../styles/tokens'
import { useStore } from '../store/StoreContext'
import { Seo } from '../lib/seo'

/** Year-End Sale ends 31 Dec 2026 — countdown target (fixed date). */
const SALE_END = new Date('2026-12-31T23:59:59+06:00')

const trustItems = [
  { icon: ShieldCheck, title: 'Quality Products', text: 'Every product is 100% genuine and covered by warranty — no compromises, ever.' },
  { icon: Truck, title: 'Fast Delivery', text: 'Careful packaging and tracked delivery across Bangladesh, so your order arrives safe and on time.' },
  { icon: Lock, title: 'Secure Payment', text: 'Pay safely with bKash, Nagad, cards or Cash on Delivery — your money is protected.' },
  { icon: Headphones, title: 'Customer Support', text: 'Friendly, honest help before and after your purchase — on call, WhatsApp and email.' },
]

export default function Home() {
  const { showToast, settings } = useStore()
  const [email, setEmail] = useState('')
  const [subscribed, setSubscribed] = useState(false)
  const [newsError, setNewsError] = useState('')
  const { banner: heroBanner } = useBrandAssets()
  const products = getCatalogProducts()
  const allCategories = getCatalogCategories()
  const [banner, setBanner] = useState<PromoBanner>(() => getActiveBanner())

  // Promo banners come from Supabase when connected (admin-managed).
  useEffect(() => {
    void (async () => {
      if (!(await isRemoteReady())) return
      const remote = await fetchBanners()
      const active = remote?.filter((b) => b.active).sort((a, b) => a.sortOrder - b.sortOrder)[0]
      if (active) setBanner(active)
    })()
  }, [])

  // Homepage picks from Admin → Settings (empty = built-in defaults).
  const featured = settings.featuredIds.length > 0
    ? settings.featuredIds.map((id) => getCatalogProductById(id)).filter((p): p is NonNullable<typeof p> => Boolean(p))
    : products.filter((p) => p.featured)
  const categories = settings.homeCategoryIds.length > 0
    ? settings.homeCategoryIds
        .map((id) => allCategories.find((c) => c.id === id))
        .filter((c): c is NonNullable<typeof c> => Boolean(c))
    : allCategories
  const bestSellers = products.filter((p) => p.isBestSeller).slice(0, 4)
  const newArrivals = products.filter((p) => p.isNew).slice(0, 4)
  const offers = products
    .filter((p) => (discountPercent(p) ?? 0) >= 20)
    .sort((a, b) => (discountPercent(b) ?? 0) - (discountPercent(a) ?? 0))
    .slice(0, 8)

  // ── Scroll-reveal (2026-12-08/09): one observer for the whole
  // home page. Each .reveal / .reveal-item / .reveal-heading fades
  // in once as it scrolls into view, then stays put. No
  // IntersectionObserver = show everything at once.
  const pageRef = useRef<HTMLElement>(null)
  useEffect(() => {
    const root = pageRef.current
    if (!root) return
    const items = Array.from(root.querySelectorAll('.reveal, .reveal-item, .reveal-heading'))
    if (!('IntersectionObserver' in window)) {
      items.forEach((el) => el.classList.add('is-visible'))
      return
    }
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible')
            obs.unobserve(entry.target)
          }
        })
      },
      { threshold: 0.15 },
    )
    items.forEach((el) => obs.observe(el))
    return () => obs.disconnect()
  }, [])

  // ── Special Offers carousel ──
  const offersTrackRef = useRef<HTMLDivElement>(null)
  const [offersCanPrev, setOffersCanPrev] = useState(false)
  const [offersCanNext, setOffersCanNext] = useState(false)
  const updateOffersArrows = () => {
    const track = offersTrackRef.current
    if (!track) return
    setOffersCanPrev(track.scrollLeft > 4)
    setOffersCanNext(track.scrollLeft + track.clientWidth < track.scrollWidth - 4)
  }
  useEffect(() => {
    updateOffersArrows()
    window.addEventListener('resize', updateOffersArrows)
    return () => window.removeEventListener('resize', updateOffersArrows)
  }, [])
  const scrollOffers = (dir: 1 | -1) => {
    const track = offersTrackRef.current
    if (!track) return
    // One card at a time: first card's width + the flex gap.
    const first = track.children[0] as HTMLElement | undefined
    const gap = parseFloat(getComputedStyle(track).columnGap || '20')
    const step = (first?.getBoundingClientRect().width ?? track.clientWidth / 4) + gap
    track.scrollBy({ left: dir * step, behavior: 'smooth' })
  }

  // ── Special Offers auto-play: one card every 2s, looping back to
  // the start at the end. Pauses while the user hovers/focuses the
  // carousel, while it is off-screen, or while the tab is hidden.
  // Manual arrow clicks restart the 2s timer.
  const offersWrapRef = useRef<HTMLDivElement>(null)
  const [offersPaused, setOffersPaused] = useState(false)
  const [offersInView, setOffersInView] = useState(true)
  const [offersTabVisible, setOffersTabVisible] = useState(true)
  const [offersTick, setOffersTick] = useState(0)
  const autoAdvanceOffers = () => {
    const track = offersTrackRef.current
    if (!track) return
    const atEnd = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4
    if (atEnd) track.scrollTo({ left: 0, behavior: 'smooth' })
    else scrollOffers(1)
  }
  useEffect(() => {
    const el = offersWrapRef.current
    if (!el) return
    const obs = new IntersectionObserver(
      ([entry]) => setOffersInView(entry.isIntersecting),
      { threshold: 0.2 },
    )
    obs.observe(el)
    const onVis = () => setOffersTabVisible(!document.hidden)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      obs.disconnect()
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])
  useEffect(() => {
    if (offersPaused || !offersInView || !offersTabVisible) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const id = window.setInterval(autoAdvanceOffers, 2000)
    return () => window.clearInterval(id)
  }, [offersPaused, offersInView, offersTabVisible, offersTick])
  const scrollOffersManual = (dir: 1 | -1) => {
    scrollOffers(dir)
    setOffersTick((t) => t + 1)
  }

  const subscribe = (e: React.FormEvent) => {
    e.preventDefault()
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setNewsError('Please enter a valid email address.')
      return
    }
    try {
      localStorage.setItem('abg-newsletter', email)
    } catch {
      /* ignore */
    }
    setNewsError('')
    setSubscribed(true)
    showToast('Thanks for subscribing — welcome to Al-Barakah!')
  }

  return (
    <main ref={pageRef}>
      <Seo
        title="Technology with Blessings"
        description="Al-Barakah Gadgets — Smart Gadgets | Better Life | With Barakah. Genuine mobiles, laptops, audio and smart devices, honestly priced and delivered across Bangladesh."
        ogImage="./assets/banner.png"
        jsonLd={{
          id: 'org',
          data: {
            '@context': 'https://schema.org',
            '@type': 'Organization',
            name: 'Al-Barakah Gadgets',
            slogan: 'Technology with Blessings',
            description: 'Smart Gadgets | Better Life | With Barakah. Premium electronics store in Bangladesh.',
          },
        }}
      />
      {/* ── Hero — official showcase banner, original, un-cropped ── */}
      <section className="bg-ivory">
        <div className="mx-auto max-w-7xl px-4 pb-10 pt-6 sm:px-6">
          <div className="anim-hero-zoom relative overflow-hidden rounded-3xl border border-gold/30 bg-[#FDF9EE] shadow-lux ring-1 ring-gold/20">
            <img
              src={heroBanner}
              alt="Al-Barakah Gadgets — Your Trusted Gadget Store. Smart Gadgets, Better Life, With Barakah."
              width={2048}
              height={768}
              fetchPriority="high"
              className="anim-ken-burns h-auto w-full object-contain"
            />
            <div aria-hidden="true" className="anim-shine pointer-events-none absolute inset-0" />
          </div>
          <div className="mt-6 flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="balance font-display text-3xl leading-tight text-emerald-deep sm:text-4xl">
                <span className="anim-word" style={{ animationDelay: '150ms' }}>Smart</span>{' '}
                <span className="anim-word" style={{ animationDelay: '220ms' }}>Gadgets.</span>{' '}
                <span className="anim-word" style={{ animationDelay: '290ms' }}>Better</span>{' '}
                <span className="anim-word" style={{ animationDelay: '360ms' }}>Life.</span>{' '}
                <span className="anim-underline text-gold-dark">
                  <span className="anim-word" style={{ animationDelay: '430ms' }}>With</span>{' '}
                  <span className="anim-word" style={{ animationDelay: '500ms' }}>Barakah.</span>
                </span>
              </h1>
              <p className="anim-fade-up mt-2 max-w-xl text-ink/70" style={{ animationDelay: '600ms' }}>
                Genuine mobiles, laptops, audio and smart devices — carefully
                chosen, honestly priced, delivered with care.
              </p>
            </div>
            <div className="anim-fade-up flex shrink-0 flex-wrap gap-3" style={{ animationDelay: '600ms' }}>
              <Link to="/shop">
                <Button size="lg">
                  Shop Now <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/offers">
                <Button variant="secondary" size="lg">Special Offers</Button>
              </Link>
            </div>
          </div>
          <div className="anim-fade-up mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-emerald-deep/80" style={{ animationDelay: '750ms' }}>
            <span className="flex items-center gap-2"><Check className="h-4 w-4 text-gold" /> Free delivery over {formatPrice(settings.freeDeliveryOver)}</span>
            <span className="flex items-center gap-2"><Check className="h-4 w-4 text-gold" /> 100% genuine products</span>
            <span className="flex items-center gap-2"><Check className="h-4 w-4 text-gold" /> Cash on Delivery available</span>
          </div>
        </div>
      </section>

      {/* ── Shop by Categories ── */}
      <section className="overflow-x-clip bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="reveal-heading">
            <SectionHeading
              eyebrow="Shop by Category"
              title="Everything You Need, In One Place"
              subtitle={`${categories.length} carefully curated categories — from mobiles to car gadgets.`}
            />
          </div>
          <div className="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
            {categories.map((c, i) => (
              <div key={c.id} className={`reveal-item ${i % 2 === 0 ? 'from-left' : 'from-right'}`} style={{ transitionDelay: `${i * 90}ms` }}>
                <CategoryCard category={c} />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Featured Products ── */}
      <section className="pattern-geometric bg-ivory py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="reveal reveal-up">
            <SectionHeading
              eyebrow="Featured Products"
              title="Handpicked For You"
              subtitle="Our most loved gadgets this season — genuine, tested and honestly priced."
            />
          </div>
          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((p, i) => (
              <div key={p.id} className="reveal reveal-scale" style={{ transitionDelay: `${i * 90}ms` }}>
                <ProductCard product={p} />
              </div>
            ))}
          </div>
          <div className="reveal reveal-up mt-10 text-center" style={{ transitionDelay: '350ms' }}>
            <Link to="/shop">
              <Button variant="secondary" size="lg">
                View All Products <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* ── Promotional Banner + live countdown (managed in Admin → Banners) ── */}
      <section className="bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="reveal reveal-scale pattern-geometric overflow-hidden rounded-3xl bg-emerald-deep shadow-lux ring-1 ring-gold/30">
            <div className="grid items-center lg:grid-cols-2">
              <div className="p-8 sm:p-12">
                <span className="text-xs font-bold uppercase tracking-[0.25em] text-gold-light">
                  <span className="mr-2" aria-hidden="true">✦</span>
                  {banner.eyebrow}
                </span>
                <h2 className="mt-3 font-display text-3xl leading-tight text-white sm:text-4xl">
                  {banner.title}
                  <span className="block text-gold-light">{banner.highlight}</span>
                </h2>
                <p className="mt-3 max-w-md leading-relaxed text-white/75">
                  {banner.subtitle}
                </p>
                {banner.showCountdown ? (
                  <div className="mt-6">
                    <CountdownTimer target={SALE_END} />
                  </div>
                ) : null}
                <div className="mt-7 flex flex-wrap gap-3">
                  <Link to={banner.ctaLink}>
                    <Button variant="gold" size="lg">
                      {banner.ctaText} <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                  <Link to="/new-arrivals">
                    <Button variant="secondary" size="lg">New Arrivals</Button>
                  </Link>
                </div>
              </div>
              <div className="h-64 lg:h-full">
                <img
                  src={banner.image ?? brand.promoFlatLay}
                  alt="Premium gadgets flat lay — headphones, smartwatch, phone, earbuds and power bank"
                  width={1600}
                  height={1067}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Best Selling Products ── */}
      <section className="bg-white pb-16 sm:pb-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="reveal reveal-up">
            <SectionHeading
              eyebrow="Best Selling Products"
              title="Most Loved By Our Customers"
              subtitle="The gadgets our customers keep coming back for."
            />
          </div>
          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {bestSellers.map((p, i) => (
              <div key={p.id} className="reveal reveal-up" style={{ transitionDelay: `${i * 90}ms` }}>
                <ProductCard product={p} />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── New Arrivals ── */}
      <section className="pattern-geometric bg-ivory py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="reveal reveal-up">
            <SectionHeading
              eyebrow="New Arrivals"
              title="Fresh In Store"
              subtitle="The latest gadgets, just landed — be the first to try them."
            />
          </div>
          <div className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {newArrivals.map((p, i) => (
              <div key={p.id} className={`reveal ${i % 2 === 0 ? 'reveal-left' : 'reveal-right'}`} style={{ transitionDelay: `${i * 90}ms` }}>
                <ProductCard product={p} />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Special Offers ── */}
      <section className="bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="reveal reveal-up">
            <SectionHeading
              eyebrow="Special Offers"
              title="Biggest Discounts Right Now"
              subtitle="20% off or more — while stocks last."
            />
          </div>
          <div
            ref={offersWrapRef}
            onMouseEnter={() => setOffersPaused(true)}
            onMouseLeave={() => setOffersPaused(false)}
            onFocus={() => setOffersPaused(true)}
            onBlur={() => setOffersPaused(false)}
            className="reveal reveal-up relative mt-10"
            style={{ transitionDelay: '100ms' }}
          >
            <div
              ref={offersTrackRef}
              onScroll={updateOffersArrows}
              className="no-scrollbar flex snap-x snap-mandatory gap-5 overflow-x-auto scroll-smooth py-2"
              role="region"
              aria-label="Special offers carousel"
              tabIndex={0}
            >
              {offers.map((p) => (
                <div key={p.id} className="w-[78%] shrink-0 snap-start sm:w-[calc(50%-10px)] lg:w-[calc(25%-15px)]">
                  <ProductCard product={p} />
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => scrollOffersManual(-1)}
              disabled={!offersCanPrev}
              aria-label="Previous offers"
              className="absolute -left-2 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white text-emerald-deep shadow-lux ring-1 ring-gold/30 transition hover:bg-gold hover:text-white disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white disabled:hover:text-emerald-deep sm:-left-4"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => scrollOffersManual(1)}
              disabled={!offersCanNext}
              aria-label="Next offers"
              className="absolute -right-2 top-1/2 z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white text-emerald-deep shadow-lux ring-1 ring-gold/30 transition hover:bg-gold hover:text-white disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-white disabled:hover:text-emerald-deep sm:-right-4"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
          <div className="reveal reveal-up mt-10 text-center" style={{ transitionDelay: '300ms' }}>
            <Link to="/offers">
              <Button size="lg">
                See All Offers <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* ── Why Choose Al-Barakah ── */}
      <section className="bg-ivory py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="reveal reveal-up">
            <SectionHeading
              eyebrow="Why Choose Al-Barakah"
              title="Shop With Confidence"
              subtitle="Four promises behind every order we deliver."
            />
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {trustItems.map(({ icon: Icon, title, text }, i) => (
              <div key={title} className="reveal reveal-scale" style={{ transitionDelay: `${i * 100}ms` }}>
                <div className="h-full rounded-2xl border border-gold/25 bg-white p-7 text-center shadow-card transition hover:-translate-y-1 hover:shadow-card-hover">
                <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-forest text-gold-light ring-1 ring-gold/40">
                  <Icon className="h-7 w-7" />
                </span>
                <h3 className="mt-4 font-display text-xl text-emerald-deep">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink/70">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Customer Testimonials ── */}
      <section className="bg-white py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="reveal reveal-up">
            <SectionHeading
              eyebrow="Customer Testimonials"
              title="What Our Customers Say"
              subtitle="Real feedback from shoppers across Bangladesh."
            />
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {testimonials.slice(0, 3).map((t, i) => (
              <div key={t.name} className={`reveal ${i === 0 ? 'reveal-left' : i === 2 ? 'reveal-right' : 'reveal-up'}`} style={{ transitionDelay: `${i * 120}ms` }}>
              <figure className="flex h-full flex-col rounded-2xl border border-gold/25 bg-ivory p-7 shadow-card transition duration-300 hover:-translate-y-1 hover:shadow-card-hover">
                <div className="flex items-center gap-1" aria-label={`Rated ${t.rating} out of 5`}>
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Star key={i} className={`h-4 w-4 ${i <= t.rating ? 'fill-gold text-gold' : 'fill-ink/10 text-ink/20'}`} />
                  ))}
                </div>
                <blockquote className="mt-4 flex-1 leading-relaxed text-ink/80">“{t.text}”</blockquote>
                <figcaption className="mt-5 flex items-center gap-3 border-t border-gold/20 pt-4">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-forest font-display text-lg text-gold-light">
                    {t.name.charAt(0)}
                  </span>
                  <span>
                    <span className="block font-bold text-emerald-deep">{t.name}</span>
                    <span className="block text-sm text-ink/55">
                      {t.location} • Verified Buyer
                    </span>
                  </span>
                </figcaption>
                <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-gold-dark">
                  Bought: {t.product}
                </p>
              </figure>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Newsletter ── */}
      <section className="bg-white pb-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="reveal reveal-scale pattern-geometric overflow-hidden rounded-3xl bg-emerald-deep px-6 py-12 text-center shadow-lux ring-1 ring-gold/30 sm:px-12">
            <h2 className="font-display text-3xl text-white sm:text-4xl">Get Exclusive Offers First</h2>
            <p className="mx-auto mt-3 max-w-xl text-white/75">
              Join our newsletter for new arrivals, special discounts and
              gadget tips — no spam, unsubscribe anytime.
            </p>
            {subscribed ? (
              <p className="mx-auto mt-7 flex max-w-md items-center justify-center gap-2 rounded-full bg-white/10 px-5 py-3.5 font-semibold text-gold-light ring-1 ring-gold/50">
                <Check className="h-5 w-5" /> You are subscribed — welcome to Al-Barakah!
              </p>
            ) : (
              <form onSubmit={subscribe} className="reveal reveal-up mx-auto mt-7 flex max-w-md flex-col gap-3 sm:flex-row" style={{ transitionDelay: '200ms' }}>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Your email address"
                  aria-label="Email address"
                  className="w-full flex-1 rounded-full bg-white px-5 py-3.5 text-sm text-ink outline-none placeholder:text-ink/40 focus:ring-2 focus:ring-gold"
                />
                <Button type="submit" variant="gold" size="lg" className="shrink-0">
                  Subscribe
                </Button>
              </form>
            )}
            {newsError ? <p className="mt-3 text-sm font-semibold text-gold-light">{newsError}</p> : null}
          </div>
        </div>
      </section>
    </main>
  )
}
