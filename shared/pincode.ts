/**
 * Delivery serviceability. Mirrored in SQL by public.is_serviceable() — keep in sync.
 *
 * Rules, in order:
 *  1. Must be a valid 6-digit Indian pincode.
 *  2. Must be a Rajasthan pincode (301001–345999). Allow-list entries cannot override this.
 *  3. A 'deny' entry blocks it.
 *  4. Otherwise serviceable. ETA = entry's eta_text ?? store default.
 */

export const RAJASTHAN_PIN_MIN = 301001
export const RAJASTHAN_PIN_MAX = 345999

export interface PincodeRule {
  pincode: string
  rule: 'allow' | 'deny'
  etaText?: string | null
}

export type Serviceability =
  | { serviceable: true; etaText: string }
  | { serviceable: false; reason: 'invalid' | 'outside_rajasthan' | 'blocked'; message: string }

export function normalizePincode(input: string): string {
  return input.replace(/\s+/g, '')
}

export function isValidPincode(pincode: string): boolean {
  return /^[1-9][0-9]{5}$/.test(pincode)
}

export function isRajasthanPincode(pincode: string): boolean {
  if (!isValidPincode(pincode)) return false
  const n = Number(pincode)
  return n >= RAJASTHAN_PIN_MIN && n <= RAJASTHAN_PIN_MAX
}

export function checkServiceability(
  input: string,
  rule: PincodeRule | null | undefined,
  defaultEtaText: string,
): Serviceability {
  const pincode = normalizePincode(input)
  if (!isValidPincode(pincode)) {
    return { serviceable: false, reason: 'invalid', message: 'Please enter a valid 6-digit pincode.' }
  }
  if (!isRajasthanPincode(pincode)) {
    return {
      serviceable: false,
      reason: 'outside_rajasthan',
      message: 'We currently deliver only within Rajasthan.',
    }
  }
  if (rule && rule.pincode === pincode && rule.rule === 'deny') {
    return {
      serviceable: false,
      reason: 'blocked',
      message: 'Sorry, we do not deliver to this pincode yet.',
    }
  }
  const eta = rule && rule.pincode === pincode && rule.etaText ? rule.etaText : defaultEtaText
  return { serviceable: true, etaText: eta }
}
