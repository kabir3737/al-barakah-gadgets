import { Loader2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useStore } from '../../store/StoreContext'

/** Route guard — only signed-in customers reach the account area. */
export default function RequireAuth({ children }: { children: ReactNode }) {
  const { user, authLoading } = useStore()
  const location = useLocation()

  if (authLoading) {
    return (
      <main className="flex min-h-[60vh] items-center justify-center bg-ivory">
        <span className="flex items-center gap-2 font-semibold text-emerald-deep">
          <Loader2 className="h-5 w-5 animate-spin text-gold" /> Checking your session…
        </span>
      </main>
    )
  }
  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />
  }
  return <>{children}</>
}
