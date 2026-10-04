/**
 * GST maths for GST-INCLUSIVE prices, intra-state (CGST + SGST) only.
 * All amounts are integer paise; rates are percentages (3 = 3%).
 *
 * Per line:  taxable = round(gross × 100 / (100 + rate))
 *            tax     = gross − taxable
 *            cgst    = floor(tax / 2), sgst = tax − cgst
 * so gross = taxable + cgst + sgst exactly, for every line and in total.
 *
 * Rounding mode (store setting, pending CA confirmation):
 *  - 'line':    each line is split independently (default).
 *  - 'invoice': lines are grouped by rate, the split is done once per group,
 *               then distributed back to lines proportionally (largest remainder).
 */

export type GstRoundingMode = 'line' | 'invoice'

export interface GstLineInput {
  grossPaise: number
  ratePercent: number
}

export interface GstSplit {
  taxablePaise: number
  cgstPaise: number
  sgstPaise: number
}

export type GstLine<T extends GstLineInput = GstLineInput> = T & GstSplit

export interface GstTotals extends GstSplit {
  grossPaise: number
}

function assertPaise(n: number, label: string) {
  if (!Number.isSafeInteger(n) || n < 0) throw new Error(`${label} must be a non-negative integer (paise)`)
}

/** Split one GST-inclusive amount. */
export function splitInclusive(grossPaise: number, ratePercent: number): GstSplit {
  assertPaise(grossPaise, 'grossPaise')
  if (!(ratePercent >= 0 && ratePercent <= 28)) throw new Error('ratePercent out of range')
  // Work in basis points so rates like 1.5% stay exact.
  const rateBp = Math.round(ratePercent * 100)
  const taxablePaise = Math.round((grossPaise * 10_000) / (10_000 + rateBp))
  const tax = grossPaise - taxablePaise
  const cgstPaise = Math.floor(tax / 2)
  return { taxablePaise, cgstPaise, sgstPaise: tax - cgstPaise }
}

/** Distribute `total` across `weights` proportionally; parts sum exactly to `total`. */
function allocate(total: number, weights: number[]): number[] {
  const sum = weights.reduce((a, b) => a + b, 0)
  if (sum === 0) return weights.map(() => 0)
  const raw = weights.map((w) => (total * w) / sum)
  const floored = raw.map(Math.floor)
  let remainder = total - floored.reduce((a, b) => a + b, 0)
  const order = raw
    .map((r, i) => ({ i, frac: r - Math.floor(r) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i)
  for (const { i } of order) {
    if (remainder <= 0) break
    floored[i] = (floored[i] ?? 0) + 1
    remainder--
  }
  return floored
}

export function computeGst<T extends GstLineInput>(
  lines: T[],
  mode: GstRoundingMode = 'line',
): { lines: GstLine<T>[]; totals: GstTotals } {
  let result: GstLine<T>[]

  if (mode === 'line') {
    result = lines.map((l) => ({ ...l, ...splitInclusive(l.grossPaise, l.ratePercent) }))
  } else {
    result = lines.map((l) => ({ ...l, taxablePaise: 0, cgstPaise: 0, sgstPaise: 0 }))
    const groups = new Map<number, number[]>()
    lines.forEach((l, i) => {
      assertPaise(l.grossPaise, 'grossPaise')
      const idx = groups.get(l.ratePercent) ?? []
      idx.push(i)
      groups.set(l.ratePercent, idx)
    })
    for (const [rate, idx] of groups) {
      const weights = idx.map((i) => lines[i]!.grossPaise)
      const group = splitInclusive(weights.reduce((a, b) => a + b, 0), rate)
      const cgst = allocate(group.cgstPaise, weights)
      const sgst = allocate(group.sgstPaise, weights)
      idx.forEach((lineIdx, k) => {
        const line = result[lineIdx]!
        line.cgstPaise = cgst[k]!
        line.sgstPaise = sgst[k]!
        line.taxablePaise = line.grossPaise - line.cgstPaise - line.sgstPaise
      })
    }
  }

  const totals = result.reduce<GstTotals>(
    (t, l) => ({
      grossPaise: t.grossPaise + l.grossPaise,
      taxablePaise: t.taxablePaise + l.taxablePaise,
      cgstPaise: t.cgstPaise + l.cgstPaise,
      sgstPaise: t.sgstPaise + l.sgstPaise,
    }),
    { grossPaise: 0, taxablePaise: 0, cgstPaise: 0, sgstPaise: 0 },
  )
  return { lines: result, totals }
}
