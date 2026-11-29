import { Search, Star, X } from 'lucide-react'
import { formatPrice } from '../../data/products'
import {
  catalogPriceRange,
  countByCategoryIn,
  getCatalogBrands,
  getCatalogCategories,
  getCatalogProducts,
} from '../../lib/catalog'

export type Availability = 'all' | 'in' | 'out'

export interface FilterState {
  query: string
  category: string
  min: number
  max: number
  selectedBrands: string[]
  availability: Availability
  minRating: number
}

export const defaultFilters = (): FilterState => {
  const { min, max } = catalogPriceRange()
  return {
    query: '',
    category: 'All',
    min,
    max,
    selectedBrands: [],
    availability: 'all',
    minRating: 0,
  }
}

const ratingOptions = [
  { value: 0, label: 'Any rating' },
  { value: 4.5, label: '4.5 & up' },
  { value: 4, label: '4.0 & up' },
  { value: 3.5, label: '3.5 & up' },
]

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-b border-gold/15 pb-6 last:border-0">
      <h3 className="text-xs font-extrabold uppercase tracking-[0.2em] text-gold-dark">{title}</h3>
      <div className="mt-4 space-y-2.5">{children}</div>
    </section>
  )
}

interface FilterSidebarProps {
  filters: FilterState
  onChange: (patch: Partial<FilterState>) => void
  onPickCategory: (id: string) => void
  onClearAll: () => void
  activeCount: number
}

/** Reusable filter panel — used in the desktop sidebar and the mobile drawer. */
export default function FilterSidebar({ filters, onChange, onPickCategory, onClearAll, activeCount }: FilterSidebarProps) {
  const { min: minPrice, max: maxPrice } = catalogPriceRange()
  const categories = getCatalogCategories()
  const catalog = getCatalogProducts()
  const brands = getCatalogBrands()
  const priceChips: Array<{ label: string; min: number; max: number }> = [
    { label: 'Under ৳3,000', min: minPrice, max: 3000 },
    { label: '৳3,000 – ৳10,000', min: 3000, max: 10000 },
    { label: '৳10,000 – ৳25,000', min: 10000, max: 25000 },
    { label: '৳25,000+', min: 25000, max: maxPrice },
  ]
  const toggleBrand = (brand: string) => {
    onChange({
      selectedBrands: filters.selectedBrands.includes(brand)
        ? filters.selectedBrands.filter((b) => b !== brand)
        : [...filters.selectedBrands, brand],
    })
  }

  const priceActive = filters.min !== minPrice || filters.max !== maxPrice

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-xl text-emerald-deep">Filters</h2>
        {activeCount > 0 ? (
          <button
            type="button"
            onClick={onClearAll}
            className="flex items-center gap-1 rounded-full bg-gold/10 px-3 py-1.5 text-xs font-bold text-gold-dark ring-1 ring-gold/40 transition hover:bg-gold/20"
          >
            <X className="h-3.5 w-3.5" /> Clear all ({activeCount})
          </button>
        ) : null}
      </div>

      {/* Search */}
      <Section title="Search">
        <div className="flex items-center overflow-hidden rounded-full border border-emerald-deep/15 bg-white focus-within:border-gold focus-within:ring-2 focus-within:ring-gold/30">
          <Search className="ml-3.5 h-4 w-4 shrink-0 text-emerald-forest" />
          <input
            value={filters.query}
            onChange={(e) => onChange({ query: e.target.value })}
            placeholder="Search products…"
            aria-label="Search products"
            className="w-full bg-transparent px-2.5 py-2.5 text-sm outline-none placeholder:text-ink/40"
          />
          {filters.query ? (
            <button type="button" onClick={() => onChange({ query: '' })} aria-label="Clear search" className="mr-2 rounded-full p-1 text-ink/40 hover:text-emerald-deep">
              <X className="h-4 w-4" />
            </button>
          ) : null}
        </div>
      </Section>

      {/* Category */}
      <Section title="Category">
        {[{ id: 'All', name: 'All Categories', count: catalog.length }, ...categories.map((c) => ({ id: c.id, name: c.name, count: countByCategoryIn(catalog, c.id) }))].map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => onPickCategory(c.id)}
            aria-pressed={filters.category === c.id}
            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-semibold transition ${
              filters.category === c.id
                ? 'bg-emerald-forest text-white'
                : 'text-emerald-deep hover:bg-ivory'
            }`}
          >
            <span>{c.name}</span>
            <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${filters.category === c.id ? 'bg-white/20 text-white' : 'bg-ivory text-ink/50 ring-1 ring-gold/20'}`}>
              {c.count}
            </span>
          </button>
        ))}
      </Section>

      {/* Price */}
      <Section title="Price Range (BDT)">
        <div className="flex items-center gap-2">
          <label className="flex-1">
            <span className="sr-only">Minimum price</span>
            <input
              type="number"
              min={minPrice}
              max={filters.max}
              value={filters.min}
              onChange={(e) => onChange({ min: Math.max(minPrice, Math.min(filters.max, Number(e.target.value) || minPrice)) })}
              aria-label="Minimum price"
              className="w-full rounded-xl border border-emerald-deep/15 px-3 py-2 text-sm outline-none focus:border-gold"
            />
          </label>
          <span className="text-ink/40">–</span>
          <label className="flex-1">
            <span className="sr-only">Maximum price</span>
            <input
              type="number"
              min={filters.min}
              max={maxPrice}
              value={filters.max}
              onChange={(e) => onChange({ max: Math.min(maxPrice, Math.max(filters.min, Number(e.target.value) || maxPrice)) })}
              aria-label="Maximum price"
              className="w-full rounded-xl border border-emerald-deep/15 px-3 py-2 text-sm outline-none focus:border-gold"
            />
          </label>
        </div>
        <input
          type="range"
          min={minPrice}
          max={maxPrice}
          step={500}
          value={filters.max}
          onChange={(e) => onChange({ max: Number(e.target.value) })}
          aria-label="Maximum price slider"
          className="w-full accent-[#C99A2E]"
        />
        <p className="text-sm font-semibold text-emerald-deep">
          {formatPrice(filters.min)} – {formatPrice(filters.max)}
          {priceActive ? (
            <button type="button" onClick={() => onChange({ min: minPrice, max: maxPrice })} className="ml-2 text-xs font-bold text-gold-dark underline-offset-2 hover:underline">
              Reset
            </button>
          ) : null}
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          {priceChips.map((chip) => {
            const active = filters.min === chip.min && filters.max === chip.max
            return (
              <button
                key={chip.label}
                type="button"
                onClick={() => onChange({ min: chip.min, max: chip.max })}
                aria-pressed={active}
                className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                  active ? 'bg-gold text-white' : 'bg-ivory text-emerald-deep ring-1 ring-gold/30 hover:bg-gold/10'
                }`}
              >
                {chip.label}
              </button>
            )
          })}
        </div>
      </Section>

      {/* Brand */}
      <Section title="Brand">
        {brands.map((brand) => {
          const checked = filters.selectedBrands.includes(brand)
          return (
            <label key={brand} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-1 py-1 text-sm font-semibold text-emerald-deep hover:bg-ivory">
              <input
                type="checkbox"
                checked={checked}
                onChange={() => toggleBrand(brand)}
                className="h-4 w-4 accent-[#075B3B]"
              />
              <span className="flex-1">{brand}</span>
              <span className="rounded-full bg-ivory px-2 py-0.5 text-xs font-bold text-ink/50 ring-1 ring-gold/20">
                {catalog.filter((p) => p.brand === brand).length}
              </span>
            </label>
          )
        })}
      </Section>

      {/* Availability */}
      <Section title="Availability">
        {([
          { value: 'all', label: 'All products' },
          { value: 'in', label: 'In stock only' },
          { value: 'out', label: 'Out of stock' },
        ] as const).map((opt) => (
          <label key={opt.value} className="flex cursor-pointer items-center gap-2.5 rounded-lg px-1 py-1 text-sm font-semibold text-emerald-deep hover:bg-ivory">
            <input
              type="radio"
              name="availability"
              checked={filters.availability === opt.value}
              onChange={() => onChange({ availability: opt.value })}
              className="h-4 w-4 accent-[#075B3B]"
            />
            {opt.label}
          </label>
        ))}
      </Section>

      {/* Rating */}
      <Section title="Customer Rating">
        {ratingOptions.map((opt) => {
          const active = filters.minRating === opt.value
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange({ minRating: opt.value })}
              aria-pressed={active}
              className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition ${
                active ? 'bg-emerald-forest text-white' : 'text-emerald-deep hover:bg-ivory'
              }`}
            >
              <span className="flex items-center gap-0.5">
                {opt.value === 0 ? (
                  <Star className="h-3.5 w-3.5 fill-gold text-gold" />
                ) : (
                  [1, 2, 3, 4, 5].map((i) => (
                    <Star
                      key={i}
                      className={`h-3.5 w-3.5 ${i <= Math.floor(opt.value) ? 'fill-gold text-gold' : 'fill-ink/10 text-ink/20'}`}
                    />
                  ))
                )}
              </span>
              {opt.label}
            </button>
          )
        })}
      </Section>
    </div>
  )
}
