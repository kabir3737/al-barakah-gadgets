import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { brand } from '../../styles/tokens'
import { isDemoAuth } from '../../lib/auth'

/** Centred card shell for the sign-in / sign-up / password pages. */
export default function AuthCard({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <main className="bg-ivory py-14">
      <div className="mx-auto max-w-md px-4 sm:px-6">
        <div className="rounded-3xl border border-gold/25 bg-white p-7 shadow-card sm:p-9">
          <Link to="/" className="mx-auto flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl bg-white ring-1 ring-gold/30">
            <img src={brand.logo} alt="Al-Barakah Gadgets logo" width={1254} height={1254} className="h-14 w-14 object-contain" />
          </Link>
          <h1 className="mt-5 text-center font-display text-2xl text-emerald-deep sm:text-3xl">{title}</h1>
          <p className="mt-1.5 text-center text-sm text-ink/60">{subtitle}</p>
          {isDemoAuth ? (
            <p className="mt-4 rounded-2xl bg-ivory px-4 py-2.5 text-center text-xs leading-relaxed text-ink/60 ring-1 ring-gold/25">
              Demo mode — accounts are stored only in this browser. Connect Supabase for real customer accounts.
            </p>
          ) : null}
          <div className="mt-6">{children}</div>
          {footer ? <div className="mt-6 border-t border-gold/15 pt-5 text-center text-sm text-ink/60">{footer}</div> : null}
        </div>
      </div>
    </main>
  )
}
