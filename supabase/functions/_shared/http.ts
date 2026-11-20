// CORS + JSON helpers for browser-called functions.
export const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
}

/** Standard wrapper: CORS preflight, POST only, uncaught errors → 500 (logged, not leaked). */
export function handler(fn: (req: Request) => Promise<Response>) {
  return async (req: Request): Promise<Response> => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
    if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
    try {
      return await fn(req)
    } catch (e) {
      console.error(e)
      return json({ error: 'Something went wrong. Please try again.' }, 500)
    }
  }
}

export function env(name: string, required = true): string {
  const v = Deno.env.get(name) ?? ''
  if (required && !v) throw new Error(`Missing secret ${name}`)
  return v
}
