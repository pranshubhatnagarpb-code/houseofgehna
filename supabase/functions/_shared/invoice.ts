// Builds the GST invoice PDF for a paid order and stores it in the private `invoices` bucket.
import { notoSansBold, notoSansRegular } from '../../../shared/invoice-fonts.ts'
import { renderInvoicePdf, type InvoiceData } from '../../../shared/invoice-pdf.ts'
import { service } from './service.ts'

interface OrderForInvoice {
  id: string
  order_number: string
  customer_name: string
  email: string
  phone: string
  shipping_address: { line1?: string; line2?: string; landmark?: string; city?: string; pincode?: string; state?: string }
  buyer_gstin: string | null
  buyer_legal_name: string | null
  razorpay_payment_id: string | null
  shipping_paise: number
  shipping_sac: string | null
  shipping_gst_rate: number | null
  is_test: boolean
  items: {
    product_name: string
    variant_label: string | null
    sku: string
    hsn_code: string
    qty: number
    unit_price_paise: number
    gst_rate: number
    taxable_paise: number
    cgst_paise: number
    sgst_paise: number
    line_total_paise: number
    buyback_policy: string | null
  }[]
  invoice: { id: string; document_number: string; issued_at: string; pdf_path: string | null }[]
}

/** Generates (or regenerates with force) the invoice PDF. Returns the storage path. */
export async function generateInvoice(orderId: string, force = false): Promise<string> {
  const sb = service()
  const { data, error } = await sb
    .from('orders')
    .select(
      `id, order_number, customer_name, email, phone, shipping_address, buyer_gstin, buyer_legal_name, razorpay_payment_id,
       shipping_paise, shipping_sac, shipping_gst_rate, is_test,
       items:order_items(product_name, variant_label, sku, hsn_code, qty, unit_price_paise, gst_rate, taxable_paise, cgst_paise, sgst_paise, line_total_paise, buyback_policy),
       invoice:tax_documents(id, document_number, issued_at, pdf_path)`,
    )
    .eq('id', orderId)
    .eq('invoice.document_type', 'invoice')
    .single()
  if (error) throw error
  const o = data as unknown as OrderForInvoice
  const doc = o.invoice[0]
  if (!doc) throw new Error(`Order ${o.order_number} has no invoice number (not paid yet?)`)
  if (doc.pdf_path && !force) return doc.pdf_path

  const { data: s, error: se } = await sb
    .from('store_settings')
    .select('store_name, legal_name, gstin, address_line, city, state, state_code, pincode, phone, contact_email')
    .eq('id', 1)
    .single()
  if (se) throw se
  const settings = s as Record<string, string | null>

  const a = o.shipping_address
  const lines: InvoiceData['lines'] = o.items.map((i) => ({
    description: i.product_name,
    detail: [i.variant_label, i.sku].filter(Boolean).join(' · '),
    hsn: i.hsn_code,
    qty: i.qty,
    unitPaise: Number(i.unit_price_paise),
    gstRate: Number(i.gst_rate),
    taxablePaise: Number(i.taxable_paise),
    cgstPaise: Number(i.cgst_paise),
    sgstPaise: Number(i.sgst_paise),
    totalPaise: Number(i.line_total_paise),
    buybackTerms: i.buyback_policy,
  }))
  if (Number(o.shipping_paise) > 0) {
    // Shipping is a separate taxed line (composite supply, rate from settings snapshot).
    const { splitInclusive } = await import('../../../shared/gst.ts')
    const rate = Number(o.shipping_gst_rate ?? 3)
    const split = splitInclusive(Number(o.shipping_paise), rate)
    lines.push({ description: 'Delivery charges', detail: null, hsn: o.shipping_sac ?? '996812', qty: 1, unitPaise: Number(o.shipping_paise), gstRate: rate, ...split, totalPaise: Number(o.shipping_paise) })
  }

  const pdf = await renderInvoicePdf(
    {
      seller: {
        legalName: settings.legal_name ?? 'House of Gehna',
        tradeName: settings.store_name ?? 'House of Gehna',
        addressLines: [settings.address_line ?? '', `${settings.city}, ${settings.state} ${settings.pincode}`],
        gstin: settings.gstin ?? null,
        stateName: settings.state ?? 'Rajasthan',
        stateCode: settings.state_code ?? '08',
        phone: settings.phone ?? '',
        email: settings.contact_email,
      },
      invoice: { number: doc.document_number, date: new Date(doc.issued_at), orderNumber: o.order_number, paymentRef: o.razorpay_payment_id },
      buyer: {
        name: o.customer_name,
        legalName: o.buyer_legal_name,
        gstin: o.buyer_gstin,
        phone: o.phone,
        email: o.email,
        addressLines: [[a.line1, a.line2].filter(Boolean).join(', '), a.landmark ? `Near ${a.landmark}` : '', `${a.city ?? ''} ${a.pincode ?? ''}, ${a.state ?? 'Rajasthan'}`].filter(Boolean),
      },
      lines,
      isTest: o.is_test,
    },
    { regular: notoSansRegular(), bold: notoSansBold() },
  )

  const path = `${doc.document_number.replace(/\//g, '-')}.pdf`
  const up = await sb.storage.from('invoices').upload(path, pdf, { contentType: 'application/pdf', upsert: true })
  if (up.error) throw up.error
  const { error: ue } = await sb.from('tax_documents').update({ pdf_path: path }).eq('id', doc.id)
  if (ue) throw ue
  return path
}
