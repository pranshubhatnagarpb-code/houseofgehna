// generate-invoice: admin retry / regenerate of an invoice PDF.
import { z } from 'zod'
import { handler, json } from '../_shared/http.ts'
import { generateInvoice } from '../_shared/invoice.ts'
import { callerAdminRole } from '../_shared/service.ts'

Deno.serve(
  handler(async (req) => {
    if (!(await callerAdminRole(req))) return json({ error: 'Not allowed' }, 403)
    const parsed = z.object({ orderId: z.string().uuid(), force: z.boolean().default(false) }).safeParse(await req.json().catch(() => null))
    if (!parsed.success) return json({ error: 'Invalid request' }, 400)
    const path = await generateInvoice(parsed.data.orderId, parsed.data.force)
    return json({ path })
  }),
)
