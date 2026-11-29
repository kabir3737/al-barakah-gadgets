import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/**
 * Supabase client (Step 6 — real Auth is wired up).
 *
 * How it works:
 * 1. Copy `.env.example` to `.env` and add your project URL + anon key.
 * 2. In Supabase: Authentication → Providers → enable Email, and set
 *    the Site URL to your GitHub Pages URL.
 * 3. `supabase` below becomes a real client and the app uses Supabase
 *    Authentication. Until then it is `null` and the app uses the
 *    clearly-labelled demo auth in `src/lib/auth.ts` (localStorage,
 *    SHA-256 password hashes) so every account page still works.
 *
 * The anon key is safe to ship in a public site — it only grants what
 * your Supabase Row Level Security policies allow. Never put the
 * service_role key in the frontend.
 */
export const supabaseUrl = (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_SUPABASE_URL
export const supabaseAnonKey = (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_SUPABASE_ANON_KEY

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey)

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl as string, supabaseAnonKey as string)
  : null
