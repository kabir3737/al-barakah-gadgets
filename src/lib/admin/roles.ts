/**
 * Admin roles (Step 7).
 *
 * Real authorization lives in Supabase: the `profiles` table has a
 * `role` column ('admin' | 'customer') and Row Level Security policies
 * (see supabase/migrations/001_admin.sql) enforce it server-side.
 * The frontend check below only decides what to *show* — it never
 * grants access by itself.
 *
 * Demo mode (no Supabase): admins are an email list in localStorage.
 * The first admin is created on the /admin/setup page when no admin
 * exists yet; afterwards only existing admins can add more (Settings
 * → Admins). Supabase projects can also bootstrap via the
 * VITE_ADMIN_EMAILS env list.
 */
import { supabase } from '../supabase'
import type { AuthUser } from '../auth'

const ADMIN_EMAILS_KEY = 'abg-admin-emails'

const envAdminEmails = (): string[] => {
  // import.meta.env exists under Vite; guard it so the module also
  // loads under plain node (tests) where it is undefined.
  const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env
  const raw = env?.VITE_ADMIN_EMAILS ?? ''
  return raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
}

export function getAdminEmails(): string[] {
  try {
    const raw = localStorage.getItem(ADMIN_EMAILS_KEY)
    const stored: unknown = raw ? JSON.parse(raw) : []
    const list = Array.isArray(stored) ? stored.map((e) => String(e).toLowerCase()) : []
    return [...new Set([...envAdminEmails(), ...list])].sort()
  } catch {
    return envAdminEmails()
  }
}

export function hasAnyAdmin(): boolean {
  return getAdminEmails().length > 0
}

function setAdminEmails(emails: string[]): void {
  try {
    localStorage.setItem(ADMIN_EMAILS_KEY, JSON.stringify(emails))
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event('abg-admin-change'))
}

export function addAdminEmail(email: string): string[] {
  const clean = email.trim().toLowerCase()
  if (!clean) return getAdminEmails()
  const next = [...new Set([...getAdminEmails(), clean])].sort()
  setAdminEmails(next.filter((e) => !envAdminEmails().includes(e)))
  return next
}

export function removeAdminEmail(email: string): string[] {
  const clean = email.trim().toLowerCase()
  const next = getAdminEmails().filter((e) => e !== clean)
  setAdminEmails(next.filter((e) => !envAdminEmails().includes(e)))
  return next
}

/** True when the signed-in user is an admin (Supabase role, env list or demo list). */
export async function isAdmin(user: AuthUser | null): Promise<boolean> {
  if (!user) return false
  const email = user.email.trim().toLowerCase()
  if (getAdminEmails().includes(email)) return true
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single()
      if (!error && data && (data as { role?: string }).role === 'admin') return true
    } catch {
      /* profiles table missing — fall through to demo list */
    }
  }
  return false
}
