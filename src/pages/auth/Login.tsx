import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useStore } from '../../store/StoreContext'
import AuthCard from './AuthCard'
import Button from '../../components/ui/Button'
import { usePageMeta } from '../../lib/seo'

const inputCls = (hasError?: boolean) =>
  `w-full rounded-xl border bg-white px-4 py-3 text-sm outline-none transition placeholder:text-ink/35 focus:ring-2 ${
    hasError ? 'border-red-400 focus:border-red-400 focus:ring-red-100' : 'border-emerald-deep/15 focus:border-gold focus:ring-gold/25'
  }`

/** Customer login — /login */
export default function Login() {
  usePageMeta('Sign In', 'Sign in to your Al-Barakah Gadgets account to track orders, manage addresses and your wishlist.')
  const { signIn, user } = useStore()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/account'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (user) {
    return <Navigate to={from} replace />
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    setError(null)
    if (!email.trim() || !password) {
      setError('Please enter your email and password.')
      return
    }
    setBusy(true)
    const result = await signIn(email, password)
    setBusy(false)
    if (result.error) setError(result.error)
    else navigate(from, { replace: true })
  }

  return (
    <AuthCard
      title="Welcome Back"
      subtitle="Sign in to your Al-Barakah Gadgets account."
      footer={<>New here? <Link to="/register" className="font-bold text-gold-dark hover:underline">Create an account</Link></>}
    >
      <form onSubmit={submit} noValidate className="space-y-4">
        {error ? (
          <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700" role="alert">{error}</p>
        ) : null}
        <div>
          <label htmlFor="login-email" className="mb-1.5 block text-sm font-bold text-emerald-deep">Email Address</label>
          <input id="login-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" className={inputCls(!!error)} />
        </div>
        <div>
          <label htmlFor="login-password" className="mb-1.5 block text-sm font-bold text-emerald-deep">Password</label>
          <input id="login-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Your password" autoComplete="current-password" className={inputCls(!!error)} />
        </div>
        <div className="text-right">
          <Link to="/forgot-password" className="text-sm font-semibold text-gold-dark hover:underline">Forgot password?</Link>
        </div>
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy ? (<><Loader2 className="h-4 w-4 animate-spin" /> Signing In…</>) : 'Sign In'}
        </Button>
      </form>
    </AuthCard>
  )
}
