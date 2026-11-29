/**
 * Unified authentication (Step 6).
 *
 * When Supabase is connected (VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY
 * in .env) every function below talks to Supabase Auth — real accounts,
 * real sessions, real password-reset emails.
 *
 * Until then the app runs in clearly-labelled DEMO mode: accounts live
 * in localStorage with SHA-256 password hashes (never plaintext) and a
 * 7-day session. Demo mode exists so every account page can be tried
 * end-to-end today; it is not a substitute for Supabase in production.
 */
import type { User as SupabaseUser } from '@supabase/supabase-js'
import { isSupabaseConfigured, supabase } from './supabase'

export interface AuthUser {
  id: string
  name: string
  email: string
  phone: string
  createdAt?: string
}

export interface AuthResult {
  user?: AuthUser
  /** Human-readable error to show on the form. */
  error?: string
  /** Non-error notice (e.g. "check your email to confirm"). */
  info?: string
}

export interface SignUpData {
  name: string
  email: string
  phone: string
  password: string
}

export const isDemoAuth = !isSupabaseConfigured

/* ------------------------------------------------------------------ */
/* Supabase mapping                                                   */
/* ------------------------------------------------------------------ */

function mapSupabaseUser(u: SupabaseUser): AuthUser {
  return {
    id: u.id,
    name: (u.user_metadata?.full_name as string) || u.email?.split('@')[0] || 'Customer',
    email: u.email ?? '',
    phone: (u.user_metadata?.phone as string) || '',
    createdAt: u.created_at,
  }
}

/* ------------------------------------------------------------------ */
/* Demo-mode storage                                                  */
/* ------------------------------------------------------------------ */

interface DemoUser {
  id: string
  name: string
  email: string
  phone: string
  passwordHash: string
  createdAt: string
}

export type { DemoUser }

interface DemoSession {
  user: AuthUser
  expiresAt: number
}

interface DemoReset {
  email: string
  token: string
  expiresAt: number
  used: boolean
}

const USERS_KEY = 'abg-demo-users'
const SESSION_KEY = 'abg-auth-session'
const RESETS_KEY = 'abg-demo-resets'
const SESSION_DAYS = 7

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* storage unavailable */
  }
}

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

function randomToken(): string {
  const bytes = new Uint8Array(24)
  crypto.getRandomValues(bytes)
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')
}

function demoUsers(): DemoUser[] {
  return readJson<DemoUser[]>(USERS_KEY, [])
}

/** Demo accounts, for the admin customer list (demo mode only). */
export function listDemoUsers(): DemoUser[] {
  return demoUsers()
}

function saveDemoUser(user: DemoUser): void {
  const users = demoUsers()
  const i = users.findIndex((u) => u.id === user.id)
  if (i >= 0) users[i] = user
  else users.push(user)
  writeJson(USERS_KEY, users)
}

function demoSessionUser(): AuthUser | null {
  const session = readJson<DemoSession | null>(SESSION_KEY, null)
  if (!session || session.expiresAt < Date.now()) return null
  return session.user
}

function setDemoSession(user: AuthUser): void {
  writeJson(SESSION_KEY, {
    user,
    expiresAt: Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000,
  } satisfies DemoSession)
  window.dispatchEvent(new Event('abg-auth-change'))
}

function clearDemoSession(): void {
  try {
    localStorage.removeItem(SESSION_KEY)
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event('abg-auth-change'))
}

function friendlySupabaseError(message: string): string {
  if (/invalid login credentials/i.test(message)) return 'Incorrect email or password.'
  if (/user already registered/i.test(message)) return 'An account with this email already exists. Try signing in instead.'
  if (/email.*confirm/i.test(message)) return 'Please confirm your email first — check your inbox for the confirmation link.'
  return message || 'Something went wrong. Please try again.'
}

/* ------------------------------------------------------------------ */
/* Session                                                             */
/* ------------------------------------------------------------------ */

export async function getSessionUser(): Promise<AuthUser | null> {
  if (supabase) {
    const { data } = await supabase.auth.getSession()
    return data.session?.user ? mapSupabaseUser(data.session.user) : null
  }
  return demoSessionUser()
}

/** Subscribes to auth changes (sign in / out, session expiry, recovery). */
export function onAuthChange(cb: (user: AuthUser | null) => void): () => void {
  if (supabase) {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      cb(session?.user ? mapSupabaseUser(session.user) : null)
    })
    return () => data.subscription.unsubscribe()
  }
  const handler = () => cb(demoSessionUser())
  window.addEventListener('abg-auth-change', handler)
  return () => window.removeEventListener('abg-auth-change', handler)
}

/* ------------------------------------------------------------------ */
/* Sign up / sign in / sign out                                        */
/* ------------------------------------------------------------------ */

export async function signUp(data: SignUpData): Promise<AuthResult> {
  if (data.password.length < 8) return { error: 'Password must be at least 8 characters.' }
  const email = data.email.trim().toLowerCase()
  if (supabase) {
    const { data: res, error } = await supabase.auth.signUp({
      email,
      password: data.password,
      options: { data: { full_name: data.name.trim(), phone: data.phone.trim() } },
    })
    if (error) return { error: friendlySupabaseError(error.message) }
    if (res.user && !res.session) {
      return { info: 'We sent a confirmation email to ' + email + '. Please confirm your account, then sign in.' }
    }
    return res.user ? { user: mapSupabaseUser(res.user) } : { error: 'Could not create the account. Please try again.' }
  }
  if (demoUsers().some((u) => u.email === email)) {
    return { error: 'An account with this email already exists. Try signing in instead.' }
  }
  const user: DemoUser = {
    id: `demo-${Date.now().toString(36)}`,
    name: data.name.trim(),
    email,
    phone: data.phone.trim(),
    passwordHash: await sha256(data.password),
    createdAt: new Date().toISOString(),
  }
  saveDemoUser(user)
  const authUser: AuthUser = { id: user.id, name: user.name, email: user.email, phone: user.phone, createdAt: user.createdAt }
  setDemoSession(authUser)
  return { user: authUser }
}

export async function signIn(email: string, password: string): Promise<AuthResult> {
  const cleanEmail = email.trim().toLowerCase()
  if (supabase) {
    const { data, error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password })
    if (error) return { error: friendlySupabaseError(error.message) }
    return data.user ? { user: mapSupabaseUser(data.user) } : { error: 'Incorrect email or password.' }
  }
  const user = demoUsers().find((u) => u.email === cleanEmail)
  if (!user) return { error: 'Incorrect email or password.' }
  if ((await sha256(password)) !== user.passwordHash) return { error: 'Incorrect email or password.' }
  const authUser: AuthUser = { id: user.id, name: user.name, email: user.email, phone: user.phone, createdAt: user.createdAt }
  setDemoSession(authUser)
  return { user: authUser }
}

export async function signOut(): Promise<void> {
  if (supabase) {
    await supabase.auth.signOut()
    return
  }
  clearDemoSession()
}

/* ------------------------------------------------------------------ */
/* Profile + password                                                  */
/* ------------------------------------------------------------------ */

export async function updateProfile(data: { name: string; phone: string }): Promise<AuthResult> {
  const name = data.name.trim()
  const phone = data.phone.trim()
  if (supabase) {
    const { data: res, error } = await supabase.auth.updateUser({ data: { full_name: name, phone } })
    if (error) return { error: friendlySupabaseError(error.message) }
    return res.user ? { user: mapSupabaseUser(res.user) } : { error: 'Could not update your profile.' }
  }
  const current = demoSessionUser()
  if (!current) return { error: 'You are not signed in.' }
  const user = demoUsers().find((u) => u.id === current.id)
  if (!user) return { error: 'Account not found.' }
  user.name = name
  user.phone = phone
  saveDemoUser(user)
  const authUser: AuthUser = { ...current, name, phone }
  setDemoSession(authUser)
  return { user: authUser }
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<AuthResult> {
  if (newPassword.length < 8) return { error: 'Password must be at least 8 characters.' }
  if (supabase) {
    const { data: session } = await supabase.auth.getSession()
    const email = session.session?.user.email
    if (!email) return { error: 'You are not signed in.' }
    const { error: verifyError } = await supabase.auth.signInWithPassword({ email, password: currentPassword })
    if (verifyError) return { error: 'Current password is incorrect.' }
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    if (error) return { error: friendlySupabaseError(error.message) }
    return {}
  }
  const current = demoSessionUser()
  if (!current) return { error: 'You are not signed in.' }
  const user = demoUsers().find((u) => u.id === current.id)
  if (!user) return { error: 'Account not found.' }
  if ((await sha256(currentPassword)) !== user.passwordHash) return { error: 'Current password is incorrect.' }
  user.passwordHash = await sha256(newPassword)
  saveDemoUser(user)
  return {}
}

/* ------------------------------------------------------------------ */
/* Forgot / reset password                                             */
/* ------------------------------------------------------------------ */

export async function requestPasswordReset(email: string): Promise<{ ok: boolean; demoResetLink?: string }> {
  const cleanEmail = email.trim().toLowerCase()
  if (supabase) {
    await supabase.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo: `${window.location.origin}/#/reset-password`,
    })
    return { ok: true }
  }
  const user = demoUsers().find((u) => u.email === cleanEmail)
  if (!user) return { ok: true } // don't reveal whether the email exists
  const token = randomToken()
  const resets = readJson<DemoReset[]>(RESETS_KEY, [])
  resets.push({ email: cleanEmail, token, expiresAt: Date.now() + 60 * 60 * 1000, used: false })
  writeJson(RESETS_KEY, resets)
  return { ok: true, demoResetLink: `${window.location.origin}/#/reset-password?token=${token}` }
}

export function validateResetToken(token: string): { valid: boolean; email?: string } {
  const reset = readJson<DemoReset[]>(RESETS_KEY, []).find((r) => r.token === token)
  if (!reset || reset.used || reset.expiresAt < Date.now()) return { valid: false }
  return { valid: true, email: reset.email }
}

export async function resetPasswordWithToken(token: string, newPassword: string): Promise<AuthResult> {
  if (newPassword.length < 8) return { error: 'Password must be at least 8 characters.' }
  const check = validateResetToken(token)
  if (!check.valid || !check.email) return { error: 'This reset link is invalid or has expired. Please request a new one.' }
  const user = demoUsers().find((u) => u.email === check.email)
  if (!user) return { error: 'Account not found.' }
  user.passwordHash = await sha256(newPassword)
  saveDemoUser(user)
  const resets = readJson<DemoReset[]>(RESETS_KEY, []).map((r) =>
    r.token === token ? { ...r, used: true } : r,
  )
  writeJson(RESETS_KEY, resets)
  return {}
}

/** Supabase recovery flow: the reset email links back with a session — set the new password on it. */
export async function resetPasswordWithSession(newPassword: string): Promise<AuthResult> {
  if (!supabase) return { error: 'Reset links work through Supabase when it is connected.' }
  const { error } = await supabase.auth.updateUser({ password: newPassword })
  if (error) return { error: friendlySupabaseError(error.message) }
  return {}
}
