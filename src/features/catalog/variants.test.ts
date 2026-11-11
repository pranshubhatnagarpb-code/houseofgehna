import { describe, expect, it } from 'vitest'
import { defaultVariant, dimensionValues, effectivePrice, isValueInStock, selectValue, variantLabel, type VariantLike } from './variants'

const v = (id: string, o: Partial<VariantLike>): VariantLike => ({
  id, sku: id.toUpperCase(), size: null, length: null, finish: null, mrp_paise: null, price_paise: null, stock: 1, ...o,
})

describe('variants', () => {
  const sizes = [v('a', { size: '6', stock: 0 }), v('b', { size: '8' }), v('c', { size: '10', stock: 0 })]

  it('only lists dimensions that vary', () => {
    expect(dimensionValues(sizes)).toEqual([{ dim: 'size', values: ['6', '8', '10'] }])
    expect(dimensionValues([v('x', { finish: 'Silver' })])).toEqual([])
  })

  it('defaults to the first in-stock variant', () => {
    expect(defaultVariant(sizes)?.id).toBe('b')
    expect(defaultVariant([v('z', { stock: 0 })])?.id).toBe('z')
  })

  it('inherits and caps prices', () => {
    const p = { price_paise: 1000, mrp_paise: 1500 }
    expect(effectivePrice(v('a', {}), p)).toEqual({ price: 1000, mrp: 1500 })
    expect(effectivePrice(v('a', { price_paise: 1200 }), p)).toEqual({ price: 1200, mrp: 1500 })
    expect(effectivePrice(v('a', { price_paise: 2000 }), p)).toEqual({ price: 2000, mrp: 2000 })
  })

  it('selects across two dimensions, keeping the other choice when possible', () => {
    const grid = [
      v('s-16', { finish: 'Silver', length: '16 in' }),
      v('s-18', { finish: 'Silver', length: '18 in' }),
      v('g-16', { finish: 'Gold Polish', length: '16 in', stock: 0 }),
      v('g-18', { finish: 'Gold Polish', length: '18 in' }),
    ]
    const s18 = grid[1]!
    expect(selectValue(grid, s18, 'finish', 'Gold Polish').id).toBe('g-18')
    // 16 in gold is sold out → still lands on an in-stock gold variant
    expect(selectValue(grid, grid[0]!, 'finish', 'Gold Polish').id).toBe('g-18')
    expect(isValueInStock(grid, grid[2]!, 'length', '16 in')).toBe(false)
    expect(isValueInStock(grid, s18, 'length', '16 in')).toBe(true)
  })

  it('labels variants', () => {
    expect(variantLabel({ size: '8', length: null, finish: 'Gold Polish' })).toBe('Size 8 · Gold Polish')
    expect(variantLabel({ size: null, length: null, finish: null })).toBe('')
  })
})
