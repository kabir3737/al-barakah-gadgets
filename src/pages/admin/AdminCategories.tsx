import { useState } from 'react'
import { Loader2, Pencil, Plus, Trash2, X } from 'lucide-react'
import type { Category } from '../../data/products'
import { countByCategoryIn, useCatalogCategories, useCatalogProducts } from '../../lib/catalog'
import { deleteAdminCategory, newCategoryId, saveAdminCategory } from '../../lib/admin/data'
import { resolveIcon } from '../../lib/icons'
import { useStore } from '../../store/StoreContext'
import Button from '../../components/ui/Button'
import { usePageMeta } from '../../lib/seo'

const inputCls = 'w-full rounded-xl border border-emerald-deep/15 bg-white px-4 py-3 text-sm outline-none transition placeholder:text-ink/35 focus:border-gold focus:ring-2 focus:ring-gold/25'
const iconOptions = ['smartphone', 'laptop', 'headphones', 'plug', 'watch', 'home', 'gamepad', 'camera', 'car', 'package', 'keyboard', 'mouse', 'battery', 'speaker', 'tablet']

/** Admin category management — /admin/categories (Step 8: live Supabase categories when connected) */
export default function AdminCategories() {
  usePageMeta('Categories — Admin', 'Manage product categories at Al-Barakah Gadgets.')
  const { user, showToast } = useStore()
  const [refreshKey, setRefreshKey] = useState(0)
  const categories = useCatalogCategories()
  const products = useCatalogProducts()
  void refreshKey
  const [editing, setEditing] = useState<Category | null>(null)
  const [name, setName] = useState('')
  const [tagline, setTagline] = useState('')
  const [icon, setIcon] = useState('package')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  const startAdd = () => {
    setEditing({ id: '', name: '', tagline: '', icon: 'package' })
    setName('')
    setTagline('')
    setIcon('package')
    setError(null)
  }
  const startEdit = (c: Category) => {
    setEditing(c)
    setName(c.name)
    setTagline(c.tagline)
    setIcon(c.icon)
    setError(null)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editing || busy) return
    if (name.trim().length < 2) { setError('Please enter a category name.'); return }
    setBusy(true)
    try {
      await saveAdminCategory(user, {
        ...editing,
        id: editing.id || newCategoryId(),
        name: name.trim(),
        tagline: tagline.trim() || 'Shop this category',
        icon,
      })
      setEditing(null)
      setRefreshKey((k) => k + 1)
      showToast('Category saved')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the category.')
    } finally {
      setBusy(false)
    }
  }

  const remove = async (c: Category) => {
    const count = countByCategoryIn(products, c.id)
    if (count > 0) {
      showToast(`Cannot delete — ${count} product${count === 1 ? '' : 's'} still use this category. Move them first.`)
      setConfirmDelete(null)
      return
    }
    try {
      await deleteAdminCategory(user, c.id)
      setConfirmDelete(null)
      setRefreshKey((k) => k + 1)
      showToast(`Deleted ${c.name}`)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not delete the category.')
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-gold-dark">Category Management</p>
          <h1 className="mt-1 font-display text-3xl text-emerald-deep">Categories</h1>
          <p className="mt-1 text-sm text-ink/60">{categories.length} categories on the store.</p>
        </div>
        <Button size="sm" onClick={startAdd}>
          <Plus className="h-4 w-4" /> Add Category
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {categories.map((c) => {
          const Icon = resolveIcon(c.icon)
          const count = countByCategoryIn(products, c.id)
          return (
            <article key={c.id} className="flex items-center gap-4 rounded-3xl border border-gold/25 bg-white p-5 shadow-card">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-ivory text-emerald-forest ring-1 ring-gold/30">
                <Icon className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold text-emerald-deep">{c.name}</span>
                <span className="block truncate text-xs text-ink/55">{c.tagline} • {count} {count === 1 ? 'product' : 'products'}</span>
              </span>
              <span className="flex shrink-0 gap-1">
                <button type="button" onClick={() => startEdit(c)} aria-label={`Edit ${c.name}`} className="rounded-full p-2 text-emerald-forest transition hover:bg-ivory">
                  <Pencil className="h-4 w-4" />
                </button>
                {confirmDelete === c.id ? (
                  <span className="inline-flex gap-1">
                    <button type="button" onClick={() => remove(c)} className="rounded-full bg-red-600 px-3 py-1.5 text-xs font-bold text-white">Confirm</button>
                    <button type="button" onClick={() => setConfirmDelete(null)} className="rounded-full bg-ivory px-3 py-1.5 text-xs font-bold text-emerald-deep ring-1 ring-gold/30">Keep</button>
                  </span>
                ) : (
                  <button type="button" onClick={() => setConfirmDelete(c.id)} aria-label={`Delete ${c.name}`} className="rounded-full p-2 text-red-600 transition hover:bg-red-50">
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </span>
            </article>
          )
        })}
      </div>

      {editing ? (
        <form onSubmit={submit} noValidate className="rounded-3xl border border-gold/40 bg-white p-6 shadow-card sm:p-8">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl text-emerald-deep">{editing.id ? 'Edit Category' : 'Add Category'}</h2>
            <button type="button" onClick={() => setEditing(null)} aria-label="Close category form" className="rounded-full p-2 text-ink/50 hover:bg-ivory">
              <X className="h-5 w-5" />
            </button>
          </div>
          {error ? (
            <p className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700" role="alert">{error}</p>
          ) : null}
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="cat-name" className="mb-1.5 block text-sm font-bold text-emerald-deep">Name *</label>
              <input id="cat-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Smart Watches" className={inputCls} />
            </div>
            <div>
              <label htmlFor="cat-tagline" className="mb-1.5 block text-sm font-bold text-emerald-deep">Tagline</label>
              <input id="cat-tagline" value={tagline} onChange={(e) => setTagline(e.target.value)} placeholder="e.g. Wearables & more" className={inputCls} />
            </div>
            <div>
              <label htmlFor="cat-icon" className="mb-1.5 block text-sm font-bold text-emerald-deep">Icon</label>
              <select id="cat-icon" value={icon} onChange={(e) => setIcon(e.target.value)} className={inputCls}>
                {iconOptions.map((ic) => (<option key={ic} value={ic}>{ic}</option>))}
              </select>
            </div>
          </div>
          <div className="mt-6 flex gap-3">
            <Button type="submit" disabled={busy}>
              {busy ? (<><Loader2 className="h-4 w-4 animate-spin" /> Saving…</>) : 'Save Category'}
            </Button>
            <Button type="button" variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
          </div>
        </form>
      ) : null}
    </div>
  )
}
