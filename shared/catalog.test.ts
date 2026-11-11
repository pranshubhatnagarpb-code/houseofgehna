import { describe, expect, it } from 'vitest'
import { clearFilters, countActiveFilters, emptyFilters, filtersToParams, parseFilters, toggleValue } from './catalog'

const parse = (qs: string) => parseFilters(new URLSearchParams(qs))

describe('parseFilters', () => {
  it('returns defaults for an empty query', () => {
    expect(parse('')).toEqual(emptyFilters())
  })

  it('reads comma lists and repeated keys, de-duplicated and lower-cased', () => {
    const f = parse('occasion=Wedding,festive&occasion=wedding&purity=925')
    expect(f.occasions).toEqual(['wedding', 'festive'])
    expect(f.purities).toEqual(['925'])
  })

  it('drops values that are not slugs or not known buckets', () => {
    const f = parse('category=rings,<script>,a b&price=under-1000,cheap')
    expect(f.categories).toEqual(['rings'])
    expect(f.prices).toEqual(['under-1000'])
  })

  it('accepts only known discount and sort values', () => {
    expect(parse('discount=20').minDiscount).toBe(20)
    expect(parse('discount=25').minDiscount).toBeNull()
    expect(parse('sort=price-asc').sort).toBe('price-asc')
    expect(parse('sort=random').sort).toBe('popular')
  })

  it('normalises the search text', () => {
    expect(parse('q=%20%20silver%20%20%20ring%20').q).toBe('silver ring')
    expect(parse(`q=${'x'.repeat(200)}`).q).toHaveLength(80)
  })
})

describe('filtersToParams', () => {
  it('omits defaults', () => {
    expect(filtersToParams(emptyFilters()).toString()).toBe('')
  })

  it('round-trips', () => {
    const qs = 'q=jhumka&category=earrings&purity=925&occasion=wedding%2Cfestive&price=1000-2000&discount=30&stock=1&sort=newest'
    const f = parse(qs)
    expect(parseFilters(filtersToParams(f))).toEqual(f)
    expect(filtersToParams(f).toString()).toBe(qs)
  })
})

describe('helpers', () => {
  it('counts active filters, ignoring sort and search', () => {
    expect(countActiveFilters(parse('q=x&sort=newest'))).toBe(0)
    expect(countActiveFilters(parse('purity=925,999&stock=1&discount=10'))).toBe(4)
  })

  it('clearFilters keeps sort and search', () => {
    const f = clearFilters(parse('q=ring&sort=newest&purity=925&stock=1'))
    expect(f).toEqual({ ...emptyFilters(), q: 'ring', sort: 'newest' })
  })

  it('toggleValue adds and removes', () => {
    expect(toggleValue(['a'], 'b')).toEqual(['a', 'b'])
    expect(toggleValue(['a', 'b'], 'a')).toEqual(['b'])
  })
})
