import { useEffect, useState } from 'react'
import { Check, MapPin, Pencil, Plus, Trash2, X } from 'lucide-react'
import { deleteAddress, listAddresses, newAddressId, saveAddress, setDefaultAddress, type SavedAddress } from '../../lib/addresses'
import { addAddressRow, deleteAddressRow, fetchAddresses, isRemoteReady, setDefaultAddressRow, updateAddressRow } from '../../lib/supabaseDb'
import { districtsFor, divisions } from '../../data/locations'
import { isValidBdPhone } from '../../lib/validation'
import { useStore } from '../../store/StoreContext'
import Button from '../../components/ui/Button'
import { usePageMeta } from '../../lib/seo'

const emptyForm: Omit<SavedAddress, 'id' | 'isDefault'> = {
  label: 'Home',
  name: '',
  phone: '',
  division: '',
  district: '',
  area: '',
  address: '',
}

const inputCls = 'w-full rounded-xl border border-emerald-deep/15 bg-white px-4 py-3 text-sm outline-none transition placeholder:text-ink/35 focus:border-gold focus:ring-2 focus:ring-gold/25'

/** Saved Addresses — /account/addresses (Step 8: Supabase `addresses` table when connected) */
export default function AccountAddresses() {
  usePageMeta('Saved Addresses', 'Manage your saved delivery addresses at Al-Barakah Gadgets.')
  const { user, showToast } = useStore()
  const [addresses, setAddresses] = useState<SavedAddress[]>(() => (user ? listAddresses(user.id) : []))
  const [remote, setRemote] = useState(false)
  const [editing, setEditing] = useState<SavedAddress | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    void (async () => {
      if (!(await isRemoteReady())) return
      const rows = await fetchAddresses(user.id)
      if (rows) {
        setRemote(true)
        setAddresses(rows)
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  const reloadRemote = async () => {
    if (!user) return
    const rows = await fetchAddresses(user.id)
    if (rows) setAddresses(rows)
  }

  if (!user) return null
  const districts = districtsFor(form.division)

  const startAdd = () => {
    setForm({ ...emptyForm, name: user.name, phone: user.phone })
    setEditing({ id: '', label: 'Home', name: user.name, phone: user.phone, division: '', district: '', area: '', address: '', isDefault: false })
    setError(null)
  }
  const startEdit = (a: SavedAddress) => {
    setForm({ label: a.label, name: a.name, phone: a.phone, division: a.division, district: a.district, area: a.area, address: a.address })
    setEditing(a)
    setError(null)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editing) return
    if (form.name.trim().length < 3) { setError('Please enter the recipient name.'); return }
    if (!isValidBdPhone(form.phone)) { setError('Enter a valid Bangladeshi mobile number.'); return }
    if (!form.division || !form.district) { setError('Please select division and district.'); return }
    if (form.area.trim().length < 2) { setError('Please enter the area / thana.'); return }
    if (form.address.trim().length < 10) { setError('Please enter the full address.'); return }
    const saved: SavedAddress = {
      ...editing,
      ...form,
      id: editing.id || newAddressId(),
    }
    try {
      if (remote) {
        if (editing.id) await updateAddressRow(editing.id, saved)
        else await addAddressRow(user.id, saved)
        await reloadRemote()
      } else {
        setAddresses(saveAddress(user.id, saved))
      }
      setEditing(null)
      showToast('Address saved')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the address.')
    }
  }

  const makeDefault = async (id: string) => {
    try {
      if (remote) {
        await setDefaultAddressRow(user.id, id)
        await reloadRemote()
      } else {
        setAddresses(setDefaultAddress(user.id, id))
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not set the default address.')
    }
  }

  const remove = async (id: string) => {
    try {
      if (remote) {
        await deleteAddressRow(id)
        await reloadRemote()
      } else {
        setAddresses(deleteAddress(user.id, id))
      }
      showToast('Address removed')
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not delete the address.')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl text-emerald-deep">Saved Addresses</h2>
          <p className="mt-1 text-sm text-ink/60">Your delivery addresses — only you can see them.</p>
        </div>
        <Button size="sm" onClick={startAdd}>
          <Plus className="h-4 w-4" /> Add New Address
        </Button>
      </div>

      {addresses.length === 0 && !editing ? (
        <div className="flex flex-col items-center gap-3 rounded-3xl border border-gold/25 bg-white px-5 py-10 text-center shadow-card">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-ivory text-gold ring-1 ring-gold/30">
            <MapPin className="h-7 w-7" />
          </span>
          <p className="font-bold text-emerald-deep">No saved addresses yet</p>
          <p className="text-sm text-ink/60">Add your home or office address to check out faster.</p>
        </div>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        {addresses.map((a) => (
          <article key={a.id} className={`rounded-3xl border bg-white p-5 shadow-card ${a.isDefault ? 'border-gold ring-1 ring-gold/40' : 'border-gold/25'}`}>
            <div className="flex items-start justify-between gap-2">
              <span className="rounded-full bg-emerald-forest px-3 py-1 text-xs font-extrabold text-white">{a.label}</span>
              {a.isDefault ? (
                <span className="flex items-center gap-1 rounded-full bg-gold/15 px-3 py-1 text-xs font-extrabold text-gold-dark ring-1 ring-gold/40">
                  <Check className="h-3 w-3" /> Default
                </span>
              ) : null}
            </div>
            <p className="mt-3 font-bold text-emerald-deep">{a.name} • {a.phone}</p>
            <p className="mt-1 text-sm leading-relaxed text-ink/70">
              {a.address}, {a.area}, {a.district}, {a.division}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {!a.isDefault ? (
                <button type="button" onClick={() => void makeDefault(a.id)} className="rounded-full bg-ivory px-3.5 py-2 text-xs font-bold text-emerald-deep ring-1 ring-gold/30 transition hover:bg-gold/10">
                  Set as Default
                </button>
              ) : null}
              <button type="button" onClick={() => startEdit(a)} className="flex items-center gap-1 rounded-full bg-ivory px-3.5 py-2 text-xs font-bold text-emerald-deep ring-1 ring-gold/30 transition hover:bg-gold/10">
                <Pencil className="h-3.5 w-3.5" /> Edit
              </button>
              <button type="button" onClick={() => void remove(a.id)} className="flex items-center gap-1 rounded-full bg-ivory px-3.5 py-2 text-xs font-bold text-red-600 ring-1 ring-red-200 transition hover:bg-red-50">
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
            </div>
          </article>
        ))}
      </div>

      {editing ? (
        <form onSubmit={submit} noValidate className="rounded-3xl border border-gold/40 bg-white p-6 shadow-card sm:p-8">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-xl text-emerald-deep">{editing.id ? 'Edit Address' : 'Add New Address'}</h3>
            <button type="button" onClick={() => setEditing(null)} aria-label="Close address form" className="rounded-full p-2 text-ink/50 hover:bg-ivory">
              <X className="h-5 w-5" />
            </button>
          </div>
          {error ? (
            <p className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700" role="alert">{error}</p>
          ) : null}
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="addr-label" className="mb-1.5 block text-sm font-bold text-emerald-deep">Label</label>
              <select id="addr-label" value={form.label} onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))} className={inputCls}>
                {['Home', 'Office', 'Other'].map((l) => (<option key={l} value={l}>{l}</option>))}
              </select>
            </div>
            <div>
              <label htmlFor="addr-name" className="mb-1.5 block text-sm font-bold text-emerald-deep">Recipient Name</label>
              <input id="addr-name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className={inputCls} />
            </div>
            <div>
              <label htmlFor="addr-phone" className="mb-1.5 block text-sm font-bold text-emerald-deep">Phone Number</label>
              <input id="addr-phone" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} inputMode="tel" className={inputCls} />
            </div>
            <div>
              <label htmlFor="addr-division" className="mb-1.5 block text-sm font-bold text-emerald-deep">Division</label>
              <select id="addr-division" value={form.division} onChange={(e) => setForm((f) => ({ ...f, division: e.target.value, district: '' }))} className={inputCls}>
                <option value="">Select division</option>
                {divisions.map((d) => (<option key={d.name} value={d.name}>{d.name}</option>))}
              </select>
            </div>
            <div>
              <label htmlFor="addr-district" className="mb-1.5 block text-sm font-bold text-emerald-deep">District</label>
              <select id="addr-district" value={form.district} onChange={(e) => setForm((f) => ({ ...f, district: e.target.value }))} disabled={!form.division} className={`${inputCls} disabled:opacity-50`}>
                <option value="">{form.division ? 'Select district' : 'Select division first'}</option>
                {districts.map((d) => (<option key={d} value={d}>{d}</option>))}
              </select>
            </div>
            <div>
              <label htmlFor="addr-area" className="mb-1.5 block text-sm font-bold text-emerald-deep">Area / Thana</label>
              <input id="addr-area" value={form.area} onChange={(e) => setForm((f) => ({ ...f, area: e.target.value }))} placeholder="e.g. Dhanmondi" className={inputCls} />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="addr-address" className="mb-1.5 block text-sm font-bold text-emerald-deep">Full Address</label>
              <textarea id="addr-address" value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} rows={2} placeholder="House, road, building, landmark…" className={`${inputCls} resize-none`} />
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-emerald-deep">
              <input
                type="checkbox"
                checked={editing.isDefault}
                onChange={(e) => setEditing({ ...editing, isDefault: e.target.checked })}
                className="h-4 w-4 accent-[#075B3B]"
              />
              Set as my default address
            </label>
          </div>
          <div className="mt-6 flex gap-3">
            <Button type="submit">Save Address</Button>
            <Button type="button" variant="secondary" onClick={() => setEditing(null)}>Cancel</Button>
          </div>
        </form>
      ) : null}
    </div>
  )
}
