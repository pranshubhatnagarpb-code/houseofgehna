/**
 * GST tax invoice PDF (A4). Pure: data + font bytes in, PDF bytes out.
 * Used by the generate-invoice Edge Function; rendered in tests too.
 * Intra-state only (CGST + SGST), prices GST-inclusive.
 */
import fontkit from '@pdf-lib/fontkit'
import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import { amountInWords, formatINRExact } from './money.ts'

export interface InvoiceLine {
  description: string
  detail?: string | null // variant label · SKU
  hsn: string
  qty: number
  unitPaise: number // GST-inclusive
  gstRate: number
  taxablePaise: number
  cgstPaise: number
  sgstPaise: number
  totalPaise: number
  buybackTerms?: string | null
}

export interface InvoiceData {
  seller: { legalName: string; tradeName: string; addressLines: string[]; gstin: string | null; stateName: string; stateCode: string; phone: string; email?: string | null }
  invoice: { number: string; date: Date; orderNumber: string; paymentRef?: string | null }
  buyer: { name: string; addressLines: string[]; phone: string; email: string; gstin?: string | null; legalName?: string | null }
  lines: InvoiceLine[]
  isTest?: boolean
}

const A4: [number, number] = [595.28, 841.89]
const M = 36 // margin
const INK = rgb(0.1, 0.1, 0.1)
const MUTED = rgb(0.42, 0.42, 0.42)
const LINE = rgb(0.82, 0.82, 0.8)
const BRAND = rgb(0.2, 0.255, 0.169) // #33412B

const istDate = (d: Date) =>
  new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' }).format(d)
const money = (p: number) => formatINRExact(p)

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const out: string[] = []
  for (const para of text.split('\n')) {
    let line = ''
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const test = line ? `${line} ${word}` : word
      if (font.widthOfTextAtSize(test, size) <= width) line = test
      else {
        if (line) out.push(line)
        line = word
      }
    }
    out.push(line)
  }
  return out
}

export async function renderInvoicePdf(data: InvoiceData, fonts: { regular: Uint8Array; bold: Uint8Array }): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  doc.registerFontkit(fontkit)
  const reg = await doc.embedFont(fonts.regular, { subset: true })
  const bold = await doc.embedFont(fonts.bold, { subset: true })
  doc.setTitle(`Tax Invoice ${data.invoice.number}`)
  doc.setAuthor(data.seller.tradeName)
  doc.setCreator(data.seller.tradeName)

  let page: PDFPage = doc.addPage(A4)
  let y = A4[1] - M
  const W = A4[0] - 2 * M

  const text = (s: string, x: number, yy: number, o: { size?: number; font?: PDFFont; color?: ReturnType<typeof rgb>; align?: 'left' | 'right' | 'center'; width?: number } = {}) => {
    const size = o.size ?? 8.5
    const font = o.font ?? reg
    const w = font.widthOfTextAtSize(s, size)
    const dx = o.align === 'right' ? (o.width ?? 0) - w : o.align === 'center' ? ((o.width ?? 0) - w) / 2 : 0
    page.drawText(s, { x: x + dx, y: yy, size, font, color: o.color ?? INK })
  }
  const hr = (yy: number, color = LINE) => page.drawLine({ start: { x: M, y: yy }, end: { x: M + W, y: yy }, thickness: 0.6, color })
  const newPageIfNeeded = (need: number) => {
    if (y - need < M + 40) {
      page = doc.addPage(A4)
      y = A4[1] - M
    }
  }

  // ── Header ──────────────────────────────────────────────────────────────────
  text(data.seller.tradeName.toUpperCase(), M, y - 14, { size: 16, font: bold, color: BRAND })
  text('TAX INVOICE', M, y - 14, { size: 13, font: bold, align: 'right', width: W })
  if (data.isTest) text('TEST ORDER — NOT A VALID INVOICE', M, y - 28, { size: 8, font: bold, color: rgb(0.7, 0.1, 0.1), align: 'right', width: W })
  y -= 32
  const sellerLines = [
    data.seller.legalName !== data.seller.tradeName ? `${data.seller.legalName} (trading as ${data.seller.tradeName})` : data.seller.legalName,
    ...data.seller.addressLines,
    `GSTIN: ${data.seller.gstin ?? '—'}   State: ${data.seller.stateName} (${data.seller.stateCode})`,
    [data.seller.phone, data.seller.email].filter(Boolean).join('   '),
  ]
  const meta: [string, string][] = [
    ['Invoice no.', data.invoice.number],
    ['Invoice date', istDate(data.invoice.date)],
    ['Order no.', data.invoice.orderNumber],
    ['Place of supply', `${data.seller.stateName} (${data.seller.stateCode})`],
    ...(data.invoice.paymentRef ? ([['Payment ref.', data.invoice.paymentRef]] as [string, string][]) : []),
  ]
  const top = y
  sellerLines.forEach((l, i) => text(l, M, top - i * 11, { size: 8.5, color: i === 0 ? INK : MUTED, font: i === 0 ? bold : reg }))
  meta.forEach(([k, v], i) => {
    text(k, M + W - 210, top - i * 11, { color: MUTED })
    text(v, M + W - 120, top - i * 11, { font: bold, align: 'right', width: 120 })
  })
  y = top - Math.max(sellerLines.length, meta.length) * 11 - 6
  hr(y)
  y -= 14

  // ── Buyer ───────────────────────────────────────────────────────────────────
  text('BILL TO / SHIP TO', M, y, { size: 7.5, font: bold, color: MUTED })
  y -= 12
  const buyerLines = [
    data.buyer.legalName ? `${data.buyer.legalName} (${data.buyer.name})` : data.buyer.name,
    ...data.buyer.addressLines,
    `Phone: ${data.buyer.phone}   Email: ${data.buyer.email}`,
    ...(data.buyer.gstin ? [`GSTIN: ${data.buyer.gstin}`] : []),
  ]
  buyerLines.forEach((l, i) => text(l, M, y - i * 11, { font: i === 0 ? bold : reg }))
  y -= buyerLines.length * 11 + 6
  hr(y)

  // ── Items table ─────────────────────────────────────────────────────────────
  const cols = [
    { k: '#', w: 16, align: 'left' as const },
    { k: 'Description', w: 167, align: 'left' as const },
    { k: 'HSN', w: 36, align: 'left' as const },
    { k: 'Qty', w: 22, align: 'right' as const },
    { k: 'Rate (incl.)', w: 58, align: 'right' as const },
    { k: 'Taxable', w: 58, align: 'right' as const },
    { k: 'CGST', w: 54, align: 'right' as const },
    { k: 'SGST', w: 54, align: 'right' as const },
    { k: 'Amount', w: W - 465, align: 'right' as const },
  ]
  const xs = cols.reduce<number[]>((acc, _col, i) => [...acc, i === 0 ? M : acc[i - 1]! + cols[i - 1]!.w], [])
  y -= 14
  page.drawRectangle({ x: M, y: y - 4, width: W, height: 16, color: rgb(0.94, 0.95, 0.93) })
  cols.forEach((c, i) => text(c.k, xs[i]! + (c.align === 'right' ? -3 : 3), y, { size: 7.5, font: bold, align: c.align, width: c.w }))
  y -= 14

  data.lines.forEach((l, idx) => {
    const desc = wrap(l.description, bold, 8, cols[1]!.w - 6)
    const detail = l.detail ? wrap(l.detail, reg, 7, cols[1]!.w - 6) : []
    const h = (desc.length + detail.length) * 10 + 8
    newPageIfNeeded(h)
    y -= 10
    text(String(idx + 1), xs[0]! + 3, y)
    desc.forEach((d, k) => text(d, xs[1]! + 3, y - k * 10, { size: 8, font: bold }))
    detail.forEach((d, k) => text(d, xs[1]! + 3, y - (desc.length + k) * 10, { size: 7, color: MUTED }))
    text(l.hsn, xs[2]! + 3, y)
    const half = (l.gstRate / 2).toString()
    const cells = [String(l.qty), money(l.unitPaise), money(l.taxablePaise), money(l.cgstPaise), money(l.sgstPaise), money(l.totalPaise)]
    cells.forEach((c, k) => text(c, xs[k + 3]! - 3, y, { align: 'right', width: cols[k + 3]!.w }))
    text(`@${half}%`, xs[6]! - 3, y - 10, { size: 6.5, color: MUTED, align: 'right', width: cols[6]!.w })
    text(`@${half}%`, xs[7]! - 3, y - 10, { size: 6.5, color: MUTED, align: 'right', width: cols[7]!.w })
    y -= h - 10
    hr(y)
  })

  // ── Totals ──────────────────────────────────────────────────────────────────
  const t = data.lines.reduce(
    (a, l) => ({ taxable: a.taxable + l.taxablePaise, cgst: a.cgst + l.cgstPaise, sgst: a.sgst + l.sgstPaise, total: a.total + l.totalPaise }),
    { taxable: 0, cgst: 0, sgst: 0, total: 0 },
  )
  newPageIfNeeded(110)
  y -= 16
  const rows: [string, string, boolean][] = [
    ['Taxable value', money(t.taxable), false],
    ['CGST', money(t.cgst), false],
    ['SGST', money(t.sgst), false],
    ['Total (incl. GST)', money(t.total), true],
  ]
  rows.forEach(([k, v, strong], i) => {
    text(k, M + W - 220, y - i * 13, { font: strong ? bold : reg, size: strong ? 10 : 8.5 })
    text(v, M + W - 110, y - i * 13, { font: strong ? bold : reg, size: strong ? 10 : 8.5, align: 'right', width: 110 })
  })
  const words = wrap(`Amount in words: ${amountInWords(t.total)}`, reg, 8.5, W - 240)
  words.forEach((w, i) => text(w, M, y - i * 11))
  y -= rows.length * 13 + 8
  hr(y)

  // ── Buy-back terms (kept with the invoice) ──────────────────────────────────
  const withTerms = data.lines.filter((l) => l.buybackTerms)
  if (withTerms.length) {
    y -= 14
    newPageIfNeeded(30)
    text('BUY-BACK TERMS (as on the date of purchase)', M, y, { size: 7.5, font: bold, color: MUTED })
    for (const l of withTerms) {
      const body = wrap(`${l.description}: ${l.buybackTerms}`, reg, 7.5, W)
      newPageIfNeeded(body.length * 10 + 4)
      y -= 11
      body.forEach((b, k) => text(b, M, y - k * 10, { size: 7.5 }))
      y -= (body.length - 1) * 10
    }
    y -= 6
    hr(y)
  }

  // ── Declaration ─────────────────────────────────────────────────────────────
  newPageIfNeeded(60)
  y -= 14
  const decl = [
    'Declaration: We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.',
    'Prices are inclusive of GST. Supply is intra-state (Rajasthan); CGST and SGST are charged. Tax is not payable on reverse charge.',
    'This is a computer-generated invoice and does not require a signature.',
  ]
  for (const d of decl) {
    const ls = wrap(d, reg, 7.5, W)
    ls.forEach((l, k) => text(l, M, y - k * 10, { size: 7.5, color: MUTED }))
    y -= ls.length * 10 + 2
  }
  text(`For ${data.seller.legalName}`, M, y - 14, { size: 8.5, font: bold, align: 'right', width: W })

  // Page numbers
  const pages = doc.getPages()
  pages.forEach((p, i) => {
    p.drawText(`${data.invoice.number} · Page ${i + 1} of ${pages.length}`, { x: M, y: 20, size: 7, font: reg, color: MUTED })
  })
  return doc.save()
}
