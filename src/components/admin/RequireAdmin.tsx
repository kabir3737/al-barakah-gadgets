import { useEffect, useState, type ReactNode } from 'react'
import { Loader2, ShieldAlert } from 'lucide-react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { hasAnyAdmin, isAdmin } from '../../lib/admin/roles'
import { useStore } from '../../store/StoreContext'

/**
 * Admin guard — only authorized administrators reach /admin.
 *
 * This decides what to *show*. Real enforcement is server-side:
 * Supabase Row Level Security (supabase/migrations/001_admin.sql)
 * rejects non-admin writes even if this check is bypassed.
 */
export default function RequireAdmin({ children }: { children: ReactNode }) {
  const { user, authLoading } = useStore()
  const location = useLocation()
  const [admin, setAdmin] = useState<boolean | null>(null)

  useEffect(() => {
    let cancelled = false
    if (!user) {
      setAdmin(false)
      return
    }
    isAdmin(user).then((v) => { if (!cancelled) setAdmin(v) })
    return () => { cancelled = true }
  }, [user])

  if (authLoading || admin === null) {
    return (
      <main className="flex min-h-[60vh] items-center justify-center bg-ivory">
        <span className="flex items-center gap-2 font-semibold text-emerald-deep">
          <Loader2 className="h-5 w-5 animate-spin text-gold" /> Checking admin access…
        </span>
      </main>
    )
  }
  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />
  }
  if (!admin) {
    return (
      <main className="bg-ivory py-20">
        <div className="mx-auto max-w-lg px-4 text-center sm:px-6">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-white text-gold ring-1 ring-gold/30">
            <ShieldAlert className="h-8 w-8" />
          </span>
          <h1 className="mt-5 font-display text-3xl text-emerald-deep">Admin Access Only</h1>
          <p className="mt-2 text-ink/65">
            This area is only for authorized administrators of Al-Barakah Gadgets. Your account ({user.email}) does not have admin access.
          </p>
          {!hasAnyAdmin() ? (
            <p className="mt-4 rounded-2xl border border-gold/40 bg-gold/10 px-5 py-4 text-sm leading-relaxed text-emerald-deep">
              No administrator exists yet. Set up the first admin account to open the dashboard.
            </p>
          ) : null}
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {!hasAnyAdmin() ? (
              <Link to="/admin/setup" className="rounded-full bg-emerald-forest px-6 py-3 text-sm font-bold text-white transition hover:bg-emerald-deep">
                Set Up First Admin
              </Link>
            ) : null}
            <Link to="/" className="rounded-full border-2 border-emerald-deep/15 px-6 py-3 text-sm font-bold text-emerald-deep transition hover:border-gold">
              Back to Store
            </Link>
          </div>
        </div>
      </main>
    )
  }
  return <>{children}</>
}
