// Server-side Supabase client (bypasses RLS) and caller identification.
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

let client: SupabaseClient | undefined

/** Service key: new-style secret key if present, else the legacy service_role JWT. */
function serviceKey(): string {
  const explicit = Deno.env.get('SERVICE_KEY')
  if (explicit) return explicit
  const keys = Deno.env.get('SUPABASE_SECRET_KEYS')
  if (keys) {
    try {
      const parsed = JSON.parse(keys) as Record<string, string>
      const first = parsed.default ?? Object.values(parsed)[0]
      if (first) return first
    } catch {
      /* fall through */
    }
  }
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!legacy) throw new Error('No service key available to the function')
  return legacy
}

export function service(): SupabaseClient {
  client ??= createClient(Deno.env.get('SUPABASE_URL')!, serviceKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  return client
}

/** The signed-in user's id from the Authorization header, or null for guests. */
export async function callerId(req: Request): Promise<string | null> {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? ''
  if (token.split('.').length !== 3) return null // publishable key / anon → guest
  const { data, error } = await service().auth.getUser(token)
  if (error || !data.user) return null
  return data.user.id
}

/** Admin role of the caller, or null. */
export async function callerAdminRole(req: Request): Promise<string | null> {
  const uid = await callerId(req)
  if (!uid) return null
  const { data } = await service().from('admin_users').select('role').eq('user_id', uid).maybeSingle()
  return (data as { role: string } | null)?.role ?? null
}
