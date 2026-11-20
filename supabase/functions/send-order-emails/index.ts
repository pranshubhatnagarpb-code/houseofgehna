// send-order-emails: admin "Resend emails" button.
import { z } from 'zod'
import { sendOrderEmails } from '../_shared/emails.ts'
import { handler, json } from '../_shared/http.ts'
import { callerAdminRole } from '../_shared/service.ts'

Deno.serve(
  handler(async (req) => {
    if (!(await callerAdminRole(req))) return json({ error: 'Not allowed' }, 403)
    const parsed = z.object({ orderId: z.string().uuid(), force: z.boolean().default(false) }).safeParse(await req.json().catch(() => null))
    if (!parsed.success) return json({ error: 'Invalid request' }, 400)
    const r = await sendOrderEmails(parsed.data.orderId, parsed.data.force)
    if (!r.sent) return json({ error: `Emails not sent: ${r.reason}` }, 409)
    return json({ ok: true })
  }),
)
