// verify-payment: called by the browser after Razorpay Checkout succeeds. Verifies the
// signature (HMAC over order_id|payment_id) and marks the order paid. The webhook does the
// same independently, so a closed tab never loses a payment. mark_order_paid is idempotent.
import { verifyCheckoutSignature } from '../../../shared/razorpay.ts'
import { verifyPaymentSchema } from '../../../shared/schemas.ts'
import { afterPaid, inBackground } from '../_shared/after-paid.ts'
import { handler, json } from '../_shared/http.ts'
import { razorpayKeys } from '../_shared/razorpay-api.ts'
import { service } from '../_shared/service.ts'

Deno.serve(
  handler(async (req) => {
    const parsed = verifyPaymentSchema.safeParse(await req.json().catch(() => null))
    if (!parsed.success) return json({ error: 'Invalid request' }, 400)
    const p = parsed.data
    const sb = service()

    const { data: order } = await sb
      .from('orders')
      .select('id, razorpay_order_id')
      .eq('order_number', p.orderNumber)
      .eq('razorpay_order_id', p.razorpay_order_id)
      .maybeSingle()
    if (!order) return json({ error: 'Order not found' }, 404)

    const ok = await verifyCheckoutSignature(p.razorpay_order_id, p.razorpay_payment_id, p.razorpay_signature, razorpayKeys().keySecret)
    if (!ok) return json({ error: 'Payment could not be verified' }, 400)

    const { data: res, error } = await sb.rpc('mark_order_paid', { p_order_id: (order as { id: string }).id, p_payment_id: p.razorpay_payment_id })
    if (error) throw error
    if (!(res as { already_paid: boolean }).already_paid) await inBackground(afterPaid((order as { id: string }).id))
    return json({ ok: true })
  }),
)
