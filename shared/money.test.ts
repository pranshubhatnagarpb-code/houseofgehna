import { describe, expect, it } from 'vitest'
import { amountInWords, discountPercent, formatINR, formatINRExact, numberToIndianWords } from './money.ts'

describe('formatINR', () => {
  it('uses Indian digit grouping and hides zero paise', () => {
    expect(formatINR(123_456_00)).toBe('₹1,23,456')
    expect(formatINR(1_999_00)).toBe('₹1,999')
  })
  it('shows paise when present', () => {
    expect(formatINR(1_999_50)).toBe('₹1,999.50')
    expect(formatINRExact(500_00)).toBe('₹500.00')
  })
})

describe('discountPercent', () => {
  it('rounds to a whole percent', () => {
    expect(discountPercent(2_999_00, 1_999_00)).toBe(33)
  })
  it('is 0 without a discount', () => {
    expect(discountPercent(1_000_00, 1_000_00)).toBe(0)
    expect(discountPercent(0, 0)).toBe(0)
  })
})

describe('Indian number words', () => {
  it('handles lakh and crore', () => {
    expect(numberToIndianWords(0)).toBe('Zero')
    expect(numberToIndianWords(115)).toBe('One Hundred Fifteen')
    expect(numberToIndianWords(1_23_456)).toBe('One Lakh Twenty Three Thousand Four Hundred Fifty Six')
    expect(numberToIndianWords(2_05_00_010)).toBe('Two Crore Five Lakh Ten')
  })
  it('formats invoice amounts', () => {
    expect(amountInWords(2_499_00)).toBe('Rupees Two Thousand Four Hundred Ninety Nine Only')
    expect(amountInWords(1_050)).toBe('Rupees Ten and Fifty Paise Only')
  })
})
