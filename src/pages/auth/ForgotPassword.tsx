import { useState } from 'react'
import { CheckCircle2, Copy, Loader2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { isDemoAuth, requestPasswordReset } from '../../lib/auth'
import { isValidEmail } from '../../lib/validation'
import { useStore } from '../../store/StoreContext'
import AuthCard from './AuthCard'
import Button from '../../components/ui/Button'
import { usePageMeta } from '../../lib/seo'

/** Forgot password — /forgot-password */
export default function ForgotPassword() {
  usePageMeta('Forgot Password', 'Reset your Al-Barakah Gadgets account password.')
  const { showToast } = useStore()
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const [demoLink, setDemoLink] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    if (!isValidEmail(email)) {
      setError('Enter a valid email address.')
      return
    }
    setBusy(true)
    const result = await requestPasswordReset(email)
    setBusy(false)
    setSent(true)
    setDemoLink(result.demoResetLink ?? null)
    setError(null)
  }

  return (
    <AuthCard
      title="Forgot Password?"
      subtitle="Enter your account email and we will send you a reset link."
      footer={<>Remembered it? <Link to="/login" className="font-bold text-gold-dark hover:underline">Back to Sign In</Link></>}
    >
      {sent ? (
        <div className="space-y-4">
          <div className="flex items-start gap-3 rounded-2xl border border-emerald-forest/25 bg-emerald-forest/5 px-5 py-4">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-forest" />
            <p className="text-sm leading-relaxed text-emerald-deep">
              If an account exists for <strong>{email}</strong>, a password reset link has been sent. Please check your inbox (and spam folder).
            </p>
          </div>
          {isDemoAuth && demoLink ? (
            <div className="rounded-2xl border border-gold/40 bg-gold/10 px-5 py-4">
              <p className="text-sm font-bold text-emerald-deep">Demo mode — no email is sent.</p>
              <p className="mt-1 text-xs leading-relaxed text-ink/65">
                Use this reset link instead (it expires in 1 hour):
              </p>
              <div className="mt-3 flex items-center gap-2">
                <code className="min-w-0 flex-1 break-all rounded-lg bg-white px-3 py-2 text-xs text-emerald-deep ring-1 ring-gold/30">{demoLink}</code>
                <button
                  type="button"
                  onClick={() => { navigator.clipboard?.writeText(demoLink).catch(() => undefined); showToast('Reset link copied') }}
                  aria-label="Copy reset link"
                  className="shrink-0 rounded-full bg-gold p-2.5 text-emerald-deep transition hover:bg-gold-dark hover:text-white"
                >
                  <Copy className="h-4 w-4" />
                </button>
              </div>
              <Link to={demoLink.replace(window.location.origin, '')} className="mt-3 inline-block text-sm font-bold text-gold-dark hover:underline">
                Open the reset link →
              </Link>
            </div>
          ) : null}
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4">
          {error ? (
            <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700" role="alert">{error}</p>
          ) : null}
          <div>
            <label htmlFor="forgot-email" className="mb-1.5 block text-sm font-bold text-emerald-deep">Email Address</label>
            <input id="forgot-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" className="w-full rounded-xl border border-emerald-deep/15 bg-white px-4 py-3 text-sm outline-none transition placeholder:text-ink/35 focus:border-gold focus:ring-2 focus:ring-gold/25" />
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {busy ? (<><Loader2 className="h-4 w-4 animate-spin" /> Sending…</>) : 'Send Reset Link'}
          </Button>
        </form>
      )}
    </AuthCard>
  )
}
