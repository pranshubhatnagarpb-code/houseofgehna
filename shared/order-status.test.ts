import { describe, expect, it } from 'vitest'
import { canTransition } from './order-status.ts'

describe('order transitions', () => {
  it('follows the fulfilment path', () => {
    expect(canTransition('paid', 'packed')).toBe(true)
    expect(canTransition('packed', 'shipped')).toBe(true)
    expect(canTransition('shipped', 'delivered')).toBe(true)
  })
  it('never marks paid by hand or skips steps', () => {
    expect(canTransition('placed', 'paid')).toBe(false)
    expect(canTransition('paid', 'shipped')).toBe(false)
  })
  it('allows cancellation only before delivery', () => {
    expect(canTransition('shipped', 'cancelled')).toBe(true)
    expect(canTransition('delivered', 'cancelled')).toBe(false)
  })
})
