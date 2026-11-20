import type { Session } from '@supabase/supabase-js'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { getSupabase } from '@/lib/supabase'

export type AdminRole = 'developer' | 'owner' | 'staff'

/** Current Supabase session, kept in sync with auth events. undefined = still loading. */
export function useSession(): Session | null | undefined {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const qc = useQueryClient()
  useEffect(() => {
    const sb = getSupabase()
    sb.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = sb.auth.onAuthStateChange((_event, s) => {
      setSession(s)
      qc.invalidateQueries({ queryKey: ['admin-role'] })
    })
    return () => data.subscription.unsubscribe()
  }, [qc])
  return session
}

/** The signed-in user's admin role, or null if they are not an admin. */
export function useAdminRole(userId: string | undefined) {
  return useQuery({
    queryKey: ['admin-role', userId],
    enabled: !!userId,
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<AdminRole | null> => {
      const { data, error } = await getSupabase().from('admin_users').select('role').eq('user_id', userId!).maybeSingle()
      if (error) throw error
      return (data as { role: AdminRole } | null)?.role ?? null
    },
  })
}

/** Friendly text for database errors shown to the shop owner. */
export function errorText(e: unknown): string {
  if (e && typeof e === 'object' && 'message' in e && typeof e.message === 'string') {
    const m = e.message
    if (/row-level security|permission denied|not allowed/i.test(m)) return 'You do not have permission to do this.'
    if (/duplicate key/i.test(m)) return 'This already exists. Please use a different value.'
    if (/Failed to fetch|NetworkError/i.test(m)) return 'No internet connection. Please try again.'
    return m
  }
  return 'Something went wrong. Please try again.'
}
