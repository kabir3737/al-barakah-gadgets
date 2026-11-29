// Environment helpers for Supabase Edge Functions (Deno).
//
// Secrets live ONLY in Supabase Edge Function secrets
// (`supabase secrets set NAME=value`) — never in the repo and
// never in the frontend bundle. requireEnv() throws a clear,
// actionable error naming the missing secret instead of failing
// mysteriously inside a gateway call.
export function env(name: string): string | undefined {
  const deno = (globalThis as unknown as {
    Deno?: { env: { get(n: string): string | undefined } }
  }).Deno
  if (deno) return deno.env.get(name)
  const proc = (globalThis as unknown as {
    process?: { env: Record<string, string | undefined> }
  }).process
  return proc?.env?.[name]
}

export function requireEnv(name: string): string {
  const value = env(name)
  if (!value) {
    throw new Error(
      `Missing server secret: ${name}. Set it with: supabase secrets set ${name}=... (see supabase/functions/README.md)`,
    )
  }
  return value
}

/** 'true' / '1' / 'yes' (case-insensitive) → true. */
export function envFlag(name: string, fallback = false): boolean {
  const value = env(name)
  if (value === undefined) return fallback
  return ['true', '1', 'yes'].includes(value.trim().toLowerCase())
}
