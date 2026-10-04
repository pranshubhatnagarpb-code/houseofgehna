/**
 * Money helpers. All amounts are integer paise (₹1 = 100 paise).
 * Pure TS — shared by the frontend and Supabase Edge Functions (Deno).
 */

const inrWhole = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})

const inrPaise = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/** ₹1,23,456 for whole rupees, ₹1,23,456.50 otherwise. The only place money is formatted. */
export function formatINR(paise: number): string {
  return paise % 100 === 0 ? inrWhole.format(paise / 100) : inrPaise.format(paise / 100)
}

/** Always two decimals, e.g. for invoice tables. */
export function formatINRExact(paise: number): string {
  return inrPaise.format(paise / 100)
}

export function rupeesToPaise(rupees: number): number {
  return Math.round(rupees * 100)
}

/** Whole-number discount percentage; 0 when there is no discount. */
export function discountPercent(mrpPaise: number, pricePaise: number): number {
  if (mrpPaise <= 0 || pricePaise >= mrpPaise) return 0
  return Math.round(((mrpPaise - pricePaise) / mrpPaise) * 100)
}

const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
  'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen',
]
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']

function belowHundred(n: number): string {
  if (n < 20) return ONES[n] ?? ''
  const t = TENS[Math.floor(n / 10)] ?? ''
  const o = ONES[n % 10] ?? ''
  return o ? `${t} ${o}` : t
}

function belowThousand(n: number): string {
  const h = Math.floor(n / 100)
  const rest = n % 100
  const parts: string[] = []
  if (h) parts.push(`${ONES[h]} Hundred`)
  if (rest) parts.push(belowHundred(rest))
  return parts.join(' ')
}

/** Indian numbering system (thousand, lakh, crore). 0 → "Zero". */
export function numberToIndianWords(n: number): string {
  if (!Number.isInteger(n) || n < 0) throw new Error('numberToIndianWords expects a non-negative integer')
  if (n === 0) return 'Zero'
  const crore = Math.floor(n / 10_000_000)
  const lakh = Math.floor((n % 10_000_000) / 100_000)
  const thousand = Math.floor((n % 100_000) / 1000)
  const rest = n % 1000
  const parts: string[] = []
  if (crore) parts.push(`${numberToIndianWords(crore)} Crore`)
  if (lakh) parts.push(`${belowHundred(lakh)} Lakh`)
  if (thousand) parts.push(`${belowHundred(thousand)} Thousand`)
  if (rest) parts.push(belowThousand(rest))
  return parts.join(' ')
}

/** "Rupees One Thousand Two Hundred and Fifty Paise Only" — for invoices. */
export function amountInWords(paise: number): string {
  const rupees = Math.floor(paise / 100)
  const p = paise % 100
  const r = `Rupees ${numberToIndianWords(rupees)}`
  return p ? `${r} and ${belowHundred(p)} Paise Only` : `${r} Only`
}
