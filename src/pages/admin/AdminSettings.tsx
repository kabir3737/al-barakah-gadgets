import { useState } from 'react'
import { Loader2, ShieldCheck, Upload, UserPlus, X } from 'lucide-react'
import { brand } from '../../styles/tokens'
import { getCatalogCategories, getCatalogProducts } from '../../lib/catalog'
import { clearBrandOverrides, getBannerUrl, getLogoUrl, hasBrandOverride, setBannerOverride, setLogoOverride } from '../../lib/brand'
import { addAdminEmail, getAdminEmails, removeAdminEmail } from '../../lib/admin/roles'
import { useStore } from '../../store/StoreContext'
import Button from '../../components/ui/Button'
import { usePageMeta } from '../../lib/seo'

const inputCls = 'w-full rounded-xl border border-emerald-deep/15 bg-white px-4 py-3 text-sm outline-none transition placeholder:text-ink/35 focus:border-gold focus:ring-2 focus:ring-gold/25'
const cardCls = 'rounded-3xl border border-gold/25 bg-white p-6 shadow-card sm:p-8'

/** Admin website settings + branding + admins — /admin/settings */
export default function AdminSettings() {
  usePageMeta('Settings — Admin', 'Store settings for Al-Barakah Gadgets — contact, delivery charges and branding.')
  const { user, settings, updateSettings, showToast } = useStore()
  const products = getCatalogProducts()
  const categories = getCatalogCategories()

  const [phone, setPhone] = useState(settings.phone)
  const [email, setEmail] = useState(settings.email)
  const [address, setAddress] = useState(settings.address)
  const [facebook, setFacebook] = useState(settings.facebook)
  const [instagram, setInstagram] = useState(settings.instagram)
  const [youtube, setYoutube] = useState(settings.youtube)
  const [whatsapp, setWhatsapp] = useState(settings.whatsapp)
  const [freeOver, setFreeOver] = useState(String(settings.freeDeliveryOver))
  const [fee, setFee] = useState(String(settings.deliveryFee))
  const [insideFee, setInsideFee] = useState(String(settings.insideDhakaFee))
  const [outsideFee, setOutsideFee] = useState(String(settings.outsideDhakaFee))
  const [featuredIds, setFeaturedIds] = useState<string[]>(settings.featuredIds)
  const [homeCategoryIds, setHomeCategoryIds] = useState<string[]>(settings.homeCategoryIds)
  const [savedNote, setSavedNote] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const [logoConfirm, setLogoConfirm] = useState(false)
  const [bannerConfirm, setBannerConfirm] = useState(false)
  const [confirmText, setConfirmText] = useState('')
  const [brandOverridden, setBrandOverridden] = useState(hasBrandOverride())
  const [brandNote, setBrandNote] = useState<string | null>(null)

  const [admins, setAdmins] = useState<string[]>(() => getAdminEmails())
  const [newAdmin, setNewAdmin] = useState('')

  const saveStore = async () => {
    setError(null)
    const freeNum = Number(freeOver)
    const feeNum = Number(fee)
    const insideNum = Number(insideFee)
    const outsideNum = Number(outsideFee)
    if (!/^\+?[0-9\s-]{8,}$/.test(phone.trim())) { setError('Please enter a valid phone number.'); return }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setError('Please enter a valid email address.'); return }
    if (address.trim().length < 3) { setError('Please enter the store address.'); return }
    if (!Number.isFinite(freeNum) || freeNum < 0) { setError('Please enter a valid free-delivery amount.'); return }
    if (!Number.isFinite(feeNum) || feeNum < 0) { setError('Please enter a valid delivery fee.'); return }
    if (!Number.isFinite(insideNum) || insideNum < 0) { setError('Please enter a valid inside-Dhaka delivery fee.'); return }
    if (!Number.isFinite(outsideNum) || outsideNum < 0) { setError('Please enter a valid outside-Dhaka delivery fee.'); return }
    try {
      await updateSettings({
        phone: phone.trim(),
        email: email.trim(),
        address: address.trim(),
        facebook: facebook.trim() || '#',
        instagram: instagram.trim() || '#',
        youtube: youtube.trim() || '#',
        whatsapp: whatsapp.trim() || '#',
        freeDeliveryOver: freeNum,
        deliveryFee: feeNum,
        insideDhakaFee: insideNum,
        outsideDhakaFee: outsideNum,
      })
      setSavedNote('Store settings saved.')
      showToast('Store settings saved')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save settings.')
      return
    }
    setTimeout(() => setSavedNote(null), 3000)
  }

  const saveHomepage = async () => {
    setError(null)
    try {
      await updateSettings({ featuredIds, homeCategoryIds })
      setSavedNote('Homepage picks saved.')
      showToast('Homepage picks saved')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save homepage picks.')
      return
    }
    setTimeout(() => setSavedNote(null), 3000)
  }

  const toggleFeatured = (id: string) => {
    setFeaturedIds((list) => {
      if (list.includes(id)) return list.filter((x) => x !== id)
      if (list.length >= 8) {
        showToast('Up to 8 featured products.')
        return list
      }
      return [...list, id]
    })
  }

  const onBrandFile = (kind: 'logo' | 'banner', file: File | undefined) => {
    if (!file || confirmText.trim().toUpperCase() !== 'REPLACE') return
    if (!file.type.startsWith('image/')) {
      setBrandNote('Please choose an image file.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = String(reader.result)
      if (kind === 'logo') setLogoOverride(dataUrl)
      else setBannerOverride(dataUrl)
      setBrandOverridden(true)
      setBrandNote(kind === 'logo' ? 'Logo replaced. The original logo file in the project repo is untouched.' : 'Banner replaced. The original banner file in the project repo is untouched.')
      setConfirmText('')
      setLogoConfirm(false)
      setBannerConfirm(false)
      showToast('Brand asset updated')
    }
    reader.readAsDataURL(file)
  }

  const restoreBrand = () => {
    clearBrandOverrides()
    setBrandOverridden(false)
    setBrandNote('Original logo and banner restored.')
    showToast('Original brand assets restored')
  }

  const addAdmin = () => {
    const clean = newAdmin.trim().toLowerCase()
    if (!/^\S+@\S+\.\S+$/.test(clean)) {
      showToast('Enter a valid email address.')
      return
    }
    setAdmins(addAdminEmail(clean))
    setNewAdmin('')
    showToast(`${clean} is now an administrator`)
  }

  const removeAdmin = (target: string) => {
    if (target === user?.email.toLowerCase()) {
      showToast('You cannot remove your own admin access.')
      return
    }
    if (admins.length <= 1) {
      showToast('At least one administrator must remain.')
      return
    }
    setAdmins(removeAdminEmail(target))
    showToast(`${target} is no longer an administrator`)
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-gold-dark">Website Settings</p>
        <h1 className="mt-1 font-display text-3xl text-emerald-deep">Settings &amp; Branding</h1>
      </div>

      {savedNote ? (
        <p className="rounded-2xl border border-emerald-forest/25 bg-emerald-forest/5 px-4 py-3 text-sm font-semibold text-emerald-forest" role="status">{savedNote}</p>
      ) : null}
      {error ? (
        <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700" role="alert">{error}</p>
      ) : null}

      {/* Store contact + social */}
      <section className={cardCls}>
        <h2 className="font-display text-xl text-emerald-deep">Store Contact &amp; Social Links</h2>
        <p className="mt-1 text-sm text-ink/55">Shown in the header and footer across the store.</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="st-phone" className="mb-1.5 block text-sm font-bold text-emerald-deep">Phone</label>
            <input id="st-phone" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label htmlFor="st-email" className="mb-1.5 block text-sm font-bold text-emerald-deep">Email</label>
            <input id="st-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="st-address" className="mb-1.5 block text-sm font-bold text-emerald-deep">Address</label>
            <input id="st-address" value={address} onChange={(e) => setAddress(e.target.value)} className={inputCls} />
          </div>
          {([
            ['Facebook URL', facebook, setFacebook, 'st-fb'],
            ['Instagram URL', instagram, setInstagram, 'st-ig'],
            ['YouTube URL', youtube, setYoutube, 'st-yt'],
            ['WhatsApp URL', whatsapp, setWhatsapp, 'st-wa'],
          ] as const).map(([label, value, set, id]) => (
            <div key={id}>
              <label htmlFor={id} className="mb-1.5 block text-sm font-bold text-emerald-deep">{label}</label>
              <input id={id} value={value} onChange={(e) => set(e.target.value)} placeholder="https://…" className={inputCls} />
            </div>
          ))}
          <div>
            <label htmlFor="st-free" className="mb-1.5 block text-sm font-bold text-emerald-deep">Free Delivery Over (৳)</label>
            <input id="st-free" type="number" min={0} value={freeOver} onChange={(e) => setFreeOver(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label htmlFor="st-inside" className="mb-1.5 block text-sm font-bold text-emerald-deep">Inside Dhaka Delivery Fee (৳)</label>
            <input id="st-inside" type="number" min={0} value={insideFee} onChange={(e) => setInsideFee(e.target.value)} className={inputCls} />
            <p className="mt-1 text-xs text-ink/50">Charged when the delivery district is Dhaka.</p>
          </div>
          <div>
            <label htmlFor="st-outside" className="mb-1.5 block text-sm font-bold text-emerald-deep">Outside Dhaka Delivery Fee (৳)</label>
            <input id="st-outside" type="number" min={0} value={outsideFee} onChange={(e) => setOutsideFee(e.target.value)} className={inputCls} />
            <p className="mt-1 text-xs text-ink/50">Charged for every other district. Free delivery still applies above the threshold.</p>
          </div>
          <div>
            <label htmlFor="st-fee" className="mb-1.5 block text-sm font-bold text-emerald-deep">Delivery Fee (৳) — legacy fallback</label>
            <input id="st-fee" type="number" min={0} value={fee} onChange={(e) => setFee(e.target.value)} className={inputCls} />
            <p className="mt-1 text-xs text-ink/50">Used only when a zone fee is missing. The zone fees above are what customers actually pay.</p>
          </div>
        </div>
        <Button className="mt-6" onClick={saveStore}>Save Store Settings</Button>
      </section>

      {/* Homepage picks */}
      <section className={cardCls}>
        <h2 className="font-display text-xl text-emerald-deep">Homepage — Featured Products &amp; Categories</h2>
        <p className="mt-1 text-sm text-ink/55">Pick up to 8 featured products and the categories shown on the homepage. Empty means the built-in defaults.</p>
        <h3 className="mt-5 text-sm font-bold text-emerald-deep">Featured Products ({featuredIds.length}/8)</h3>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {products.map((p) => (
            <label key={p.id} className={`flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold ring-1 transition ${featuredIds.includes(p.id) ? 'bg-emerald-forest/10 text-emerald-deep ring-emerald-forest/40' : 'bg-ivory text-ink/70 ring-gold/20 hover:bg-gold/10'}`}>
              <input type="checkbox" checked={featuredIds.includes(p.id)} onChange={() => toggleFeatured(p.id)} className="h-4 w-4 shrink-0 accent-[#075B3B]" />
              <span className="min-w-0 truncate">{p.name}</span>
            </label>
          ))}
        </div>
        <h3 className="mt-6 text-sm font-bold text-emerald-deep">Homepage Categories</h3>
        <div className="mt-3 flex flex-wrap gap-2">
          {categories.map((c) => (
            <label key={c.id} className={`flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ring-1 transition ${homeCategoryIds.includes(c.id) ? 'bg-emerald-forest text-white ring-emerald-forest' : 'bg-ivory text-emerald-deep ring-gold/30 hover:bg-gold/10'}`}>
              <input
                type="checkbox"
                checked={homeCategoryIds.includes(c.id)}
                onChange={() => setHomeCategoryIds((list) => (list.includes(c.id) ? list.filter((x) => x !== c.id) : [...list, c.id]))}
                className="h-4 w-4 accent-[#075B3B]"
              />
              {c.name}
            </label>
          ))}
        </div>
        <Button className="mt-6" onClick={saveHomepage}>Save Homepage Picks</Button>
      </section>

      {/* Branding — protected */}
      <section className={cardCls}>
        <h2 className="font-display text-xl text-emerald-deep">Website Branding</h2>
        <p className="mt-1 text-sm leading-relaxed text-ink/55">
          The official logo and banner are the original uploads. They are <strong className="text-emerald-deep">never replaced by accident</strong> — replacing either one requires typing <strong className="text-emerald-deep">REPLACE</strong> below, and the original files in the project repo are never touched.
        </p>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <div className="rounded-2xl bg-ivory p-5 ring-1 ring-gold/25">
            <p className="text-sm font-bold text-emerald-deep">Current Logo</p>
            <div className="mt-3 flex h-24 items-center justify-center rounded-xl bg-white ring-1 ring-gold/20">
              <img src={getLogoUrl()} alt="Current logo" className="h-20 w-20 object-contain" />
            </div>
            <p className="mt-2 text-xs text-ink/50">Original: {brand.logo}</p>
            {logoConfirm ? (
              <div className="mt-3 space-y-2">
                <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold leading-relaxed text-red-700 ring-1 ring-red-200">
                  Warning: this replaces the logo across the whole store. Type REPLACE to confirm, then choose the new image.
                </p>
                <input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder="Type REPLACE" className={inputCls} aria-label="Type REPLACE to confirm logo change" />
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-red-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-red-700 disabled:opacity-50">
                  <Upload className="h-4 w-4" /> Choose New Logo
                  <input type="file" accept="image/*" className="hidden" disabled={confirmText.trim().toUpperCase() !== 'REPLACE'} onChange={(e) => onBrandFile('logo', e.target.files?.[0])} />
                </label>
                <button type="button" onClick={() => { setLogoConfirm(false); setConfirmText('') }} className="ml-2 rounded-full px-4 py-2.5 text-sm font-bold text-emerald-deep ring-1 ring-gold/30">Cancel</button>
              </div>
            ) : (
              <button type="button" onClick={() => { setLogoConfirm(true); setBannerConfirm(false); setConfirmText('') }} className="mt-3 rounded-full bg-ivory px-4 py-2.5 text-sm font-bold text-emerald-deep ring-1 ring-gold/30 transition hover:bg-gold/10">
                Replace Logo…
              </button>
            )}
          </div>
          <div className="rounded-2xl bg-ivory p-5 ring-1 ring-gold/25">
            <p className="text-sm font-bold text-emerald-deep">Current Hero Banner</p>
            <div className="mt-3 overflow-hidden rounded-xl ring-1 ring-gold/20">
              <img src={getBannerUrl()} alt="Current hero banner" className="h-24 w-full object-cover" />
            </div>
            <p className="mt-2 text-xs text-ink/50">Original: {brand.banner}</p>
            {bannerConfirm ? (
              <div className="mt-3 space-y-2">
                <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold leading-relaxed text-red-700 ring-1 ring-red-200">
                  Warning: this replaces the homepage hero banner. Type REPLACE to confirm, then choose the new image.
                </p>
                <input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder="Type REPLACE" className={inputCls} aria-label="Type REPLACE to confirm banner change" />
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-red-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-red-700 disabled:opacity-50">
                  <Upload className="h-4 w-4" /> Choose New Banner
                  <input type="file" accept="image/*" className="hidden" disabled={confirmText.trim().toUpperCase() !== 'REPLACE'} onChange={(e) => onBrandFile('banner', e.target.files?.[0])} />
                </label>
                <button type="button" onClick={() => { setBannerConfirm(false); setConfirmText('') }} className="ml-2 rounded-full px-4 py-2.5 text-sm font-bold text-emerald-deep ring-1 ring-gold/30">Cancel</button>
              </div>
            ) : (
              <button type="button" onClick={() => { setBannerConfirm(true); setLogoConfirm(false); setConfirmText('') }} className="mt-3 rounded-full bg-ivory px-4 py-2.5 text-sm font-bold text-emerald-deep ring-1 ring-gold/30 transition hover:bg-gold/10">
                Replace Banner…
              </button>
            )}
          </div>
        </div>
        {brandNote ? (
          <p className="mt-4 rounded-2xl border border-emerald-forest/25 bg-emerald-forest/5 px-4 py-3 text-sm font-semibold text-emerald-forest" role="status">{brandNote}</p>
        ) : null}
        {brandOverridden ? (
          <Button variant="secondary" className="mt-4" onClick={restoreBrand}>Restore Original Logo &amp; Banner</Button>
        ) : null}
      </section>

      {/* Admins */}
      <section className={cardCls}>
        <h2 className="flex items-center gap-2 font-display text-xl text-emerald-deep">
          <ShieldCheck className="h-5 w-5 text-gold" /> Administrators
        </h2>
        <p className="mt-1 text-sm text-ink/55">Only these accounts can open the admin dashboard. In Supabase mode, also set the role in the database (see /admin/setup).</p>
        <ul className="mt-4 space-y-2">
          {admins.map((a) => (
            <li key={a} className="flex items-center justify-between gap-3 rounded-2xl bg-ivory px-4 py-3 ring-1 ring-gold/20">
              <span className="min-w-0 truncate text-sm font-bold text-emerald-deep">{a}{a === user?.email.toLowerCase() ? ' (you)' : ''}</span>
              <button type="button" onClick={() => removeAdmin(a)} aria-label={`Remove admin ${a}`} className="flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold text-red-600 ring-1 ring-red-200 transition hover:bg-red-50">
                <X className="h-3.5 w-3.5" /> Remove
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex gap-2">
          <input value={newAdmin} onChange={(e) => setNewAdmin(e.target.value)} placeholder="admin@example.com" aria-label="New admin email" className={`${inputCls} flex-1`} />
          <Button onClick={addAdmin}>
            <UserPlus className="h-4 w-4" /> Add Admin
          </Button>
        </div>
        {admins.length === 0 ? (
          <p className="mt-3 flex items-center gap-2 text-sm text-ink/60">
            <Loader2 className="h-4 w-4 animate-spin" /> No administrators yet — use <a href="#/admin/setup" className="font-bold text-gold-dark hover:underline">/admin/setup</a> to create the first one.
          </p>
        ) : null}
      </section>
    </div>
  )
}
