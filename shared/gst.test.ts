import { describe, expect, it } from 'vitest'
import { computeGst, splitInclusive } from './gst.ts'

describe('splitInclusive', () => {
  it('splits a 3% inclusive price into taxable + CGST + SGST', () => {
    // ₹1,030 incl. 3% → ₹1,000 taxable, ₹15 + ₹15
    expect(splitInclusive(1_030_00, 3)).toEqual({ taxablePaise: 1_000_00, cgstPaise: 15_00, sgstPaise: 15_00 })
  })
  it('gives the odd paisa to SGST so parts always reconcile', () => {
    const s = splitInclusive(1_999_00, 3)
    expect(s.taxablePaise + s.cgstPaise + s.sgstPaise).toBe(1_999_00)
    expect(s.sgstPaise - s.cgstPaise).toBeGreaterThanOrEqual(0)
    expect(s.sgstPaise - s.cgstPaise).toBeLessThanOrEqual(1)
  })
  it('handles 0% and zero amounts', () => {
    expect(splitInclusive(500_00, 0)).toEqual({ taxablePaise: 500_00, cgstPaise: 0, sgstPaise: 0 })
    expect(splitInclusive(0, 3)).toEqual({ taxablePaise: 0, cgstPaise: 0, sgstPaise: 0 })
  })
  it('rejects non-integer paise', () => {
    expect(() => splitInclusive(10.5, 3)).toThrow()
  })
})

describe('computeGst', () => {
  const lines = [
    { sku: 'A', grossPaise: 1_299_00, ratePercent: 3 },
    { sku: 'B', grossPaise: 2_499_00 * 2, ratePercent: 3 },
    { sku: 'SHIP', grossPaise: 99_00, ratePercent: 18 },
  ]

  for (const mode of ['line', 'invoice'] as const) {
    it(`reconciles exactly in ${mode} mode`, () => {
      const { lines: out, totals } = computeGst(lines, mode)
      for (const l of out) expect(l.taxablePaise + l.cgstPaise + l.sgstPaise).toBe(l.grossPaise)
      expect(totals.grossPaise).toBe(1_299_00 + 4_998_00 + 99_00)
      expect(totals.taxablePaise + totals.cgstPaise + totals.sgstPaise).toBe(totals.grossPaise)
      expect(out[0]!.sku).toBe('A')
    })
  }

  it('invoice mode taxes each rate group once', () => {
    const { lines: out } = computeGst(lines, 'invoice')
    const group3 = splitInclusive(1_299_00 + 4_998_00, 3)
    const tax3 = out.slice(0, 2).reduce((t, l) => t + l.cgstPaise + l.sgstPaise, 0)
    expect(tax3).toBe(group3.cgstPaise + group3.sgstPaise)
  })
})
