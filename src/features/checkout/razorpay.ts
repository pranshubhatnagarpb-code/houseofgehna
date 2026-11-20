/** Lazy-loads Razorpay Checkout (only on the checkout page) and opens it. */

interface RazorpayResponse {
  razorpay_order_id: string
  razorpay_payment_id: string
  razorpay_signature: string
}

interface RazorpayOptions {
  key: string
  amount: number
  currency: 'INR'
  name: string
  description: string
  order_id: string
  prefill: { name: string; email: string; contact: string }
  notes?: Record<string, string>
  theme?: { color: string }
  handler: (r: RazorpayResponse) => void
  modal?: { ondismiss?: () => void; confirm_close?: boolean }
}

declare global {
  interface Window {
    Razorpay?: new (o: RazorpayOptions) => { open(): void; on(event: 'payment.failed', cb: (r: { error: { description?: string } }) => void): void }
  }
}

let loading: Promise<void> | null = null

export function loadRazorpay(): Promise<void> {
  if (window.Razorpay) return Promise.resolve()
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://checkout.razorpay.com/v1/checkout.js'
    s.async = true
    s.onload = () => resolve()
    s.onerror = () => {
      loading = null
      reject(new Error('Could not load the payment window. Please check your connection.'))
    }
    document.head.appendChild(s)
  })
  return loading
}

export type { RazorpayOptions, RazorpayResponse }

export async function openRazorpay(options: Omit<RazorpayOptions, 'handler' | 'modal'>): Promise<{ status: 'paid'; response: RazorpayResponse } | { status: 'dismissed' } | { status: 'failed'; message: string }> {
  await loadRazorpay()
  return new Promise((resolve) => {
    let settled = false
    const done = (r: Parameters<typeof resolve>[0]) => {
      if (!settled) {
        settled = true
        resolve(r)
      }
    }
    const rzp = new window.Razorpay!({
      ...options,
      handler: (response) => done({ status: 'paid', response }),
      modal: { ondismiss: () => done({ status: 'dismissed' }), confirm_close: true },
    })
    rzp.on('payment.failed', (r) => done({ status: 'failed', message: r.error.description ?? 'Payment failed.' }))
    rzp.open()
  })
}
