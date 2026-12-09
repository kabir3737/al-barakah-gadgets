import { useEffect, useMemo, useRef, useState } from 'react'
import { Seo } from '../lib/seo'
import { SearchX, SlidersHorizontal, X } from 'lucide-react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import FilterSidebar, { defaultFilters, type FilterState } from '../components/shop/FilterSidebar'
import ProductCard from '../components/ui/ProductCard'
import SectionHeading from '../components/ui/SectionHeading'
import { discountPercent, type Product } from '../data/products'
import { catalogPriceRange, getCatalogCategories, getCatalogProducts } from '../lib/catalog'

export type Collection = 'new' | 'best' | 'offers'

const collectionMeta: Record<Collection, { title: string; subtitle: string; eyebrow: string; route: string }> = {
  new: { eyebrow: 'New Arrivals', title: 'Fresh In Store', subtitle: 'The latest gadgets, just landed.', route: '/new-arrivals' },
  best: { eyebrow: 'Best Sellers', title: 'Most Loved By Our Customers', subtitle: 'The gadgets our customers keep coming back for.', route: '/best-sellers' },
  offers: { eyebrow: 'Special Offers', title: 'Biggest Discounts Right Now', subtitle: '20% off or more — while stocks last.', route: '/offers' },
}

type SortKey = 'featured' | 'price-asc' | 'price-desc' | 'newest' | 'popular' | 'rating'

/**
 * Shop — complete browsing system (Step 3).
 * Sidebar filters: live search, category (10), price range, brand,
 * availability, rating. Toolbar: result count + sorting (price,
 * newest, popularity, rating). Grid: 2 cols mobile, 3 tablet,
 * 4 desktop (xl). Routes: /shop, /shop/category/:categoryId,
 * /new-arrivals, /best-sellers, /offers, plus ?search= from header.
 */
export default function Shop({ collection }: { collection?: Collection }) {
  const { categoryId } = useParams<{ categoryId: string }>()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  // Live catalogue — includes products and categories added in the admin dashboard.
  const products = getCatalogProducts()
  const categories = getCatalogCategories()
  const { min: minPrice, max: maxPrice } = catalogPriceRange()
  const [filters, setFilters] = useState<FilterState>(() => ({
    ...defaultFilters(),
    query: (searchParams.get('search') ?? '').trim(),
    category: categoryId ?? 'All',
  }))
  const [sort, setSort] = useState<SortKey>('featured')
  const [drawerOpen, setDrawerOpen] = useState(false)

  // Sync search + category when the URL changes (header search, nav links).
  useEffect(() => {
    setFilters((f) => ({ ...f, query: (searchParams.get('search') ?? '').trim() }))
  }, [searchParams])
  useEffect(() => {
    if (!collection) setFilters((f) => ({ ...f, category: categoryId ?? 'All' }))
  }, [categoryId, collection])

  const patch = (p: Partial<FilterState>) => setFilters((f) => ({ ...f, ...p }))

  const pickCategory = (id: string) => {
    if (collection) {
      patch({ category: id })
      return
    }
    navigate(id === 'All' ? '/shop' : `/shop/category/${id}`)
  }

  const clearAll = () => {
    setFilters({ ...defaultFilters(), query: '' })
    setSort('featured')
    navigate(collection ? collectionMeta[collection].route : '/shop')
  }

  const activeCount =
    (filters.category !== 'All' ? 1 : 0) +
    (filters.query ? 1 : 0) +
    (filters.selectedBrands.length ? 1 : 0) +
    (filters.min !== minPrice || filters.max !== maxPrice ? 1 : 0) +
    (filters.availability !== 'all' ? 1 : 0) +
    (filters.minRating > 0 ? 1 : 0)

  const filtered = useMemo(() => {
    let list: Product[] = products
    if (collection === 'new') list = list.filter((p) => p.isNew)
    if (collection === 'best') list = list.filter((p) => p.isBestSeller)
    if (collection === 'offers') list = list.filter((p) => (discountPercent(p) ?? 0) >= 20)
    if (filters.category !== 'All') list = list.filter((p) => p.categoryId === filters.category)
    if (filters.query) {
      const q = filters.query.toLowerCase()
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q),
      )
    }
    list = list.filter((p) => p.price >= filters.min && p.price <= filters.max)
    if (filters.selectedBrands.length > 0) {
      list = list.filter((p) => filters.selectedBrands.includes(p.brand))
    }
    if (filters.availability === 'in') list = list.filter((p) => p.stock > 0)
    if (filters.availability === 'out') list = list.filter((p) => p.stock <= 0)
    if (filters.minRating > 0) list = list.filter((p) => p.rating >= filters.minRating)
    return list
  }, [collection, filters])

  const shown = useMemo(() => {
    const list = [...filtered]
    if (sort === 'price-asc') list.sort((a, b) => a.price - b.price)
    if (sort === 'price-desc') list.sort((a, b) => b.price - a.price)
    if (sort === 'newest') list.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    if (sort === 'popular') list.sort((a, b) => b.sold - a.sold)
    if (sort === 'rating') list.sort((a, b) => b.rating - a.rating || b.reviews - a.reviews)
    return list
  }, [filtered, sort])

  const meta = collection
    ? collectionMeta[collection]
    : { eyebrow: 'Shop', title: 'Shop All Gadgets', subtitle: 'Discover smart technology for everyday life.' }
  const categoryName =
    filters.category === 'All'
      ? null
      : categories.find((c) => c.id === filters.category)?.name

  const seoTitle = categoryName ?? (filters.query ? `Search results for “${filters.query}”` : meta.title)
  const seoDescription = categoryName
    ? `Shop ${categoryName} at Al-Barakah Gadgets — genuine products, honest prices, fast delivery across Bangladesh.`
    : 'Shop all gadgets at Al-Barakah Gadgets — mobiles, laptops, audio, chargers, smart devices and home appliances.'

  // ── Shop scroll-reveal (2026-12-09): header fades up, the filter
  // sidebar slides in from the left, and product cards rise in one
  // by one (stagger capped so long lists stay snappy). Re-runs when
  // the shown list changes (filter/sort/search/category) so cards
  // entering the list animate too. No IntersectionObserver = show
  // everything at once.
  const pageRef = useRef<HTMLElement>(null)
  useEffect(() => {
    const root = pageRef.current
    if (!root) return
    const items = Array.from(root.querySelectorAll('.reveal'))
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
  }, [shown])

  return (
    <main ref={pageRef} className="bg-white py-14">
      <Seo title={seoTitle} description={seoDescription} ogImage="./assets/banner.png" />
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="reveal reveal-up">
          <SectionHeading eyebrow={meta.eyebrow} title={meta.title} subtitle={meta.subtitle} />
        </div>

        {/* Active context chips */}
        <div className="reveal reveal-up mt-6 flex flex-wrap items-center justify-center gap-2" style={{ transitionDelay: '100ms' }}>
          {categoryName ? (
            <button
              type="button"
              onClick={() => pickCategory('All')}
              className="flex items-center gap-1.5 rounded-full bg-emerald-forest px-4 py-2 text-sm font-bold text-white transition hover:bg-emerald-deep"
            >
              {categoryName} <X className="h-4 w-4" />
            </button>
          ) : null}
          {filters.query ? (
            <button
              type="button"
              onClick={() => patch({ query: '' })}
              className="flex items-center gap-1.5 rounded-full bg-ivory px-4 py-2 text-sm font-semibold text-emerald-deep ring-1 ring-gold/40 transition hover:bg-gold/10"
            >
              Search: “{filters.query}” <X className="h-4 w-4 text-gold" />
            </button>
          ) : null}
          {activeCount > 1 ? (
            <button
              type="button"
              onClick={clearAll}
              className="rounded-full border border-gold/40 px-4 py-2 text-sm font-bold text-gold-dark transition hover:bg-gold/10"
            >
              Clear all filters
            </button>
          ) : null}
        </div>

        <div className="mt-10 flex items-start gap-8">
          {/* Desktop sidebar */}
          <aside className="reveal reveal-left sticky top-40 hidden w-64 shrink-0 rounded-3xl border border-gold/20 bg-ivory/60 p-6 lg:block">
            <FilterSidebar
              filters={filters}
              onChange={patch}
              onPickCategory={pickCategory}
              onClearAll={clearAll}
              activeCount={activeCount}
            />
          </aside>

          <div className="min-w-0 flex-1">
            {/* Toolbar */}
            <div className="reveal reveal-up flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between" style={{ transitionDelay: '150ms' }}>
              <p className="text-sm font-semibold text-ink/60">
                Showing <span className="text-emerald-deep">{shown.length}</span> of {products.length} products
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  className="flex items-center gap-2 rounded-full border border-emerald-deep/15 px-4 py-2.5 text-sm font-bold text-emerald-deep transition hover:border-gold lg:hidden"
                >
                  <SlidersHorizontal className="h-4 w-4 text-gold" />
                  Filters
                  {activeCount > 0 ? (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gold text-[11px] font-extrabold text-white">
                      {activeCount}
                    </span>
                  ) : null}
                </button>
                <label className="flex items-center gap-2 text-sm font-semibold text-ink/70">
                  Sort by
                  <select
                    value={sort}
                    onChange={(e) => setSort(e.target.value as SortKey)}
                    className="rounded-full border border-emerald-deep/15 bg-white px-4 py-2.5 text-sm font-semibold text-emerald-deep outline-none focus:border-gold"
                    aria-label="Sort products"
                  >
                    <option value="featured">Featured</option>
                    <option value="price-asc">Price: Low to High</option>
                    <option value="price-desc">Price: High to Low</option>
                    <option value="newest">Newest</option>
                    <option value="popular">Most Popular</option>
                    <option value="rating">Top Rated</option>
                  </select>
                </label>
              </div>
            </div>

            {shown.length === 0 ? (
              <div className="reveal reveal-up mt-8 flex flex-col items-center gap-4 rounded-3xl border border-gold/25 bg-ivory px-6 py-14 text-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-gold ring-1 ring-gold/30">
                  <SearchX className="h-7 w-7" />
                </span>
                <div>
                  <p className="font-display text-2xl text-emerald-deep">No products found</p>
                  <p className="mt-1 text-sm text-ink/60">Try a different search term or loosen a filter.</p>
                </div>
                <button
                  type="button"
                  onClick={clearAll}
                  className="rounded-full bg-emerald-forest px-6 py-3 text-sm font-bold text-white transition hover:bg-emerald-deep"
                >
                  Clear All Filters
                </button>
              </div>
            ) : (
              <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
                {shown.map((p, i) => (
                  <div key={p.id} className="reveal reveal-up" style={{ transitionDelay: `${Math.min(i, 11) * 60}ms` }}>
                    <ProductCard product={p} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile filter drawer */}
      {drawerOpen ? (
        <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-label="Filters" aria-modal="true">
          <button type="button" aria-label="Close filters" onClick={() => setDrawerOpen(false)} className="absolute inset-0 bg-emerald-deep/60 backdrop-blur-[2px]" />
          <aside className="animate-drawer-left absolute left-0 top-0 h-full w-[85%] max-w-sm overflow-y-auto bg-white p-6 shadow-2xl">
            <div className="mb-5 flex items-center justify-between">
              <span className="font-display text-xl text-emerald-deep">Filters</span>
              <button type="button" onClick={() => setDrawerOpen(false)} aria-label="Close filters" className="rounded-full p-2 text-ink/60 hover:bg-ivory">
                <X className="h-5 w-5" />
              </button>
            </div>
            <FilterSidebar
              filters={filters}
              onChange={patch}
              onPickCategory={(id) => { pickCategory(id); }}
              onClearAll={clearAll}
              activeCount={activeCount}
            />
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="mt-6 w-full rounded-full bg-emerald-forest py-3 text-sm font-bold text-white transition hover:bg-emerald-deep"
            >
              Show {shown.length} {shown.length === 1 ? 'Result' : 'Results'}
            </button>
          </aside>
        </div>
      ) : null}
    </main>
  )
}
