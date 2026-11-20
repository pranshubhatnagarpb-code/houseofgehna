// create-order: validate → pincode/state → live prices & stock → GST snapshot → pending order
// → Razorpay order. The browser never decides prices, totals or serviceability.
import { checkoutSchema } from '../../../shared/schemas.ts'
import { buildOrderLines, type VariantForOrder } from '../../../shared/order-lines.ts'
import { handler, json } from '../_shared/http.ts'
import { createRazorpayOrder, razorpayKeys } from '../_shared/razorpay-api.ts'
import { callerId, service } from '../_shared/service.ts'

Deno.serve(
  handler(async (req) => {
    const parsed = checkoutSchema.safeParse(await req.json().catch(() => null))
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      return json({ error: issue?.message ?? 'Please check your details.', field: issue?.path.join('.') }, 400)
    }
    const input = parsed.data
    const sb = service()

    // 1. Delivery: Rajasthan pincodes only, deny-list respected (same rules as the UI).
    const { data: pin, error: pinErr } = await sb.rpc('check_pincode', { p_pincode: input.address.pincode })
    if (pinErr) throw pinErr
    const pinRow = (pin as { serviceable: boolean; reason: string | null }[])[0]
    if (!pinRow?.serviceable) {
      const msg = pinRow?.reason === 'outside_rajasthan' ? 'We currently deliver only within Rajasthan.' : 'Sorry, we do not deliver to this pincode yet.'
      return json({ error: msg, field: 'address.pincode' }, 422)
    }

    // 2. Live prices and stock.
    const { data: rows, error: vErr } = await sb
      .from('product_variants')
      .select('id, sku, size, length, finish, price_paise, mrp_paise, stock, is_active, product:products!inner(id, name, price_paise, mrp_paise, hsn_code, gst_rate, buyback_policy, is_active)')
      .in('id', input.items.map((i) => i.variantId))
    if (vErr) throw vErr
    const { data: settings, error: sErr } = await sb
      .from('store_settings')
      .select('gst_rounding, shipping_fee_paise, shipping_sac, shipping_gst_rate, collect_buyer_gstin')
      .eq('id', 1)
      .single()
    if (sErr) throw sErr
    const st = settings as { gst_rounding: 'line' | 'invoice'; shipping_fee_paise: number; shipping_sac: string; shipping_gst_rate: number; collect_buyer_gstin: boolean }

    const built = buildOrderLines(input.items, (rows ?? []) as unknown as VariantForOrder[], st.gst_rounding)
    if (!built.ok) return json({ error: 'Some items in your bag are no longer available in that quantity.', problems: built.problems }, 409)

    const shipping = Number(st.shipping_fee_paise) || 0
    const total = built.subtotalPaise + shipping
    const { keyId } = razorpayKeys()

    // 3. Pending order + lines, atomically.
    const { data: created, error: cErr } = await sb.rpc('create_pending_order', {
      p_order: {
        user_id: (await callerId(req)) ?? '',
        email: input.email,
        phone: input.phone,
        customer_name: input.name,
        shipping_address: { ...input.address, state: 'Rajasthan' },
        buyer_gstin: st.collect_buyer_gstin ? input.buyerGstin : '',
        buyer_legal_name: st.collect_buyer_gstin ? input.buyerLegalName : '',
        subtotal_paise: built.subtotalPaise,
        shipping_paise: shipping,
        total_paise: total,
        shipping_sac: shipping ? st.shipping_sac : '',
        shipping_gst_rate: shipping ? String(st.shipping_gst_rate) : '',
        gst_rounding: st.gst_rounding,
        is_test: keyId.startsWith('rzp_test_'),
      },
      p_items: built.lines,
    })
    if (cErr) throw cErr
    const order = (created as { id: string; order_number: string; access_token: string }[])[0]!

    // 4. Razorpay order (receipt = our order number).
    let razorpayOrderId: string
    try {
      razorpayOrderId = await createRazorpayOrder(total, order.order_number, { order_id: order.id })
    } catch (e) {
      console.error(e)
      await sb.from('orders').update({ status: 'cancelled', cancelled_at: new Date().toISOString(), cancel_reason: 'Payment gateway unavailable' }).eq('id', order.id)
      return json({ error: 'Payments are temporarily unavailable. Please try again in a few minutes.' }, 502)
    }
    const { error: rErr } = await sb.rpc('set_razorpay_order', { p_order_id: order.id, p_razorpay_order_id: razorpayOrderId })
    if (rErr) throw rErr

    return json({
      orderNumber: order.order_number,
      accessToken: order.access_token,
      razorpayOrderId,
      amount: total,
      keyId,
      prefill: { name: input.name, email: input.email, contact: input.phone },
    })
  }),
)
