// Minimal Razorpay REST client (orders only). Keys live in Supabase secrets.
import { env } from './http.ts'

export function razorpayKeys() {
  return { keyId: env('RAZORPAY_KEY_ID'), keySecret: env('RAZORPAY_KEY_SECRET') }
}

export async function createRazorpayOrder(amountPaise: number, receipt: string, notes: Record<string, string>) {
  const { keyId, keySecret } = razorpayKeys()
  const res = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Basic ${btoa(`${keyId}:${keySecret}`)}` },
    body: JSON.stringify({ amount: amountPaise, currency: 'INR', receipt, notes }),
  })
  const body = (await res.json()) as { id?: string; error?: { description?: string } }
  if (!res.ok || !body.id) throw new Error(`Razorpay order failed: ${res.status} ${body.error?.description ?? ''}`)
  return body.id
}
