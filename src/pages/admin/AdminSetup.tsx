import { useState } from 'react'
import { ShieldCheck } from 'lucide-react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { addAdminEmail, hasAnyAdmin } from '../../lib/admin/roles'
import { isSupabaseConfigured } from '../../lib/supabase'
import { useStore } from '../../store/StoreContext'
import Button from '../../components/ui/Button'
import { usePageMeta } from '../../lib/seo'

/**
 * First-admin setup — /admin/setup.
 * Only usable while no admin exists. Afterwards only existing admins
 * can add more (Admin → Settings → Admins). In Supabase mode the
 * role must also be set in the database — the SQL is shown here.
 */
export default function AdminSetup() {
  usePageMeta('Set Up the First Admin', 'Set up the first administrator for the Al-Barakah Gadgets store.')
  const { user, showToast } = useStore()
  const navigate = useNavigate()
  const [done, setDone] = useState(false)
  const adminExists = hasAnyAdmin()

  if (adminExists) {
    return <Navigate to="/admin" replace />
  }
  if (!user) {
    return (
      <main className="bg-ivory py-20">
        <div className="mx-auto max-w-lg px-4 text-center sm:px-6">
          <h1 className="font-display text-3xl text-emerald-deep">Set Up the First Admin</h1>
          <p className="mt-3 text-ink/65">Sign in first — the signed-in account becomes the store&apos;s first administrator.</p>
          <div className="mt-6 flex justify-center gap-3">
            <Link to="/login" className="rounded-full bg-emerald-forest px-6 py-3 text-sm font-bold text-white transition hover:bg-emerald-deep">Sign In</Link>
            <Link to="/register" className="rounded-full border-2 border-emerald-deep/15 px-6 py-3 text-sm font-bold text-emerald-deep transition hover:border-gold">Create Account</Link>
          </div>
        </div>
      </main>
    )
  }

  const makeAdmin = () => {
    addAdminEmail(user.email)
    setDone(true)
    showToast(`${user.name} is now an administrator`)
    setTimeout(() => navigate('/admin'), 800)
  }

  return (
    <main className="bg-ivory py-16">
      <div className="mx-auto max-w-xl px-4 sm:px-6">
        <div className="rounded-3xl border border-gold/25 bg-white p-7 shadow-card sm:p-9">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-forest text-gold-light ring-1 ring-gold/40">
            <ShieldCheck className="h-8 w-8" />
          </span>
          <h1 className="mt-5 text-center font-display text-3xl text-emerald-deep">Set Up the First Admin</h1>
          <p className="mt-2 text-center text-sm leading-relaxed text-ink/65">
            No administrator exists yet. The account <strong className="text-emerald-deep">{user.email}</strong> will
            become the store&apos;s first administrator and can then add more admins from Settings.
          </p>
          {done ? (
            <p className="mt-6 rounded-2xl border border-emerald-forest/25 bg-emerald-forest/5 px-5 py-4 text-center text-sm font-bold text-emerald-forest" role="status">
              Done — opening the admin dashboard…
            </p>
          ) : (
            <Button size="lg" className="mt-6 w-full" onClick={makeAdmin}>
              Make Me the First Admin
            </Button>
          )}
          {isSupabaseConfigured ? (
            <div className="mt-6 rounded-2xl bg-ivory px-5 py-4 text-xs leading-relaxed text-ink/65 ring-1 ring-gold/25">
              <p className="font-bold text-emerald-deep">Supabase is connected — also set the role in the database:</p>
              <code className="mt-2 block break-all rounded-lg bg-white px-3 py-2 font-mono text-[11px] ring-1 ring-gold/30">
                update public.profiles set role = &apos;admin&apos; where email = &apos;{user.email}&apos;;
              </code>
              <p className="mt-2">Run this in Supabase → SQL Editor after the migration. Row Level Security enforces the role server-side.</p>
            </div>
          ) : (
            <p className="mt-6 rounded-2xl bg-ivory px-5 py-4 text-center text-xs leading-relaxed text-ink/60 ring-1 ring-gold/25">
              Demo mode — this admin list lives in this browser only. Connect Supabase (see README) for server-side admin roles with Row Level Security.
            </p>
          )}
        </div>
      </div>
    </main>
  )
}
