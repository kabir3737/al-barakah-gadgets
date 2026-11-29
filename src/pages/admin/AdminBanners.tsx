import { useEffect, useState } from 'react'
import { Loader2, Pencil, Plus, Trash2, Upload, X } from 'lucide-react'
import { deleteBanner, newBannerId, readBanners, saveBanner, type PromoBanner } from '../../lib/admin/data'
import { uploadProductImage } from '../../lib/admin/supabaseData'
import { fetchBanners, isRemoteReady } from '../../lib/supabaseDb'
import { isSupabaseConfigured } from '../../lib/supabase'
import { useStore } from '../../store/StoreContext'
import Button from '../../components/ui/Button'
import { usePageMeta } from '../../lib/seo'

const inputCls = 'w-full rounded-xl border border-emerald-deep/15 bg-white px-4 py-3 text-sm outline-none transition placeholder:text-ink/35 focus:border-gold focus:ring-2 focus:ring-gold/25'

/** Admin banner management — /admin/banners (Step 8: live Supabase banners when connected) */
export default function AdminBanners() {
  usePageMeta('Banners — Admin', 'Manage homepage promotional banners at Al-Barakah Gadgets.')
  const { user, showToast } = useStore()
  const [refreshKey, setRefreshKey] = useState(0)
  const [banners, setBanners] = useState<PromoBanner[]>(() => readBanners())

  useEffect(() => {
    void (async () => {
      if (!(await isRemoteReady())) return
      const remote = await fetchBanners()
      if (remote && remote.length > 0) setBanners(remote)
    })()
  }, [refreshKey])
  const [editing, setEditing] = useState<PromoBanner | null>(null)
  const [form, setForm] = useState({ eyebrow: '', title: '', highlight: '', subtitle: '', ctaText: '', ctaLink: '', image: '', showCountdown: false, active: true, sortOrder: '0' })
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  const startAdd = () => {
    setEditing({ id: '', eyebrow: '', title: '', highlight: '', subtitle: '', ctaText: '', ctaLink: '', showCountdown: false, active: true, sortOrder: banners.length })
    setForm({ eyebrow: '', title: '', highlight: '', subtitle: '', ctaText: 'Shop Now', ctaLink: '/shop', image: '', showCountdown: false, active: true, sortOrder: String(banners.length) })
    setError(null)
  }
  const startEdit = (b: PromoBanner) => {
    setEditing(b)
    setForm({ eyebrow: b.eyebrow, title: b.title, highlight: b.highlight, subtitle: b.subtitle, ctaText: b.ctaText, ctaLink: b.ctaLink, image: b.image ?? '', showCountdown: b.showCountdown, active: b.active, sortOrder: String(b.sortOrder) })
    setError(null)
  }

  const onFile = async (file: File | undefined) => {
    if (!file || !file.type.startsWith('image/')) return
    setUploading(true)
    try {
      if (isSupabaseConfigured) {
        const url = await uploadProductImage(file)
        if (url) {
          setForm((f) => ({ ...f, image: url }))
          return
        }
      }
      const reader = new FileReader()
      reader.onload = () => setForm((f) => ({ ...f, image: String(reader.result) }))
      reader.readAsDataURL(file)
    } finally {
      setUploading(false)
    }
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editing || busy) return
    if (form.title.trim().length < 2) { setError('Please enter a banner title.'); return }
    if (form.ctaText.trim().length < 2) { setError('Please enter the button text.'); return }
    setBusy(true)
    try {
      await saveBanner(user, {
        ...editing,
        id: editing.id || newBannerId(),
        eyebrow: form.eyebrow.trim(),
        title: form.title.trim(),
        highlight: form.highlight.trim(),
        subtitle: form.subtitle.trim(),
        ctaText: form.ctaText.trim(),
        ctaLink: form.ctaLink.trim() || '/shop',
        image: form.image || undefined,
        showCountdown: form.showCountdown,
        active: form.active,
        sortOrder: Number(form.sortOrder) || 0,
      })
      setEditing(null)
      setRefreshKey((k) => k + 1)
      showToast('Banner saved')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the banner.')
    } finally {
      setBusy(false)
    }
  }

  const toggle = async (b: PromoBanner) => {
    await saveBanner(user, { ...b, active: !b.active })
    setRefreshKey((k) => k + 1)
    showToast(b.active ? `Banner “${b.title}” paused` : `Banner “${b.title}” activated`)
  }

  const remove = async (id: string, title: string) => {
    await deleteBanner(user, id)
    setConfirmDelete(null)
    setRefreshKey((k) => k + 1)
    showToast(`Deleted banner “${title}”`)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-gold-dark">Banner Management</p>
          <h1 className="mt-1 font-display text-3xl text-emerald-deep">Homepage Banners</h1>
          <p className="mt-1 text-sm text-ink/60">The first active banner shows on the homepage. The hero logo banner is never touched here.</p>
        </div>
        <Button size="sm" onClick={startAdd}>
          <Plus className="h-4 w-4" /> Add Banner
        </Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {banners.map((b) => (
          <article key={b.id} className="overflow-hidden rounded-3xl border border-gold/25 bg-white shadow-card">
            {b.image ? <img src={b.image} alt={b.title} className="h-36 w-full object-cover" /> : null}
            <div className="p-5">
              <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-gold-dark">{b.eyebrow || 'Banner'}</p>
              <h2 className="mt-1 font-display text-xl text-emerald-deep">{b.title} <span className="text-gold-dark">{b.highlight}</span></h2>
              <p className="mt-1 line-clamp-2 text-sm text-ink/65">{b.subtitle}</p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggle(b)}
                  className={`rounded-full px-3 py-1.5 text-xs font-extrabold ring-1 transition ${b.active ? 'bg-emerald-forest/10 text-emerald-forest ring-emerald-forest/25' : 'bg-ivory text-ink/50 ring-gold/30'}`}
                >
                  {b.active ? 'Active — showing on homepage' : 'Paused'}
                </button>
                <span className="text-xs text-ink/50">Order {b.sortOrder}{b.showCountdown ? ' • Countdown on' : ''}</span>
                <span className="ml-auto flex gap-1">
                  <button type="button" onClick={() => startEdit(b)} aria-label={`Edit banner ${b.title}`} className="rounded-full p-2 text-emerald-forest transition hover:bg-ivory">
                    <Pencil className="h-4 w-4" />
                  </button>
                  {confirmDelete === b.id ? (
                    <span className="inline-flex gap-1">
                      <button type="button" onClick={() => remove(b.id, b.title)} className="rounded-full bg-red-600 px-3 py-1.5 text-xs font-bold text-white">Confirm</button>
                      <button type="button" onClick={() => setConfirmDelete(null)} className="rounded-full bg-ivory px-3 py-1.5 text-xs font-bold text-emerald-deep ring-1 ring-gold/30">Keep</button>
                    </span>
                  ) : (
                    <button type="button" onClick={() => setConfirmDelete(b.id)} aria-label={`Delete banner ${b.title}`} className="rounded-full p-2 text-red-600 transition hover:bg-red-50">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </span>
              </div>
            </div>
          </article>
        ))}
      </div>

      {editing ? (
        <form onSubmit={submit} noValidate className="rounded-3xl border border-gold/40 bg-white p-6 shadow-card sm:p-8">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl text-emerald-deep">{editing.id ? 'Edit Banner' : 'Add Banner'}</h2>
            <button type="button" onClick={() => setEditing(null)} aria-label="Close banner form" className="rounded-full p-2 text-ink/50 hover:bg-ivory">
              <X className="h-5 w-5" />
            </button>
          </div>
          {error ? (
            <p className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700" role="alert">{error}</p>
          ) : null}
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="bnr-eyebrow" className="mb-1.5 block text-sm font-bold text-emerald-deep">Eyebrow (small label)</label>
              <input id="bnr-eyebrow" value={form.eyebrow} onChange={(e) => setForm((f) => ({ ...f, eyebrow: e.target.value }))} placeholder="Year-End Sale" className={inputCls} />
            </div>
            <div>
              <label htmlFor="bnr-sort" className="mb-1.5 block text-sm font-bold text-emerald-deep">Display Order</label>
              <input id="bnr-sort" type="number" min={0} value={form.sortOrder} onChange={(e) => setForm((f) => ({ ...f, sortOrder: e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label htmlFor="bnr-title" className="mb-1.5 block text-sm font-bold text-emerald-deep">Title *</label>
              <input id="bnr-title" value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} placeholder="Up to 30% Off" className={inputCls} />
            </div>
            <div>
              <label htmlFor="bnr-highlight" className="mb-1.5 block text-sm font-bold text-emerald-deep">Highlight (gold line)</label>
              <input id="bnr-highlight" value={form.highlight} onChange={(e) => setForm((f) => ({ ...f, highlight: e.target.value }))} placeholder="Premium Gadgets" className={inputCls} />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="bnr-subtitle" className="mb-1.5 block text-sm font-bold text-emerald-deep">Subtitle</label>
              <textarea id="bnr-subtitle" value={form.subtitle} onChange={(e) => setForm((f) => ({ ...f, subtitle: e.target.value }))} rows={2} className={`${inputCls} resize-none`} />
            </div>
            <div>
              <label htmlFor="bnr-cta" className="mb-1.5 block text-sm font-bold text-emerald-deep">Button Text *</label>
              <input id="bnr-cta" value={form.ctaText} onChange={(e) => setForm((f) => ({ ...f, ctaText: e.target.value }))} placeholder="Shop the Sale" className={inputCls} />
            </div>
            <div>
              <label htmlFor="bnr-link" className="mb-1.5 block text-sm font-bold text-emerald-deep">Button Link</label>
              <input id="bnr-link" value={form.ctaLink} onChange={(e) => setForm((f) => ({ ...f, ctaLink: e.target.value }))} placeholder="/offers" className={inputCls} />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="bnr-image" className="mb-1.5 block text-sm font-bold text-emerald-deep">Banner Image</label>
              <div className="flex flex-wrap items-center gap-3">
                {form.image ? <img src={form.image} alt="Banner preview" className="h-16 w-28 rounded-xl object-cover ring-1 ring-gold/30" /> : null}
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-emerald-forest px-5 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-deep">
                  <Upload className="h-4 w-4" /> {uploading ? 'Uploading…' : 'Upload Image'}
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
                </label>
                <input value={form.image.startsWith('data:') ? '' : form.image} onChange={(e) => setForm((f) => ({ ...f, image: e.target.value }))} placeholder="…or paste an image URL" className={`${inputCls} min-w-0 flex-1`} />
              </div>
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-emerald-deep">
              <input type="checkbox" checked={form.showCountdown} onChange={(e) => setForm((f) => ({ ...f, showCountdown: e.target.checked }))} className="h-4 w-4 accent-[#075B3B]" />
              Show the Year-End Sale countdown (ends 31 Dec 2026)
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-emerald-deep">
              <input type="checkbox" checked={form.active} onChange={(e) => setForm((f) => ({ ...f, active: e.target.checked }))} className="h-4 w-4 accent-[#075B3B]" />
              Active on homepage
            </label>
          </div>
          <div className="mt-6 flex gap-3">
            <Button type="submit" disabled={busy || uploading}>
              {busy ? (<><Loader2 className="h-4 w-4 animate-spin" /> Saving…</>) : 'Save Banner'}
            </Button>
            <Button type="button" variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
          </div>
        </form>
      ) : null}
    </div>
  )
}
