import { useQuery } from '@tanstack/react-query'
import { checkServiceability, isValidPincode, type PincodeRule } from '@shared/pincode'
import { createLocalStore } from '@/lib/local-store'
import { getSupabase } from '@/lib/supabase'
import { useStoreSettings } from '@/lib/store-settings'

/** Last checked pincode, remembered on this device and reused by checkout. */
export const savedPincode = createLocalStore<string>('hog-pincode-v1', '', (raw) =>
  typeof raw === 'string' && isValidPincode(raw) ? raw : '',
)

async function fetchRule(pincode: string): Promise<PincodeRule | null> {
  const { data, error } = await getSupabase().from('pincodes').select('pincode, rule, eta_text').eq('pincode', pincode).maybeSingle()
  if (error) throw error
  if (!data) return null
  const row = data as { pincode: string; rule: 'allow' | 'deny'; eta_text: string | null }
  return { pincode: row.pincode, rule: row.rule, etaText: row.eta_text }
}

/** Same rules as checkout and create-order (shared/pincode.ts); the server re-checks on order. */
export function usePincodeCheck(pincode: string) {
  const { settings } = useStoreSettings()
  const valid = isValidPincode(pincode)
  const rule = useQuery({
    queryKey: ['pincode', pincode],
    queryFn: () => fetchRule(pincode),
    enabled: valid,
    staleTime: 60 * 60 * 1000,
  })
  if (!pincode) return null
  if (valid && rule.isPending) return { pending: true as const }
  return checkServiceability(pincode, rule.data, settings.default_eta_text)
}
