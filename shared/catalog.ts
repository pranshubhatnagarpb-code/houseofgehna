/**
 * Storefront filter + sort state, kept in the URL query string.
 * Price buckets and sort keys mirror SQL list_products() — keep them in sync.
 *
 *   /collections/rings?purity=925&occasion=wedding,festive&price=1000-2000&discount=20&stock=1&sort=price-asc
 */

export const SORT_OPTIONS = [
  { value: 'popular', label: 'Most popular' },
  { value: 'newest', label: 'Newest first' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
  { value: 'discount', label: 'Biggest discount' },
] as const

export type SortValue = (typeof SORT_OPTIONS)[number]['value']
export const DEFAULT_SORT: SortValue = 'popular'

export const PRICE_BUCKETS = [
  { value: 'under-1000', label: 'Under ₹1,000' },
  { value: '1000-2000', label: '₹1,000 – ₹2,000' },
  { value: '2000-5000', label: '₹2,000 – ₹5,000' },
  { value: '5000-plus', label: 'Above ₹5,000' },
] as const

export type PriceBucket = (typeof PRICE_BUCKETS)[number]['value']

export const DISCOUNT_OPTIONS = [10, 20, 30, 50] as const

export interface CatalogFilters {
  categories: string[]
  purities: string[]
  occasions: string[]
  genders: string[]
  prices: PriceBucket[]
  minDiscount: number | null
  inStock: boolean
  sort: SortValue
  q: string
}

/** Multi-select groups, in display order, with their URL keys. */
export const LIST_KEYS = {
  categories: 'category',
  purities: 'purity',
  occasions: 'occasion',
  genders: 'gender',
  prices: 'price',
} as const satisfies Record<string, string>

export type ListFilterKey = keyof typeof LIST_KEYS

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const MAX_VALUES = 20
const MAX_QUERY = 80

function readList(params: URLSearchParams, key: string): string[] {
  const out: string[] = []
  for (const raw of params.getAll(key)) {
    for (const part of raw.split(',')) {
      const v = part.trim().toLowerCase()
      if (SLUG.test(v) && !out.includes(v)) out.push(v)
    }
  }
  return out.slice(0, MAX_VALUES)
}

const isSort = (v: string | null): v is SortValue => SORT_OPTIONS.some((o) => o.value === v)
const isBucket = (v: string): v is PriceBucket => PRICE_BUCKETS.some((b) => b.value === v)

export function emptyFilters(): CatalogFilters {
  return {
    categories: [],
    purities: [],
    occasions: [],
    genders: [],
    prices: [],
    minDiscount: null,
    inStock: false,
    sort: DEFAULT_SORT,
    q: '',
  }
}

export function parseFilters(params: URLSearchParams): CatalogFilters {
  const sort = params.get('sort')
  const discount = Number(params.get('discount'))
  return {
    categories: readList(params, LIST_KEYS.categories),
    purities: readList(params, LIST_KEYS.purities),
    occasions: readList(params, LIST_KEYS.occasions),
    genders: readList(params, LIST_KEYS.genders),
    prices: readList(params, LIST_KEYS.prices).filter(isBucket),
    minDiscount: (DISCOUNT_OPTIONS as readonly number[]).includes(discount) ? discount : null,
    inStock: params.get('stock') === '1',
    sort: isSort(sort) ? sort : DEFAULT_SORT,
    q: (params.get('q') ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_QUERY),
  }
}

/** Canonical query string: defaults omitted, stable key order. */
export function filtersToParams(f: CatalogFilters): URLSearchParams {
  const p = new URLSearchParams()
  if (f.q) p.set('q', f.q)
  for (const k of Object.keys(LIST_KEYS) as ListFilterKey[]) {
    if (f[k].length) p.set(LIST_KEYS[k], f[k].join(','))
  }
  if (f.minDiscount != null) p.set('discount', String(f.minDiscount))
  if (f.inStock) p.set('stock', '1')
  if (f.sort !== DEFAULT_SORT) p.set('sort', f.sort)
  return p
}

/** Number of active filter selections (sort and search text are not filters). */
export function countActiveFilters(f: CatalogFilters): number {
  return (
    f.categories.length +
    f.purities.length +
    f.occasions.length +
    f.genders.length +
    f.prices.length +
    (f.minDiscount != null ? 1 : 0) +
    (f.inStock ? 1 : 0)
  )
}

/** Clears every filter but keeps the sort order and search text. */
export function clearFilters(f: CatalogFilters): CatalogFilters {
  return { ...emptyFilters(), sort: f.sort, q: f.q }
}

export function toggleValue<T extends string>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value]
}
