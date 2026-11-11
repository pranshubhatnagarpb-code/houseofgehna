/**
 * Variant selection for the product page. A variant may vary by size, length and/or
 * finish; each has its own stock and optional price/MRP override (null = inherit).
 */

export const DIMENSIONS = ['size', 'length', 'finish'] as const
export type Dimension = (typeof DIMENSIONS)[number]

export const DIMENSION_LABEL: Record<Dimension, string> = { size: 'Size', length: 'Length', finish: 'Finish' }

export interface VariantLike {
  id: string
  sku: string
  size: string | null
  length: string | null
  finish: string | null
  mrp_paise: number | null
  price_paise: number | null
  stock: number
}

export function effectivePrice(v: VariantLike, product: { price_paise: number; mrp_paise: number }) {
  const price = v.price_paise ?? product.price_paise
  const mrp = Math.max(v.mrp_paise ?? product.mrp_paise, price)
  return { price, mrp }
}

/** Dimensions that actually vary, each with its distinct values in variant order. */
export function dimensionValues(variants: VariantLike[]): { dim: Dimension; values: string[] }[] {
  return DIMENSIONS.map((dim) => {
    const values: string[] = []
    for (const v of variants) {
      const val = v[dim]
      if (val && !values.includes(val)) values.push(val)
    }
    return { dim, values }
  }).filter((d) => d.values.length > 1)
}

export function defaultVariant<T extends VariantLike>(variants: T[]): T | undefined {
  return variants.find((v) => v.stock > 0) ?? variants[0]
}

const matchesOthers = (v: VariantLike, current: VariantLike, dim: Dimension, dims: Dimension[]) =>
  dims.every((d) => d === dim || v[d] === current[d])

/** The variant to switch to when the shopper picks `value` for `dim`. */
export function selectValue<T extends VariantLike>(variants: T[], current: T, dim: Dimension, value: string): T {
  const dims = dimensionValues(variants).map((d) => d.dim)
  const withValue = variants.filter((v) => v[dim] === value)
  return (
    withValue.find((v) => matchesOthers(v, current, dim, dims) && v.stock > 0) ??
    withValue.find((v) => v.stock > 0) ??
    withValue.find((v) => matchesOthers(v, current, dim, dims)) ??
    withValue[0] ??
    current
  )
}

/** Whether picking `value` would lead to something in stock (used to disable OOS options). */
export function isValueInStock(variants: VariantLike[], current: VariantLike, dim: Dimension, value: string): boolean {
  const dims = dimensionValues(variants).map((d) => d.dim)
  const withValue = variants.filter((v) => v[dim] === value)
  const sameOthers = withValue.filter((v) => matchesOthers(v, current, dim, dims))
  return (sameOthers.length ? sameOthers : withValue).some((v) => v.stock > 0)
}

/** "Size 8 · 18 in · Gold Polish" — also used for cart lines and order items. */
export function variantLabel(v: Pick<VariantLike, Dimension>): string {
  return [v.size && `Size ${v.size}`, v.length, v.finish].filter(Boolean).join(' · ')
}
