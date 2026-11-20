import { describe, expect, it } from 'vitest'
import { parseCart } from './cart-store'
import { parseWishlist } from '../wishlist/wishlist-store'

const A = '11111111-1111-4111-8111-111111111111'
const B = '22222222-2222-4222-8222-222222222222'

describe('parseCart', () => {
  it('keeps valid lines, drops junk and duplicates, caps quantity', () => {
    expect(
      parseCart([{ variantId: A, qty: 2 }, { variantId: A, qty: 1 }, { variantId: 'nope', qty: 1 }, { variantId: B, qty: 99 }, { variantId: B, qty: 0 }, null, 'x']),
    ).toEqual([
      { variantId: A, qty: 2 },
      { variantId: B, qty: 10 },
    ])
  })
  it('handles non-arrays', () => {
    expect(parseCart({})).toEqual([])
    expect(parseCart(null)).toEqual([])
  })
})

describe('parseWishlist', () => {
  it('keeps unique uuids', () => {
    expect(parseWishlist([A, A, 'x', 3, B])).toEqual([A, B])
  })
})
