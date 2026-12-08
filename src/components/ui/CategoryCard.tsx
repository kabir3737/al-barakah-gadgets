import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { Category } from '../../data/products'
import { countByCategoryIn, getCatalogProducts } from '../../lib/catalog'
import { resolveIcon } from '../../lib/icons'

/** Premium category card — photo when one exists, emerald/gold tile otherwise. */
export default function CategoryCard({ category }: { category: Category }) {
  const Icon = resolveIcon(category.icon)
  const count = countByCategoryIn(getCatalogProducts(), category.id)

  return (
    <Link
      to={`/shop/category/${category.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-gold/25 bg-white shadow-card transition-all duration-300 hover:-translate-y-1 hover:border-gold/60 hover:shadow-card-hover"
    >
      <div className="relative h-28 overflow-hidden bg-ivory">
        {category.image ? (
          <img
            src={category.image}
            alt={category.name}
            width={1200}
            height={1200}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="pattern-geometric flex h-full w-full items-center justify-center bg-emerald-deep">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/10 text-gold-light ring-1 ring-gold/50 transition group-hover:bg-gold group-hover:text-white">
              <Icon className="h-7 w-7" />
            </span>
          </div>
        )}
        <span className="absolute bottom-3 left-3 flex h-9 w-9 items-center justify-center rounded-full bg-white text-emerald-forest shadow-md ring-1 ring-gold/40">
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-1 p-4">
        <h3 className="font-display text-base text-emerald-deep">{category.name}</h3>
        <p className="text-sm text-ink/60">{category.tagline}</p>
        <span className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-gold-dark">
          {count} {count === 1 ? 'product' : 'products'}
          <span className="mx-1 text-ink/20">•</span>
          Shop now
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
        </span>
      </div>
    </Link>
  )
}
