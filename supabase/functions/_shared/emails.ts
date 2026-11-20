// Order emails via Resend: confirmation to the customer + alert to the shop. Sent once.
import { formatINR } from '../../../shared/money.ts'
import { service } from './service.ts'

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

async function send(to: string, subject: string, html: string, replyTo?: string | null) {
  const key = Deno.env.get('RESEND_API_KEY')
  if (!key) throw new Error('RESEND_API_KEY not set')
  const from = Deno.env.get('EMAIL_FROM') ?? 'House of Gehna <onboarding@resend.dev>'
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [to], subject, html, ...(replyTo ? { reply_to: replyTo } : {}) }),
  })
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`)
}

export async function sendOrderEmails(orderId: string, force = false): Promise<{ sent: boolean; reason?: string }> {
  const sb = service()
  const { data, error } = await sb
    .from('orders')
    .select('id, order_number, customer_name, email, phone, total_paise, payment_status, emails_sent_at, access_token, is_test, shipping_address, items:order_items(product_name, variant_label, qty, line_total_paise)')
    .eq('id', orderId)
    .single()
  if (error) throw error
  const o = data as {
    id: string
    order_number: string
    customer_name: string
    email: string
    phone: string
    total_paise: number
    payment_status: string
    emails_sent_at: string | null
    access_token: string
    is_test: boolean
    shipping_address: { line1?: string; city?: string; pincode?: string }
    items: { product_name: string; variant_label: string | null; qty: number; line_total_paise: number }[]
  }
  if (o.payment_status !== 'paid') return { sent: false, reason: 'not paid' }
  if (o.emails_sent_at && !force) return { sent: false, reason: 'already sent' }
  if (!Deno.env.get('RESEND_API_KEY')) return { sent: false, reason: 'email not configured' }

  const [{ data: s }, { data: p }] = await Promise.all([
    sb.from('store_settings').select('store_name, phone, contact_email').eq('id', 1).single(),
    sb.from('private_settings').select('owner_notification_email').eq('id', 1).single(),
  ])
  const store = (s ?? {}) as { store_name?: string; phone?: string; contact_email?: string | null }
  const owner = (p as { owner_notification_email?: string | null } | null)?.owner_notification_email
  const site = Deno.env.get('SITE_URL') ?? 'https://houseofgehna.com'
  const link = `${site}/order/${o.order_number}?t=${o.access_token}`
  const test = o.is_test ? '[TEST] ' : ''
  const rows = o.items
    .map((i) => `<tr><td style="padding:6px 0">${esc(i.product_name)}${i.variant_label ? `<br><small style="color:#6b6b6b">${esc(i.variant_label)}</small>` : ''} × ${i.qty}</td><td style="padding:6px 0;text-align:right">${formatINR(Number(i.line_total_paise))}</td></tr>`)
    .join('')
  const table = `<table style="width:100%;border-collapse:collapse;font-size:14px">${rows}<tr><td style="padding-top:10px;border-top:1px solid #e7e7e4"><b>Total</b></td><td style="padding-top:10px;border-top:1px solid #e7e7e4;text-align:right"><b>${formatINR(Number(o.total_paise))}</b></td></tr></table>`
  const wrapHtml = (body: string) =>
    `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#1a1a1a"><div style="background:#33412b;color:#fff;padding:16px 20px;font-size:18px;letter-spacing:2px">HOUSE OF GEHNA</div><div style="padding:20px">${body}</div></div>`

  await send(
    o.email,
    `${test}Order ${o.order_number} confirmed — ${store.store_name ?? 'House of Gehna'}`,
    wrapHtml(
      `<p>Namaste ${esc(o.customer_name)},</p><p>Thank you for shopping with us. We have received your payment and will pack your order soon.</p>${table}<p><a href="${link}" style="display:inline-block;background:#33412b;color:#fff;padding:12px 18px;text-decoration:none;border-radius:4px">View order & GST invoice</a></p><p style="color:#6b6b6b;font-size:13px">Keep this email: the link lets you track your order and download your invoice, which you will need for buy-back. Questions? Call ${esc(store.phone ?? '')}.</p>`,
    ),
    store.contact_email,
  )
  if (owner) {
    await send(
      owner,
      `${test}New order ${o.order_number} · ${formatINR(Number(o.total_paise))}`,
      wrapHtml(`<p><b>New paid order ${o.order_number}</b></p><p>${esc(o.customer_name)} · ${esc(o.phone)}<br>${esc(o.shipping_address.line1 ?? '')}, ${esc(o.shipping_address.city ?? '')} ${esc(o.shipping_address.pincode ?? '')}</p>${table}<p><a href="${site}/admin/orders/${o.id}">Open in admin</a></p>`),
    )
  }
  await sb.from('orders').update({ emails_sent_at: new Date().toISOString() }).eq('id', o.id)
  return { sent: true }
}
