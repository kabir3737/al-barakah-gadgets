import { useEffect, useState } from 'react'
import { CheckCircle2, Loader2 } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { getSessionUser, isDemoAuth, resetPasswordWithSession, resetPasswordWithToken, validateResetToken } from '../../lib/auth'
import AuthCard from './AuthCard'
import Button from '../../components/ui/Button'
import { usePageMeta } from '../../lib/seo'

/** Reset password — /reset-password
 * Demo mode: validates the ?token= from the forgot-password page.
 * Supabase mode: the reset email links back with a recovery session,
 * which Supabase detects automatically — then the new password is set
 * on that session. */
export default function ResetPassword() {
  usePageMeta('Reset Password', 'Choose a new password for your Al-Barakah Gadgets account.')
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''
  const [checking, setChecking] = useState(true)
  const [linkOk, setLinkOk] = useState(false)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      if (isDemoAuth) {
        setLinkOk(token ? validateResetToken(token).valid : false)
      } else {
        // Supabase recovery link: a session is created from the URL hash.
        const user = await getSessionUser()
        setLinkOk(Boolean(user))
      }
      if (!cancelled) setChecking(false)
    })()
    return () => { cancelled = true }
  }, [token])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    if (confirm !== password) {
      setError('Passwords do not match.')
      return
    }
    setBusy(true)
    const result = isDemoAuth
      ? await resetPasswordWithToken(token, password)
      : await resetPasswordWithSession(password)
    setBusy(false)
    if (result.error) setError(result.error)
    else setDone(true)
  }

  return (
    <AuthCard
      title="Reset Your Password"
      subtitle="Choose a new password for your account."
      footer={<>Back to <Link to="/login" className="font-bold text-gold-dark hover:underline">Sign In</Link></>}
    >
      {checking ? (
        <p className="flex items-center justify-center gap-2 py-6 text-sm font-semibold text-emerald-deep">
          <Loader2 className="h-5 w-5 animate-spin text-gold" /> Checking your reset link…
        </p>
      ) : done ? (
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-forest/25 bg-emerald-forest/5 px-5 py-4">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-forest" />
          <div>
            <p className="text-sm font-bold text-emerald-deep">Your password has been reset.</p>
            <p className="mt-1 text-sm text-ink/65">You can now sign in with your new password.</p>
            <Link to="/login" className="mt-3 inline-block font-bold text-gold-dark hover:underline">Sign In →</Link>
          </div>
        </div>
      ) : !linkOk ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm leading-relaxed text-red-700" role="alert">
          <p className="font-bold">This reset link is invalid or has expired.</p>
          <p className="mt-1">Reset links expire after 1 hour and can only be used once.</p>
          <Link to="/forgot-password" className="mt-3 inline-block font-bold text-gold-dark hover:underline">Request a new reset link →</Link>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4">
          {error ? (
            <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700" role="alert">{error}</p>
          ) : null}
          <div>
            <label htmlFor="reset-password" className="mb-1.5 block text-sm font-bold text-emerald-deep">New Password</label>
            <input id="reset-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" autoComplete="new-password" className="w-full rounded-xl border border-emerald-deep/15 bg-white px-4 py-3 text-sm outline-none transition placeholder:text-ink/35 focus:border-gold focus:ring-2 focus:ring-gold/25" />
          </div>
          <div>
            <label htmlFor="reset-confirm" className="mb-1.5 block text-sm font-bold text-emerald-deep">Confirm New Password</label>
            <input id="reset-confirm" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Repeat your new password" autoComplete="new-password" className="w-full rounded-xl border border-emerald-deep/15 bg-white px-4 py-3 text-sm outline-none transition placeholder:text-ink/35 focus:border-gold focus:ring-2 focus:ring-gold/25" />
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {busy ? (<><Loader2 className="h-4 w-4 animate-spin" /> Resetting…</>) : 'Reset Password'}
          </Button>
        </form>
      )}
    </AuthCard>
  )
}
