// Supabase clients for Edge Functions.
//
// Two clients, kept strictly apart:
//  * serviceClient() — service_role key, bypasses RLS. ONLY the
//    Edge Functions use it, and only after they have checked who
//    the caller is. It never reaches the browser.
//  * authedUser() — verifies the caller's JWT (sent automatically
//    by supabase.functions.invoke) and returns the user, or null.
import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { env, requireEnv } from './env.ts'

export function serviceClient(): SupabaseClient {
  const url = requireEnv('SUPABASE_URL')
  const serviceKey = requireEnv('SUPABASE_SERVICE_ROLE_KEY')
  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}

/** The signed-in user behind this request, or null when there is no valid JWT. */
export async function authedUser(req: Request) {
  const auth = req.headers.get('Authorization') ?? ''
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : ''
  if (!token) return null
  const url = env('SUPABASE_URL')
  const anonKey = env('SUPABASE_ANON_KEY')
  if (!url || !anonKey) return null
  const client = createClient(url, anonKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { data, error } = await client.auth.getUser(token)
  if (error || !data.user) return null
  return data.user
}

/** True when this user id has the admin role in public.profiles. */
export async function isAdminUser(
  service: SupabaseClient,
  userId: string,
): Promise<boolean> {
  const { data, error } = await service
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .single()
  if (error || !data) return false
  return (data as { role?: string }).role === 'admin'
}
