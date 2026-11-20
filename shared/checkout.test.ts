import { describe, expect, it } from 'vitest'
import { buildOrderLines, type VariantForOrder } from './order-lines'
import { hmacSha256Hex, verifyCheckoutSignature, verifyWebhookSignature } from './razorpay'
import { checkoutSchema } from './schemas'

const product = { id: 'p1', name: 'Ring', price_paise: 129900, mrp_paise: 189900, hsn_code: '7113', gst_rate: 3, buyback_policy: 'Buy-back 70%', is_active: true }
const v = (id: string, o: Partial<VariantForOrder> = {}): VariantForOrder => ({
  id, sku: `SKU-${id}`, size: '8', length: null, finish: null, price_paise: null, mrp_paise: null, stock: 5, is_active: true, product, ...o,
})

describe('buildOrderLines', () => {
  it('prices from the database, merges duplicate lines and splits GST exactly', () => {
    const r = buildOrderLines(
      [{ variantId: 'a', qty: 1 }, { variantId: 'a', qty: 1 }, { variantId: 'b', qty: 1 }],
      [v('a'), v('b', { price_paise: 139900, finish: 'Gold Polish' })],
      'line',
    )
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.lines).toHaveLength(2)
    expect(r.lines[0]).toMatchObject({ qty: 2, unit_price_paise: 129900, line_total_paise: 259800, variant_label: 'Size 8', buyback_policy: 'Buy-back 70%' })
    expect(r.lines[1]).toMatchObject({ unit_price_paise: 139900, variant_label: 'Size 8 · Gold Polish' })
    expect(r.subtotalPaise).toBe(259800 + 139900)
    for (const l of r.lines) expect(l.taxable_paise + l.cgst_paise + l.sgst_paise).toBe(l.line_total_paise)
  })

  it('reports unavailable and short-stock lines', () => {
    const r = buildOrderLines(
      [{ variantId: 'gone', qty: 1 }, { variantId: 'low', qty: 3 }, { variantId: 'zero', qty: 1 }, { variantId: 'hidden', qty: 1 }],
      [v('low', { stock: 2 }), v('zero', { stock: 0 }), v('hidden', { product: { ...product, is_active: false } })],
      'line',
    )
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(r.problems.map((p) => p.reason)).toEqual(['unavailable', 'insufficient_stock', 'out_of_stock', 'unavailable'])
    expect(r.problems[1]?.available).toBe(2)
  })
})

describe('razorpay signatures', () => {
  it('matches the documented HMAC-SHA256 construction', async () => {
    // RFC 4231 test case 2
    expect(await hmacSha256Hex('Jefe', 'what do ya want for nothing?')).toBe('5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843')
    const sig = await hmacSha256Hex('secret', 'order_1|pay_1')
    expect(await verifyCheckoutSignature('order_1', 'pay_1', sig, 'secret')).toBe(true)
    expect(await verifyCheckoutSignature('order_1', 'pay_2', sig, 'secret')).toBe(false)
    expect(await verifyCheckoutSignature('order_1', 'pay_1', sig, '')).toBe(false)
    const body = '{"event":"payment.captured"}'
    expect(await verifyWebhookSignature(body, await hmacSha256Hex('wh', body), 'wh')).toBe(true)
    expect(await verifyWebhookSignature(body + ' ', await hmacSha256Hex('wh', body), 'wh')).toBe(false)
  })
})

describe('checkoutSchema', () => {
  const base = {
    name: ' Asha Sharma ',
    email: 'Asha@Example.com',
    phone: '+91 98765-43210',
    address: { line1: '12 Lake Road', city: 'Udaipur', pincode: '313001' },
    items: [{ variantId: '11111111-1111-4111-8111-111111111111', qty: 1 }],
  }
  it('normalises phone, email and defaults', () => {
    const d = checkoutSchema.parse(base)
    expect(d.phone).toBe('9876543210')
    expect(d.email).toBe('asha@example.com')
    expect(d.name).toBe('Asha Sharma')
    expect(d.address.line2).toBe('')
    expect(d.buyerGstin).toBe('')
  })
  it('rejects bad input', () => {
    expect(checkoutSchema.safeParse({ ...base, phone: '12345' }).success).toBe(false)
    expect(checkoutSchema.safeParse({ ...base, buyerGstin: 'NOTAGSTIN' }).success).toBe(false)
    expect(checkoutSchema.safeParse({ ...base, items: [] }).success).toBe(false)
    expect(checkoutSchema.safeParse({ ...base, buyerGstin: '08avlpj7937r1zh' }).success).toBe(true)
  })
})
