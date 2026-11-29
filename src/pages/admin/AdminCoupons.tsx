import { useEffect, useState } from 'react'
import { Loader2, Pencil, Plus, Trash2, X } from 'lucide-react'
import { formatPrice } from '../../data/products'
import { deleteCoupon, newCouponId, readCoupons, saveCoupon, type Coupon } from '../../lib/admin/data'
import { fetchAllCoupons, isRemoteReady } from '../../lib/supabaseDb'
import { useStore } from '../../store/StoreContext'
import Button from '../../components/ui/Button'
import { usePageMeta } from '../../lib/seo'

const inputCls = 'w-full rounded-xl border border-emerald-deep/15 bg-white px-4 py-3 text-sm outline-none transition placeholder:text-ink/35 focus:border-gold focus:ring-2 focus:ring-gold/25'

/** Admin coupon management — /admin/coupons (Step 8: live Supabase coupons + checkout redemption) */
export default function AdminCoupons() {
  usePageMeta('Coupons — Admin', 'Manage discount coupons at Al-Barakah Gadgets.')
  const { user, showToast } = useStore()
  const [refreshKey, setRefreshKey] = useState(0)
  const [coupons, setCoupons] = useState<Coupon[]>(() => readCoupons())

  useEffect(() => {
    void (async () => {
      if (!(await isRemoteReady())) return
      const remote = await fetchAllCoupons()
      if (remote) setCoupons(remote)
    })()
  }, [refreshKey])
  const [editing, setEditing] = useState<Coupon | null>(null)
  const [code, setCode] = useState('')
  const [type, setType] = useState<'percent' | 'fixed'>('percent')
  const [value, setValue] = useState('')
  const [minOrder, setMinOrder] = useState('')
  const [expiresAt, setExpiresAt] = useState('')
  const [active, setActive] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  const startAdd = () => {
    setEditing({ id: '', code: '', type: 'percent', value: 10, minOrder: 0, expiresAt: null, active: true, usageCount: 0 })
    setCode('')
    setType('percent')
    setValue('10')
    setMinOrder('0')
    setExpiresAt('')
    setActive(true)
    setError(null)
  }
  const startEdit = (c: Coupon) => {
    setEditing(c)
    setCode(c.code)
    setType(c.type)
    setValue(String(c.value))
    setMinOrder(String(c.minOrder))
    setExpiresAt(c.expiresAt ? c.expiresAt.slice(0, 10) : '')
    setActive(c.active)
    setError(null)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editing || busy) return
    const cleanCode = code.trim().toUpperCase()
    const valueNum = Number(value)
    const minNum = Number(minOrder) || 0
    if (!/^[A-Z0-9]{3,20}$/.test(cleanCode)) { setError('Code must be 3–20 letters or numbers (e.g. WELCOME10).'); return }
    if (!Number.isFinite(valueNum) || valueNum <= 0) { setError('Please enter a discount value.'); return }
    if (type === 'percent' && valueNum > 90) { setError('Percentage discount cannot be over 90%.'); return }
    if (coupons.some((c) => c.id !== editing.id && c.code === cleanCode)) { setError('A coupon with this code already exists.'); return }
    setBusy(true)
    try {
      await saveCoupon(user, {
        ...editing,
        id: editing.id || newCouponId(),
        code: cleanCode,
        type,
        value: valueNum,
        minOrder: minNum,
        expiresAt: expiresAt ? new Date(`${expiresAt}T23:59:59`).toISOString() : null,
        active,
      })
      setEditing(null)
      setRefreshKey((k) => k + 1)
      showToast('Coupon saved')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the coupon.')
    } finally {
      setBusy(false)
    }
  }

  const toggle = async (c: Coupon) => {
    await saveCoupon(user, { ...c, active: !c.active })
    setRefreshKey((k) => k + 1)
    showToast(c.active ? `Coupon ${c.code} paused` : `Coupon ${c.code} activated`)
  }

  const remove = async (id: string, codeLabel: string) => {
    await deleteCoupon(user, id)
    setConfirmDelete(null)
    setRefreshKey((k) => k + 1)
    showToast(`Deleted coupon ${codeLabel}`)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-gold-dark">Coupon Management</p>
          <h1 className="mt-1 font-display text-3xl text-emerald-deep">Coupons</h1>
          <p className="mt-1 text-sm text-ink/60">Discount codes for customers. Checkout redemption arrives in the next step.</p>
        </div>
        <Button size="sm" onClick={startAdd}>
          <Plus className="h-4 w-4" /> Add Coupon
        </Button>
      </div>

      {coupons.length === 0 && !editing ? (
        <div className="rounded-3xl border border-gold/25 bg-white px-5 py-10 text-center shadow-card">
          <p className="font-bold text-emerald-deep">No coupons yet</p>
          <p className="mt-1 text-sm text-ink/60">Create your first discount code — for example WELCOME10 for 10% off.</p>
        </div>
      ) : null}

      <div className="overflow-x-auto rounded-3xl border border-gold/25 bg-white shadow-card">
        <table className="w-full min-w-[680px] text-left text-sm">
          <thead>
            <tr className="border-b border-gold/25 bg-ivory/60 text-xs uppercase tracking-wider text-ink/50">
              <th className="px-5 py-3.5 font-bold">Code</th>
              <th className="px-3 py-3.5 font-bold">Discount</th>
              <th className="px-3 py-3.5 font-bold">Min. Order</th>
              <th className="px-3 py-3.5 font-bold">Expires</th>
              <th className="px-3 py-3.5 font-bold">Used</th>
              <th className="px-3 py-3.5 font-bold">Status</th>
              <th className="px-5 py-3.5 text-right font-bold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {coupons.map((c) => {
              const expired = c.expiresAt ? new Date(c.expiresAt).getTime() < Date.now() : false
              return (
                <tr key={c.id} className="border-b border-gold/10 last:border-0">
                  <td className="px-5 py-3 font-mono font-extrabold text-emerald-deep">{c.code}</td>
                  <td className="px-3 py-3 font-bold text-emerald-deep">{c.type === 'percent' ? `${c.value}% off` : `${formatPrice(c.value)} off`}</td>
                  <td className="px-3 py-3 text-ink/70">{c.minOrder > 0 ? formatPrice(c.minOrder) : '—'}</td>
                  <td className="px-3 py-3 text-ink/70">{c.expiresAt ? new Date(c.expiresAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'No expiry'}</td>
                  <td className="px-3 py-3 font-bold text-ink/70">{c.usageCount}</td>
                  <td className="px-3 py-3">
                    <button
                      type="button"
                      onClick={() => toggle(c)}
                      className={`rounded-full px-3 py-1 text-xs font-extrabold ring-1 transition ${c.active && !expired ? 'bg-emerald-forest/10 text-emerald-forest ring-emerald-forest/25' : 'bg-ivory text-ink/50 ring-gold/30'}`}
                      title="Click to toggle"
                    >
                      {expired ? 'Expired' : c.active ? 'Active' : 'Paused'}
                    </button>
                  </td>
                  <td className="px-5 py-3 text-right">
                    <span className="inline-flex gap-1">
                      <button type="button" onClick={() => startEdit(c)} aria-label={`Edit coupon ${c.code}`} className="rounded-full p-2 text-emerald-forest transition hover:bg-ivory">
                        <Pencil className="h-4 w-4" />
                      </button>
                      {confirmDelete === c.id ? (
                        <span className="inline-flex gap-1">
                          <button type="button" onClick={() => remove(c.id, c.code)} className="rounded-full bg-red-600 px-3 py-1.5 text-xs font-bold text-white">Confirm</button>
                          <button type="button" onClick={() => setConfirmDelete(null)} className="rounded-full bg-ivory px-3 py-1.5 text-xs font-bold text-emerald-deep ring-1 ring-gold/30">Keep</button>
                        </span>
                      ) : (
                        <button type="button" onClick={() => setConfirmDelete(c.id)} aria-label={`Delete coupon ${c.code}`} className="rounded-full p-2 text-red-600 transition hover:bg-red-50">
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
      </div>

      {editing ? (
        <form onSubmit={submit} noValidate className="rounded-3xl border border-gold/40 bg-white p-6 shadow-card sm:p-8">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl text-emerald-deep">{editing.id ? 'Edit Coupon' : 'Add Coupon'}</h2>
            <button type="button" onClick={() => setEditing(null)} aria-label="Close coupon form" className="rounded-full p-2 text-ink/50 hover:bg-ivory">
              <X className="h-5 w-5" />
            </button>
          </div>
          {error ? (
            <p className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700" role="alert">{error}</p>
          ) : null}
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="cpn-code" className="mb-1.5 block text-sm font-bold text-emerald-deep">Coupon Code *</label>
              <input id="cpn-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="WELCOME10" className={`${inputCls} font-mono`} />
            </div>
            <div>
              <label htmlFor="cpn-type" className="mb-1.5 block text-sm font-bold text-emerald-deep">Discount Type</label>
              <select id="cpn-type" value={type} onChange={(e) => setType(e.target.value as 'percent' | 'fixed')} className={inputCls}>
                <option value="percent">Percentage (%)</option>
                <option value="fixed">Fixed amount (৳)</option>
              </select>
            </div>
            <div>
              <label htmlFor="cpn-value" className="mb-1.5 block text-sm font-bold text-emerald-deep">Discount Value *</label>
              <input id="cpn-value" type="number" min={0} value={value} onChange={(e) => setValue(e.target.value)} placeholder={type === 'percent' ? '10' : '500'} className={inputCls} />
            </div>
            <div>
              <label htmlFor="cpn-min" className="mb-1.5 block text-sm font-bold text-emerald-deep">Minimum Order (৳)</label>
              <input id="cpn-min" type="number" min={0} value={minOrder} onChange={(e) => setMinOrder(e.target.value)} placeholder="0 = no minimum" className={inputCls} />
            </div>
            <div>
              <label htmlFor="cpn-exp" className="mb-1.5 block text-sm font-bold text-emerald-deep">Expiry Date (optional)</label>
              <input id="cpn-exp" type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} className={inputCls} />
            </div>
            <label className="flex items-end gap-2 pb-3 text-sm font-semibold text-emerald-deep">
              <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4 accent-[#075B3B]" />
              Active immediately
            </label>
          </div>
          <div className="mt-6 flex gap-3">
            <Button type="submit" disabled={busy}>
              {busy ? (<><Loader2 className="h-4 w-4 animate-spin" /> Saving…</>) : 'Save Coupon'}
            </Button>
            <Button type="button" variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
          </div>
        </form>
      ) : null}
    </div>
  )
}
