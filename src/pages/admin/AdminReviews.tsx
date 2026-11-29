import { useEffect, useMemo, useState } from 'react'
import { Eye, EyeOff, Search, Star } from 'lucide-react'
import { getCatalogProducts } from '../../lib/catalog'
import { isReviewHidden, readHiddenReviews, setReviewHidden } from '../../lib/admin/data'
import { fetchAllReviews, isRemoteReady, type RemoteReview } from '../../lib/supabaseDb'
import { reviewsFor } from '../../lib/recommendations'
import { useStore } from '../../store/StoreContext'
import { usePageMeta } from '../../lib/seo'

interface Row {
  id: string
  productId: string
  productName: string
  name: string
  location: string
  rating: number
  text: string
  isVisible: boolean
}

/** Admin review management — /admin/reviews (Step 8: real reviews from Supabase when connected) */
export default function AdminReviews() {
  usePageMeta('Reviews — Admin', 'Manage customer reviews at Al-Barakah Gadgets.')
  const { user, showToast } = useStore()
  const [query, setQuery] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [remoteRows, setRemoteRows] = useState<Row[] | null>(null)

  useEffect(() => {
    void (async () => {
      if (!(await isRemoteReady())) return
      const remote = await fetchAllReviews()
      if (!remote) return
      const byId = new Map(getCatalogProducts().map((p) => [p.id, p.name]))
      setRemoteRows(
        remote.map((r: RemoteReview) => ({
          id: r.id,
          productId: r.productId,
          productName: byId.get(r.productId) ?? r.productId,
          name: r.name,
          location: '',
          rating: r.rating,
          text: r.text,
          isVisible: r.isVisible,
        })),
      )
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey])

  const rows = useMemo(() => {
    if (remoteRows) return remoteRows
    const list: Row[] = []
    for (const p of getCatalogProducts()) {
      reviewsFor(p).forEach((r, i) => {
        list.push({ id: `${p.id}-${i}`, productId: p.id, productName: p.name, ...r, isVisible: !isReviewHidden(`${p.id}-${i}`) })
      })
    }
    return list
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey, remoteRows])

  const hiddenCount = remoteRows ? remoteRows.filter((r) => !r.isVisible).length : readHiddenReviews().length
  const filtered = rows.filter((r) => {
    if (!query) return true
    const q = query.toLowerCase()
    return r.productName.toLowerCase().includes(q) || r.name.toLowerCase().includes(q) || r.text.toLowerCase().includes(q)
  })

  const toggle = async (row: Row) => {
    try {
      await setReviewHidden(user, row.id, row.isVisible)
      setRefreshKey((k) => k + 1)
      showToast(row.isVisible ? 'Review hidden from the product page' : 'Review is visible again')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update the review.')
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-gold-dark">Review Management</p>
        <h1 className="mt-1 font-display text-3xl text-emerald-deep">Customer Reviews</h1>
        <p className="mt-1 text-sm text-ink/60">
          {remoteRows
            ? `${rows.length} real customer reviews from Supabase • ${hiddenCount} hidden.`
            : `${rows.length} sample reviews across all products • ${hiddenCount} hidden. Real customer reviews will replace these when the review system is connected.`}
        </p>
      </div>

      <div className="flex items-center overflow-hidden rounded-full border border-emerald-deep/15 bg-white focus-within:border-gold focus-within:ring-2 focus-within:ring-gold/30">
        <Search className="ml-4 h-4 w-4 shrink-0 text-emerald-forest" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search product, reviewer or review text…"
          aria-label="Search reviews"
          className="w-full bg-transparent px-3 py-2.5 text-sm outline-none placeholder:text-ink/40"
        />
      </div>

      <div className="space-y-4">
        {filtered.map((r) => {
          const hidden = !r.isVisible
          return (
            <article key={r.id} className={`rounded-3xl border bg-white p-5 shadow-card ${hidden ? 'border-red-200 opacity-75' : 'border-gold/25'}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-gold-dark">{r.productName}</p>
                  <p className="mt-1 font-bold text-emerald-deep">{r.name} <span className="font-normal text-ink/55">• {r.location}</span></p>
                  <div className="mt-1 flex items-center gap-1" aria-label={`Rated ${r.rating} out of 5`}>
                    {[1, 2, 3, 4, 5].map((i) => (
                      <Star key={i} className={`h-4 w-4 ${i <= r.rating ? 'fill-gold text-gold' : 'fill-ink/10 text-ink/20'}`} />
                    ))}
                  </div>
                </div>
                <span className="flex shrink-0 items-center gap-2">
                  <span className={`rounded-full px-3 py-1 text-xs font-extrabold ring-1 ${hidden ? 'bg-red-50 text-red-600 ring-red-200' : 'bg-emerald-forest/10 text-emerald-forest ring-emerald-forest/25'}`}>
                    {hidden ? 'Hidden' : 'Visible'}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggle(r)}
                    className="flex items-center gap-1.5 rounded-full bg-ivory px-3.5 py-2 text-xs font-bold text-emerald-deep ring-1 ring-gold/30 transition hover:bg-gold/10"
                  >
                    {hidden ? (<><Eye className="h-3.5 w-3.5" /> Show</>) : (<><EyeOff className="h-3.5 w-3.5" /> Hide</>)}
                  </button>
                </span>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-ink/75">“{r.text}”</p>
            </article>
          )
        })}
        {filtered.length === 0 ? (
          <p className="rounded-3xl border border-gold/25 bg-white px-5 py-10 text-center text-sm text-ink/55 shadow-card">No reviews match your search.</p>
        ) : null}
      </div>
    </div>
  )
}
