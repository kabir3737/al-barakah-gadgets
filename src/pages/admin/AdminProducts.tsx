import { useState } from 'react'
import { Pencil, Plus, Search, Star, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { discountPercent, formatPrice } from '../../data/products'
import { useCatalogCategories, useCatalogProducts } from '../../lib/catalog'
import { deleteAdminProduct } from '../../lib/admin/data'
import { useStore } from '../../store/StoreContext'
import { resolveIcon } from '../../lib/icons'
import { usePageMeta } from '../../lib/seo'

/** Admin product list — /admin/products (Step 8: live Supabase catalogue when connected) */
export default function AdminProducts() {
  usePageMeta('Products — Admin', 'Manage the Al-Barakah Gadgets product catalogue — add, edit and remove products.')
  const { user, showToast } = useStore()
  const [refreshKey, setRefreshKey] = useState(0)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All')
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  // Live catalogue: follows the remote Supabase catalogue when it loads,
  // otherwise the local sample catalogue + admin overlay.
  const products = useCatalogProducts()
  const categories = useCatalogCategories()
  void refreshKey
  const filtered = products.filter((p) => {
    if (category !== 'All' && p.categoryId !== category) return false
    if (query) {
      const q = query.toLowerCase()
      return p.name.toLowerCase().includes(q) || p.brand.toLowerCase().includes(q)
    }
    return true
  })

  const remove = async (id: string, name: string) => {
    try {
      await deleteAdminProduct(user, id)
      setConfirmDelete(null)
      setRefreshKey((k) => k + 1)
      showToast(`Deleted ${name}`)
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not delete the product.')
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-gold-dark">Product Management</p>
          <h1 className="mt-1 font-display text-3xl text-emerald-deep">Products</h1>
          <p className="mt-1 text-sm text-ink/60">{products.length} products in the catalogue.</p>
        </div>
        <Link to="/admin/products/new" className="flex items-center gap-2 rounded-full bg-emerald-forest px-5 py-3 text-sm font-bold text-white transition hover:bg-emerald-deep">
          <Plus className="h-4 w-4" /> Add Product
        </Link>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="flex flex-1 items-center overflow-hidden rounded-full border border-emerald-deep/15 bg-white focus-within:border-gold focus-within:ring-2 focus-within:ring-gold/30">
          <Search className="ml-4 h-4 w-4 shrink-0 text-emerald-forest" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or brand…"
            aria-label="Search products"
            className="w-full bg-transparent px-3 py-2.5 text-sm outline-none placeholder:text-ink/40"
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-full border border-emerald-deep/15 bg-white px-4 py-2.5 text-sm font-semibold text-emerald-deep outline-none focus:border-gold"
          aria-label="Filter by category"
        >
          <option value="All">All Categories</option>
          {categories.map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}
        </select>
      </div>

      <div className="overflow-x-auto rounded-3xl border border-gold/25 bg-white shadow-card">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead>
            <tr className="border-b border-gold/25 bg-ivory/60 text-xs uppercase tracking-wider text-ink/50">
              <th className="px-5 py-3.5 font-bold">Product</th>
              <th className="px-3 py-3.5 font-bold">Price</th>
              <th className="px-3 py-3.5 font-bold">Stock</th>
              <th className="px-3 py-3.5 font-bold">Sold</th>
              <th className="px-3 py-3.5 font-bold">Featured</th>
              <th className="px-5 py-3.5 text-right font-bold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((p) => {
              const Icon = resolveIcon(p.icon)
              const pct = discountPercent(p)
              return (
                <tr key={p.id} className="border-b border-gold/10 last:border-0">
                  <td className="px-5 py-3">
                    <span className="flex items-center gap-3">
                      <span className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-ivory ring-1 ring-gold/20">
                        {p.image ? (
                          <img src={p.image} alt={p.name} width={1200} height={1200} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                        ) : (
                          <span className="flex h-full w-full items-center justify-center bg-emerald-deep text-gold-light">
                            <Icon className="h-5 w-5" />
                          </span>
                        )}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-bold text-emerald-deep">{p.name}</span>
                        <span className="block text-xs text-ink/55">{p.brand} • {p.category}</span>
                      </span>
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <span className="font-extrabold text-emerald-deep">{formatPrice(p.price)}</span>
                    {p.oldPrice ? (
                      <span className="block text-xs text-ink/50">
                        <s>{formatPrice(p.oldPrice)}</s> <span className="font-bold text-emerald-forest">−{pct}%</span>
                      </span>
                    ) : null}
                  </td>
                  <td className="px-3 py-3">
                    <span className={`rounded-full px-3 py-1 text-xs font-extrabold ring-1 ${p.stock === 0 ? 'bg-red-50 text-red-600 ring-red-200' : p.stock <= 5 ? 'bg-gold/15 text-gold-dark ring-gold/40' : 'bg-emerald-forest/10 text-emerald-forest ring-emerald-forest/25'}`}>
                      {p.stock === 0 ? 'Out of stock' : `${p.stock} in stock`}
                    </span>
                  </td>
                  <td className="px-3 py-3 font-bold text-ink/70">{p.sold}</td>
                  <td className="px-3 py-3">
                    {p.featured ? <Star className="h-4 w-4 fill-gold text-gold" /> : <span className="text-ink/30">—</span>}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <span className="inline-flex gap-1">
                      <Link to={`/admin/products/${p.id}/edit`} aria-label={`Edit ${p.name}`} className="rounded-full p-2 text-emerald-forest transition hover:bg-ivory">
                        <Pencil className="h-4 w-4" />
                      </Link>
                      {confirmDelete === p.id ? (
                        <span className="inline-flex gap-1">
                          <button type="button" onClick={() => remove(p.id, p.name)} className="rounded-full bg-red-600 px-3 py-1.5 text-xs font-bold text-white">Confirm</button>
                          <button type="button" onClick={() => setConfirmDelete(null)} className="rounded-full bg-ivory px-3 py-1.5 text-xs font-bold text-emerald-deep ring-1 ring-gold/30">Keep</button>
                        </span>
                      ) : (
                        <button type="button" onClick={() => setConfirmDelete(p.id)} aria-label={`Delete ${p.name}`} className="rounded-full p-2 text-red-600 transition hover:bg-red-50">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {filtered.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-ink/55">No products match your search.</p>
        ) : null}
      </div>
    </div>
  )
}
