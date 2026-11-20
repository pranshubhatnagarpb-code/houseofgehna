/**
 * Builds order lines from live database rows: prices, stock and GST all come from the
 * server, never from the browser. Used by the create-order Edge Function.
 */
import { computeGst, type GstRoundingMode } from './gst.ts'

export interface VariantForOrder {
  id: string
  sku: string
  size: string | null
  length: string | null
  finish: string | null
  price_paise: number | null
  mrp_paise: number | null
  stock: number
  is_active: boolean
  product: {
    id: string
    name: string
    price_paise: number
    mrp_paise: number
    hsn_code: string
    gst_rate: number
    buyback_policy: string
    is_active: boolean
  }
}

export interface OrderLine {
  product_id: string
  variant_id: string
  product_name: string
  variant_label: string | null
  sku: string
  buyback_policy: string | null
  qty: number
  unit_price_paise: number
  unit_mrp_paise: number
  line_total_paise: number
  hsn_code: string
  gst_rate: number
  taxable_paise: number
  cgst_paise: number
  sgst_paise: number
}

export type BuildResult =
  | { ok: true; lines: OrderLine[]; subtotalPaise: number }
  | { ok: false; problems: { variantId: string; reason: 'unavailable' | 'out_of_stock' | 'insufficient_stock'; available?: number; name?: string }[] }

export function variantLabelOf(v: Pick<VariantForOrder, 'size' | 'length' | 'finish'>): string {
  return [v.size && `Size ${v.size}`, v.length, v.finish].filter(Boolean).join(' · ')
}

export function buildOrderLines(
  items: { variantId: string; qty: number }[],
  variants: VariantForOrder[],
  rounding: GstRoundingMode,
): BuildResult {
  const problems: Extract<BuildResult, { ok: false }>['problems'] = []
  const merged = new Map<string, number>()
  for (const i of items) merged.set(i.variantId, (merged.get(i.variantId) ?? 0) + i.qty)

  const draft: Omit<OrderLine, 'taxable_paise' | 'cgst_paise' | 'sgst_paise'>[] = []
  for (const [variantId, qty] of merged) {
    const v = variants.find((x) => x.id === variantId)
    if (!v || !v.is_active || !v.product.is_active) {
      problems.push({ variantId, reason: 'unavailable' })
      continue
    }
    if (v.stock <= 0) {
      problems.push({ variantId, reason: 'out_of_stock', name: v.product.name })
      continue
    }
    if (v.stock < qty) {
      problems.push({ variantId, reason: 'insufficient_stock', available: v.stock, name: v.product.name })
      continue
    }
    const unit = Number(v.price_paise ?? v.product.price_paise)
    const mrp = Math.max(Number(v.mrp_paise ?? v.product.mrp_paise), unit)
    draft.push({
      product_id: v.product.id,
      variant_id: v.id,
      product_name: v.product.name,
      variant_label: variantLabelOf(v) || null,
      sku: v.sku,
      buyback_policy: v.product.buyback_policy || null,
      qty,
      unit_price_paise: unit,
      unit_mrp_paise: mrp,
      line_total_paise: unit * qty,
      hsn_code: v.product.hsn_code,
      gst_rate: Number(v.product.gst_rate),
    })
  }
  if (problems.length) return { ok: false, problems }

  const gst = computeGst(
    draft.map((d) => ({ ...d, grossPaise: d.line_total_paise, ratePercent: d.gst_rate })),
    rounding,
  )
  const lines: OrderLine[] = draft.map((d, i) => {
    const g = gst.lines[i]!
    return { ...d, taxable_paise: g.taxablePaise, cgst_paise: g.cgstPaise, sgst_paise: g.sgstPaise }
  })
  return { ok: true, lines, subtotalPaise: gst.totals.grossPaise }
}
