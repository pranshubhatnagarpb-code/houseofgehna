import { getSupabase } from '@/lib/supabase'

/**
 * Calls to Supabase Edge Functions used by the admin panel.
 * get-invoice returns a short-lived signed URL (Phase 6); send-order-emails resends (Phase 4).
 */
export async function downloadInvoice(args: { orderId: string }) {
  const { data, error } = await getSupabase().functions.invoke<{ url: string }>('get-invoice', { body: args })
  if (error) throw new Error('The invoice is not ready yet. Please try again in a minute.')
  if (data?.url) window.open(data.url, '_blank', 'noopener')
}

export async function resendOrderEmails(orderId: string) {
  const { error } = await getSupabase().functions.invoke('send-order-emails', { body: { orderId, force: true } })
  if (error) throw new Error('Could not send the emails. Please try again later.')
}
