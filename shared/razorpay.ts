/**
 * Razorpay signature checks (Web Crypto — works in Deno, browsers and Node 20+).
 *  - Checkout:  HMAC-SHA256(order_id + "|" + payment_id, KEY_SECRET)
 *  - Webhook:   HMAC-SHA256(raw request body, WEBHOOK_SECRET)
 */

const enc = new TextEncoder()

export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(message)))
  return Array.from(sig, (b) => b.toString(16).padStart(2, '0')).join('')
}

/** Constant-time comparison of two hex strings. */
export function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

export async function verifyCheckoutSignature(orderId: string, paymentId: string, signature: string, keySecret: string) {
  if (!keySecret) return false
  return timingSafeEqualHex(await hmacSha256Hex(keySecret, `${orderId}|${paymentId}`), signature.toLowerCase())
}

export async function verifyWebhookSignature(rawBody: string, signature: string, webhookSecret: string) {
  if (!webhookSecret || !signature) return false
  return timingSafeEqualHex(await hmacSha256Hex(webhookSecret, rawBody), signature.toLowerCase())
}
