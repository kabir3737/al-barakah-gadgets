import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { isValidBdPhone } from '../../lib/validation'
import { useStore } from '../../store/StoreContext'
import Button from '../../components/ui/Button'
import { usePageMeta } from '../../lib/seo'

/** My Profile — /account/profile */
export default function AccountProfile() {
  usePageMeta('My Profile', 'Manage your Al-Barakah Gadgets profile — name, email and phone.')
  const { user, updateProfileData, showToast } = useStore()
  const [name, setName] = useState(user?.name ?? '')
  const [phone, setPhone] = useState(user?.phone ?? '')
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setName(user?.name ?? '')
    setPhone(user?.phone ?? '')
  }, [user])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    if (name.trim().length < 3) {
      setError('Please enter your full name.')
      return
    }
    if (!isValidBdPhone(phone)) {
      setError('Enter a valid Bangladeshi mobile number (e.g. 01712-345678).')
      return
    }
    setBusy(true)
    const result = await updateProfileData({ name, phone })
    setBusy(false)
    if (result.error) setError(result.error)
    else {
      setError(null)
      setSaved(true)
      showToast('Profile updated')
      setTimeout(() => setSaved(false), 3000)
    }
  }

  const memberSince = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
    : '—'

  return (
    <div className="rounded-3xl border border-gold/25 bg-white p-6 shadow-card sm:p-8">
      <h2 className="font-display text-2xl text-emerald-deep">My Profile</h2>
      <p className="mt-1 text-sm text-ink/60">Your personal details. Only you can see them.</p>

      <form onSubmit={submit} noValidate className="mt-6 space-y-5">
        {error ? (
          <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700" role="alert">{error}</p>
        ) : null}
        {saved ? (
          <p className="rounded-2xl border border-emerald-forest/25 bg-emerald-forest/5 px-4 py-3 text-sm font-semibold text-emerald-forest" role="status">
            Profile saved successfully.
          </p>
        ) : null}
        <div>
          <label htmlFor="profile-name" className="mb-1.5 block text-sm font-bold text-emerald-deep">Full Name</label>
          <input id="profile-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className="w-full rounded-xl border border-emerald-deep/15 bg-white px-4 py-3 text-sm outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/25" />
        </div>
        <div>
          <label htmlFor="profile-email" className="mb-1.5 block text-sm font-bold text-emerald-deep">Email Address</label>
          <input id="profile-email" value={user?.email ?? ''} disabled className="w-full cursor-not-allowed rounded-xl border border-emerald-deep/10 bg-ivory px-4 py-3 text-sm text-ink/55 outline-none" />
          <p className="mt-1 text-xs text-ink/50">Email cannot be changed — it identifies your account and orders.</p>
        </div>
        <div>
          <label htmlFor="profile-phone" className="mb-1.5 block text-sm font-bold text-emerald-deep">Phone Number</label>
          <input id="profile-phone" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" inputMode="tel" className="w-full rounded-xl border border-emerald-deep/15 bg-white px-4 py-3 text-sm outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/25" />
        </div>
        <div className="rounded-2xl bg-ivory px-4 py-3 text-sm text-ink/65 ring-1 ring-gold/20">
          Member since: <strong className="text-emerald-deep">{memberSince}</strong>
        </div>
        <Button type="submit" size="lg" disabled={busy}>
          {busy ? (<><Loader2 className="h-4 w-4 animate-spin" /> Saving…</>) : 'Save Changes'}
        </Button>
      </form>
    </div>
  )
}
