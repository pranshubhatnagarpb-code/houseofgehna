import { describe, expect, it } from 'vitest'
import { checkServiceability, isRajasthanPincode } from './pincode.ts'

const ETA = 'Delivered in 3–5 days'

describe('isRajasthanPincode', () => {
  it('accepts the Rajasthan range boundaries', () => {
    expect(isRajasthanPincode('301001')).toBe(true)
    expect(isRajasthanPincode('313001')).toBe(true)
    expect(isRajasthanPincode('345999')).toBe(true)
  })
  it('rejects outside the range and malformed input', () => {
    expect(isRajasthanPincode('301000')).toBe(false)
    expect(isRajasthanPincode('346000')).toBe(false)
    expect(isRajasthanPincode('110001')).toBe(false)
    expect(isRajasthanPincode('31300')).toBe(false)
    expect(isRajasthanPincode('013001')).toBe(false)
  })
})

describe('checkServiceability', () => {
  it('serves Udaipur with the default ETA', () => {
    expect(checkServiceability('313 001', null, ETA)).toEqual({ serviceable: true, etaText: ETA })
  })
  it('uses a pincode-specific ETA from an allow entry', () => {
    const r = checkServiceability('313001', { pincode: '313001', rule: 'allow', etaText: 'Next-day delivery' }, ETA)
    expect(r).toEqual({ serviceable: true, etaText: 'Next-day delivery' })
  })
  it('blocks deny-listed Rajasthan pincodes', () => {
    const r = checkServiceability('342001', { pincode: '342001', rule: 'deny' }, ETA)
    expect(r.serviceable).toBe(false)
    if (!r.serviceable) expect(r.reason).toBe('blocked')
  })
  it('never lets an allow entry override the Rajasthan range', () => {
    const r = checkServiceability('110001', { pincode: '110001', rule: 'allow' }, ETA)
    expect(r.serviceable).toBe(false)
    if (!r.serviceable) expect(r.reason).toBe('outside_rajasthan')
  })
  it('flags invalid input', () => {
    const r = checkServiceability('abc', null, ETA)
    expect(r.serviceable).toBe(false)
    if (!r.serviceable) expect(r.reason).toBe('invalid')
  })
})
