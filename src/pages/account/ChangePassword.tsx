import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { changePassword } from '../../lib/auth'
import { useStore } from '../../store/StoreContext'
import Button from '../../components/ui/Button'
import { usePageMeta } from '../../lib/seo'

const inputCls = 'w-full rounded-xl border border-emerald-deep/15 bg-white px-4 py-3 text-sm outline-none transition placeholder:text-ink/35 focus:border-gold focus:ring-2 focus:ring-gold/25'

/** Change Password — /account/change-password */
export default function ChangePassword() {
  usePageMeta('Change Password', 'Change your Al-Barakah Gadgets account password.')
  const { showToast } = useStore()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    if (!current) { setError('Please enter your current password.'); return }
    if (next.length < 8) { setError('New password must be at least 8 characters.'); return }
    if (next === current) { setError('New password must be different from the current one.'); return }
    if (confirm !== next) { setError('New passwords do not match.'); return }
    setBusy(true)
    const result = await changePassword(current, next)
    setBusy(false)
    if (result.error) setError(result.error)
    else {
      setError(null)
      setDone(true)
      setCurrent('')
      setNext('')
      setConfirm('')
      showToast('Password changed')
    }
  }

  return (
    <div className="rounded-3xl border border-gold/25 bg-white p-6 shadow-card sm:p-8">
      <h2 className="font-display text-2xl text-emerald-deep">Change Password</h2>
      <p className="mt-1 text-sm text-ink/60">Choose a strong password you don&apos;t use anywhere else.</p>
      <form onSubmit={submit} noValidate className="mt-6 max-w-lg space-y-5">
        {error ? (
          <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700" role="alert">{error}</p>
        ) : null}
        {done ? (
          <p className="rounded-2xl border border-emerald-forest/25 bg-emerald-forest/5 px-4 py-3 text-sm font-semibold text-emerald-forest" role="status">
            Your password has been changed. You stay signed in on this device.
          </p>
        ) : null}
        <div>
          <label htmlFor="pw-current" className="mb-1.5 block text-sm font-bold text-emerald-deep">Current Password</label>
          <input id="pw-current" type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" className={inputCls} />
        </div>
        <div>
          <label htmlFor="pw-new" className="mb-1.5 block text-sm font-bold text-emerald-deep">New Password</label>
          <input id="pw-new" type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" placeholder="At least 8 characters" className={inputCls} />
        </div>
        <div>
          <label htmlFor="pw-confirm" className="mb-1.5 block text-sm font-bold text-emerald-deep">Confirm New Password</label>
          <input id="pw-confirm" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" className={inputCls} />
        </div>
        <Button type="submit" size="lg" disabled={busy}>
          {busy ? (<><Loader2 className="h-4 w-4 animate-spin" /> Changing…</>) : 'Change Password'}
        </Button>
      </form>
    </div>
  )
}
