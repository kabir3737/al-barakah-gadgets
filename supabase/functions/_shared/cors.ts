// CORS for Edge Functions called from the browser (the shop is a
// static GitHub Pages site, so the functions are cross-origin).
// The gateway callbacks and courier webhooks do not need CORS —
// they are server-to-server — but the initiate / create / track
// functions are called from the shop via supabase.functions.invoke.
export const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
}

/** Returns a preflight response for OPTIONS, or null. */
export function handleCors(req: Request): Response | null {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }
  return null
}
