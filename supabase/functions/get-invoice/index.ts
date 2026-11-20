// get-invoice: 5-minute signed URL for an invoice PDF. Allowed for the customer (order number +
// private token, or their own signed-in order) and for admins. Generates the PDF if missing.
import { z } from 'zod'
import { handler, json } from '../_shared/http.ts'
import { generateInvoice } from '../_shared/invoice.ts'
import { callerAdminRole, callerId, service } from '../_shared/service.ts'

const body = z.union([
  z.object({ orderId: z.string().uuid() }),
  z.object({ orderNumber: z.string().regex(/^HOG-\d{7}$/), token: z.string().length(48) }),
])

Deno.serve(
  handler(async (req) => {
    const parsed = body.safeParse(await req.json().catch(() => null))
    if (!parsed.success) return json({ error: 'Invalid request' }, 400)
    const sb = service()
    const q = sb.from('orders').select('id, user_id, access_token, payment_status')
    const { data: order } = await ('orderId' in parsed.data ? q.eq('id', parsed.data.orderId) : q.eq('order_number', parsed.data.orderNumber)).maybeSingle()
    if (!order) return json({ error: 'Not found' }, 404)
    const o = order as { id: string; user_id: string | null; access_token: string; payment_status: string }

    const allowed =
      ('token' in parsed.data && parsed.data.token === o.access_token) ||
      (o.user_id !== null && (await callerId(req)) === o.user_id) ||
      (await callerAdminRole(req)) !== null
    if (!allowed) return json({ error: 'Not found' }, 404)
    if (!['paid', 'refunded'].includes(o.payment_status)) return json({ error: 'The invoice is issued once payment is complete.' }, 409)

    const path = await generateInvoice(o.id)
    const { data, error } = await sb.storage.from('invoices').createSignedUrl(path, 300, { download: true })
    if (error) throw error
    return json({ url: data.signedUrl })
  }),
)
