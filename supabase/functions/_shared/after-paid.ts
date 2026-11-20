// Runs after an order becomes paid: invoice PDF, then emails. Each step is independent and
// retryable from the admin panel, so a failure here never affects the payment itself.
import { sendOrderEmails } from './emails.ts'
import { generateInvoice } from './invoice.ts'

export async function afterPaid(orderId: string) {
  try {
    await generateInvoice(orderId)
  } catch (e) {
    console.error('invoice failed', orderId, e)
  }
  try {
    await sendOrderEmails(orderId)
  } catch (e) {
    console.error('emails failed', orderId, e)
  }
}

/** Keep working after the response is sent (Supabase Edge Runtime), or just await. */
export function inBackground(p: Promise<unknown>) {
  const rt = (globalThis as { EdgeRuntime?: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime
  if (rt) rt.waitUntil(p)
  return rt ? Promise.resolve() : p
}
