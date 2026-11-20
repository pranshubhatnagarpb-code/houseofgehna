import { useQuery } from '@tanstack/react-query'
import { qk } from './query-keys'
import { SITE } from './site'
import { getSupabase } from './supabase'

/** Public store settings (store_settings row 1). Editable by the owner in admin. */
export interface StoreSettings {
  store_name: string
  legal_name: string
  gstin: string | null
  address_line: string
  city: string
  state: string
  pincode: string
  phone: string
  contact_email: string | null
  default_eta_text: string
  showroom_hours: string
  collect_buyer_gstin: boolean
  announcement_messages: string[]
  google_rating: number
  google_review_count: number
  google_maps_url: string
  instagram_url: string
  instagram_followers_text: string
  grievance_officer_name: string | null
  grievance_officer_email: string | null
  grievance_officer_phone: string | null
  policy_shipping: string
  policy_returns: string
  policy_privacy: string
  policy_terms: string
}

const COLUMNS =
  'store_name, legal_name, gstin, address_line, city, state, pincode, phone, contact_email, default_eta_text, showroom_hours, collect_buyer_gstin, ' +
  'announcement_messages, google_rating, google_review_count, google_maps_url, instagram_url, instagram_followers_text, ' +
  'grievance_officer_name, grievance_officer_email, grievance_officer_phone, ' +
  'policy_shipping, policy_returns, policy_privacy, policy_terms'

/** Used until the database answers (and if it cannot be reached). */
export const FALLBACK_SETTINGS: StoreSettings = {
  store_name: SITE.name,
  legal_name: SITE.legalName,
  gstin: SITE.gstin,
  address_line: `${SITE.address.line1}, ${SITE.address.line2}`,
  city: SITE.address.city,
  state: SITE.address.state,
  pincode: SITE.address.pincode,
  phone: SITE.phoneDisplay,
  contact_email: null,
  default_eta_text: 'Delivered in 3–5 working days',
  showroom_hours: SITE.showroomHours,
  collect_buyer_gstin: false,
  announcement_messages: [...SITE.announcements],
  google_rating: SITE.googleRating,
  google_review_count: SITE.googleReviewCount,
  google_maps_url: SITE.mapsUrl,
  instagram_url: SITE.instagramUrl,
  instagram_followers_text: SITE.instagramFollowers,
  grievance_officer_name: SITE.grievanceOfficer.name,
  grievance_officer_email: null,
  grievance_officer_phone: SITE.grievanceOfficer.phone,
  policy_shipping: '',
  policy_returns: '',
  policy_privacy: '',
  policy_terms: '',
}

export async function fetchSettings(): Promise<StoreSettings> {
  const { data, error } = await getSupabase()
    .from('store_settings')
    .select(COLUMNS)
    .eq('id', 1)
    .single()
    .overrideTypes<StoreSettings, { merge: false }>()
  if (error) throw error
  return { ...data, google_rating: Number(data.google_rating) }
}

/** Settings with a static fallback, so the shell never waits on the database. */
export function useStoreSettings() {
  const query = useQuery({ queryKey: qk.settings, queryFn: fetchSettings, staleTime: 30 * 60 * 1000 })
  return { ...query, settings: query.data ?? FALLBACK_SETTINGS }
}

/** tel: link for a display phone like "+91 99509 16244". */
export function telHref(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  return `tel:+${digits.length === 10 ? `91${digits}` : digits}`
}
