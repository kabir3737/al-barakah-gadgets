import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useStore } from '../../store/StoreContext'
import { isValidBdPhone, isValidEmail } from '../../lib/validation'
import AuthCard from './AuthCard'
import Button from '../../components/ui/Button'
import { usePageMeta } from '../../lib/seo'

const inputCls = (hasError?: boolean) =>
  `w-full rounded-xl border bg-white px-4 py-3 text-sm outline-none transition placeholder:text-ink/35 focus:ring-2 ${
    hasError ? 'border-red-400 focus:border-red-400 focus:ring-red-100' : 'border-emerald-deep/15 focus:border-gold focus:ring-gold/25'
  }`

/** Customer registration — /register */
export default function Register() {
  usePageMeta('Create Account', 'Create your Al-Barakah Gadgets account — faster checkout, order tracking and saved addresses.')
  const { signUp, user } = useStore()
  const navigate = useNavigate()
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirm: '' })
  const [errors, setErrors] = useState<Partial<Record<keyof typeof form, string>>>({})
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (user) {
    return <Navigate to="/account" replace />
  }

  const set = (key: keyof typeof form, value: string) => {
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((e) => ({ ...e, [key]: undefined }))
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (busy) return
    const errs: Partial<Record<keyof typeof form, string>> = {}
    if (form.name.trim().length < 3) errs.name = 'Please enter your full name.'
    if (!isValidEmail(form.email)) errs.email = 'Enter a valid email address.'
    if (!isValidBdPhone(form.phone)) errs.phone = 'Enter a valid Bangladeshi mobile number (e.g. 01712-345678).'
    if (form.password.length < 8) errs.password = 'Password must be at least 8 characters.'
    if (form.confirm !== form.password) errs.confirm = 'Passwords do not match.'
    setErrors(errs)
    if (Object.keys(errs).length > 0) return
    setBusy(true)
    const result = await signUp({ name: form.name, email: form.email, phone: form.phone, password: form.password })
    setBusy(false)
    if (result.error) setErrors({ email: result.error })
    else if (result.info) setNotice(result.info)
    else navigate('/account', { replace: true })
  }

  return (
    <AuthCard
      title="Create Your Account"
      subtitle="Join Al-Barakah Gadgets to track orders and shop faster."
      footer={<>Already have an account? <Link to="/login" className="font-bold text-gold-dark hover:underline">Sign in</Link></>}
    >
      {notice ? (
        <div className="rounded-2xl border border-emerald-forest/25 bg-emerald-forest/5 px-5 py-4 text-sm leading-relaxed text-emerald-deep" role="status">
          <p className="font-bold">Almost done!</p>
          <p className="mt-1">{notice}</p>
          <Link to="/login" className="mt-3 inline-block font-bold text-gold-dark hover:underline">Go to Sign In →</Link>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4">
          <div>
            <label htmlFor="reg-name" className="mb-1.5 block text-sm font-bold text-emerald-deep">Full Name <span className="text-gold-dark">*</span></label>
            <input id="reg-name" value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Tanvir Hasan" autoComplete="name" className={inputCls(!!errors.name)} />
            {errors.name ? <p className="mt-1 text-xs font-semibold text-red-600" role="alert">{errors.name}</p> : null}
          </div>
          <div>
            <label htmlFor="reg-email" className="mb-1.5 block text-sm font-bold text-emerald-deep">Email Address <span className="text-gold-dark">*</span></label>
            <input id="reg-email" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="you@example.com" autoComplete="email" className={inputCls(!!errors.email)} />
            {errors.email ? <p className="mt-1 text-xs font-semibold text-red-600" role="alert">{errors.email}</p> : null}
          </div>
          <div>
            <label htmlFor="reg-phone" className="mb-1.5 block text-sm font-bold text-emerald-deep">Phone Number <span className="text-gold-dark">*</span></label>
            <input id="reg-phone" value={form.phone} onChange={(e) => set('phone', e.target.value)} placeholder="01712-345678" autoComplete="tel" inputMode="tel" className={inputCls(!!errors.phone)} />
            {errors.phone ? <p className="mt-1 text-xs font-semibold text-red-600" role="alert">{errors.phone}</p> : null}
          </div>
          <div>
            <label htmlFor="reg-password" className="mb-1.5 block text-sm font-bold text-emerald-deep">Password <span className="text-gold-dark">*</span></label>
            <input id="reg-password" type="password" value={form.password} onChange={(e) => set('password', e.target.value)} placeholder="At least 8 characters" autoComplete="new-password" className={inputCls(!!errors.password)} />
            {errors.password ? <p className="mt-1 text-xs font-semibold text-red-600" role="alert">{errors.password}</p> : null}
          </div>
          <div>
            <label htmlFor="reg-confirm" className="mb-1.5 block text-sm font-bold text-emerald-deep">Confirm Password <span className="text-gold-dark">*</span></label>
            <input id="reg-confirm" type="password" value={form.confirm} onChange={(e) => set('confirm', e.target.value)} placeholder="Repeat your password" autoComplete="new-password" className={inputCls(!!errors.confirm)} />
            {errors.confirm ? <p className="mt-1 text-xs font-semibold text-red-600" role="alert">{errors.confirm}</p> : null}
          </div>
          <Button type="submit" size="lg" className="w-full" disabled={busy}>
            {busy ? (<><Loader2 className="h-4 w-4 animate-spin" /> Creating Account…</>) : 'Create Account'}
          </Button>
          <p className="text-center text-xs leading-relaxed text-ink/50">
            By creating an account you agree to our delivery and return policy. Your details stay private to your account.
          </p>
        </form>
      )}
    </AuthCard>
  )
}
