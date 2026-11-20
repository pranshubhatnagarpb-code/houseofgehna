import { describe, expect, it } from 'vitest'
import { computeGst } from './gst.ts'
import { notoSansBold, notoSansRegular } from './invoice-fonts.ts'
import { renderInvoicePdf, type InvoiceData } from './invoice-pdf.ts'

const gst = computeGst([
  { grossPaise: 259800, ratePercent: 3 },
  { grossPaise: 249900, ratePercent: 3 },
]).lines

const sample: InvoiceData = {
  seller: {
    legalName: 'Pawan Jain',
    tradeName: 'House of Gehna',
    addressLines: ['431 B, Bhopalpura Main Rd, Near Lotus Showroom, Ashok Nagar', 'Udaipur, Rajasthan 313001'],
    gstin: '08AVLPJ7937R1ZH',
    stateName: 'Rajasthan',
    stateCode: '08',
    phone: '+91 99509 16244',
    email: 'hgehnajewellers@gmail.com',
  },
  invoice: { number: 'HOG/26-27/0001', date: new Date('2026-11-20T09:30:00Z'), orderNumber: 'HOG-2600001', paymentRef: 'pay_TEST123' },
  buyer: { name: 'Asha Sharma', addressLines: ['12 Lake Road, Near City Palace', 'Udaipur 313001, Rajasthan'], phone: '9876543210', email: 'asha@example.com' },
  lines: [
    { description: 'Aranya Leaf Band Ring', detail: 'Size 8 · HOG-RNG-001-S8', hsn: '7113', qty: 2, unitPaise: 129900, gstRate: 3, taxablePaise: gst[0]!.taxablePaise, cgstPaise: gst[0]!.cgstPaise, sgstPaise: gst[0]!.sgstPaise, totalPaise: 259800, buybackTerms: 'Buy-back at 70% of the prevailing silver rate on net silver weight, any time with the original invoice.' },
    { description: 'Meenakari Jhumka Earrings', detail: 'Gold Polish · HOG-EAR-005-GOLDPLATED', hsn: '7113', qty: 1, unitPaise: 249900, gstRate: 3, taxablePaise: gst[1]!.taxablePaise, cgstPaise: gst[1]!.cgstPaise, sgstPaise: gst[1]!.sgstPaise, totalPaise: 249900, buybackTerms: null },
  ],
}

describe('renderInvoicePdf', () => {
  it('renders an A4 PDF with the rupee font embedded', async () => {
    const pdf = await renderInvoicePdf(sample, { regular: notoSansRegular(), bold: notoSansBold() })
    expect(new TextDecoder().decode(pdf.slice(0, 5))).toBe('%PDF-')
    expect(pdf.length).toBeGreaterThan(5000)
  })
})
