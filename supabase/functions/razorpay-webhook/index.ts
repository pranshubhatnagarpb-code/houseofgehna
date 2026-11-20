// razorpay-webhook: server-to-server confirmation. Signature over the RAW body; each event is
// stored once (payment_events.event_id unique) so retries are harmless.
import { verifyWebhookSignature } from '../../../shared/razorpay.ts'
import { afterPaid, inBackground } from '../_shared/after-paid.ts'
import { env } from '../_shared/http.ts'
import { service } from '../_shared/service.ts'

interface RazorpayEvent {
  event: string
  payload: {
    payment?: { entity: { id: string; order_id: string; amount: number; status: string } }
    order?: { entity: { id: string; amount_paid: number } }
  }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 })
  const raw = await req.text()
  const ok = await verifyWebhookSignature(raw, req.headers.get('x-razorpay-signature') ?? '', env('RAZORPAY_WEBHOOK_SECRET'))
  if (!ok) return new Response('Invalid signature', { status: 400 })

  const evt = JSON.parse(raw) as RazorpayEvent
  const payment = evt.payload.payment?.entity
  const rzpOrderId = payment?.order_id ?? evt.payload.order?.entity.id ?? null
  const eventId = req.headers.get('x-razorpay-event-id') ?? `${evt.event}:${payment?.id ?? rzpOrderId}`
  const sb = service()

  const { data: inserted, error: insErr } = await sb
    .from('payment_events')
    .upsert({ event_id: eventId, event_type: evt.event, razorpay_order_id: rzpOrderId, razorpay_payment_id: payment?.id ?? null, payload: evt }, { onConflict: 'event_id', ignoreDuplicates: true })
    .select('id')
  if (insErr) {
    console.error(insErr)
    return new Response('Storage error', { status: 500 }) // Razorpay will retry
  }
  if (!inserted?.length) return new Response('Duplicate', { status: 200 })
  const eventRowId = (inserted[0] as { id: string }).id

  let error: string | null = null
  try {
    if (rzpOrderId && ['payment.captured', 'order.paid', 'payment.failed'].includes(evt.event)) {
      const { data: order } = await sb.from('orders').select('id, total_paise').eq('razorpay_order_id', rzpOrderId).maybeSingle()
      if (!order) error = 'order not found'
      else if (evt.event === 'payment.failed') {
        await sb.rpc('mark_order_payment_failed', { p_order_id: (order as { id: string }).id })
      } else {
        const paid = evt.event === 'order.paid' ? evt.payload.order?.entity.amount_paid : payment?.amount
        if (paid !== undefined && Number(paid) !== Number((order as { total_paise: number }).total_paise)) {
          error = `amount mismatch: paid ${paid}, expected ${(order as { total_paise: number }).total_paise}`
        } else if (payment?.id) {
          const { data: res, error: e } = await sb.rpc('mark_order_paid', { p_order_id: (order as { id: string }).id, p_payment_id: payment.id })
          if (e) throw e
          if (!(res as { already_paid: boolean }).already_paid) await inBackground(afterPaid((order as { id: string }).id))
        }
      }
    }
  } catch (e) {
    console.error(e)
    error = e instanceof Error ? e.message : String(e)
  }
  await sb.from('payment_events').update({ processed_at: new Date().toISOString(), error }).eq('id', eventRowId)
  return new Response('ok', { status: 200 })
})
