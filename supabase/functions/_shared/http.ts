// Small HTTP helpers shared by every Edge Function.
import { corsHeaders } from './cors.ts'

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

export function errorJson(message: string, status = 400): Response {
  return json({ error: message }, status)
}

/** 303 redirect to the shop (used by the payment callback). */
export function redirectTo(url: string): Response {
  return new Response(null, {
    status: 303,
    headers: { ...corsHeaders, Location: url },
  })
}

/** Read a request body as JSON, or as form data when it is not JSON. */
export async function readBody(req: Request): Promise<Record<string, unknown>> {
  const contentType = req.headers.get('content-type') ?? ''
  try {
    if (contentType.includes('application/x-www-form-urlencoded')) {
      const form = await req.formData()
      const out: Record<string, unknown> = {}
      form.forEach((value, key) => {
        out[key] = value
      })
      return out
    }
    return (await req.json()) as Record<string, unknown>
  } catch {
    return {}
  }
}

export function randomHex(bytes = 3): string {
  const arr = new Uint8Array(bytes)
  crypto.getRandomValues(arr)
  return [...arr].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** YYYYMMDDHHmmss (UTC) — the format Nagad expects for `datetime`. */
export function nagadDateTime(date = new Date()): string {
  return date
    .toISOString()
    .replace(/\D/g, '')
    .slice(0, 14)
}
