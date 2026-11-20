import { useQuery } from '@tanstack/react-query'
import { useCallback } from 'react'
import { variantLabel, effectivePrice } from '@/features/catalog/variants'
import { getSupabase } from '@/lib/supabase'
import type { CartLine } from './cart-store'

/** A cart line joined with live price/stock from the database. */
export interface CartItem {
  variantId: string
  qty: number
  sku: string
  label: string
  pricePaise: number
  mrpPaise: number
  stock: number
  productId: string
  slug: string
  name: string
  imagePath: string | null
  imageAlt: string
}

interface VariantRow {
  id: string
  sku: string
  size: string | null
  length: string | null
  finish: string | null
  mrp_paise: number | null
  price_paise: number | null
  stock: number
  product: {
    id: string
    slug: string
    name: string
    price_paise: number
    mrp_paise: number
    images: { path: string; alt: string; sort_order: number; variant_id: string | null }[]
  }
}

async function fetchCartItems(lines: CartLine[]): Promise<{ items: CartItem[]; missing: string[] }> {
  if (lines.length === 0) return { items: [], missing: [] }
  const { data, error } = await getSupabase()
    .from('product_variants')
    .select(
      'id, sku, size, length, finish, mrp_paise, price_paise, stock, product:products!inner(id, slug, name, price_paise, mrp_paise, images:product_images(path, alt, sort_order, variant_id))',
    )
    .in(
      'id',
      lines.map((l) => l.variantId),
    )
  if (error) throw error
  const rows = (data ?? []) as unknown as VariantRow[]
  const items: CartItem[] = []
  const missing: string[] = []
  for (const line of lines) {
    const v = rows.find((r) => r.id === line.variantId)
    if (!v) {
      missing.push(line.variantId)
      continue
    }
    const { price, mrp } = effectivePrice(v, v.product)
    const imgs = [...v.product.images].sort((a, b) => a.sort_order - b.sort_order)
    const img = imgs.find((i) => i.variant_id === v.id) ?? imgs.find((i) => i.variant_id === null) ?? imgs[0]
    items.push({
      variantId: v.id,
      qty: line.qty,
      sku: v.sku,
      label: variantLabel(v),
      pricePaise: price,
      mrpPaise: mrp,
      stock: v.stock,
      productId: v.product.id,
      slug: v.product.slug,
      name: v.product.name,
      imagePath: img?.path ?? null,
      imageAlt: img?.alt || v.product.name,
    })
  }
  return { items, missing }
}

/** Live cart. Fetched fresh whenever the bag opens (staleTime 0); the server re-checks at checkout. */
export function useCartItems(lines: CartLine[], enabled = true) {
  // Quantities change locally without refetching; merge them in.
  const select = useCallback(
    (d: { items: CartItem[]; missing: string[] }) => ({
      missing: d.missing,
      items: d.items.map((i) => ({ ...i, qty: lines.find((l) => l.variantId === i.variantId)?.qty ?? i.qty })),
    }),
    [lines],
  )
  return useQuery({
    queryKey: ['cart-items', lines.map((l) => l.variantId).sort()],
    queryFn: () => fetchCartItems(lines),
    enabled,
    staleTime: 0,
    select,
  })
}

export function cartTotals(items: CartItem[]) {
  const subtotal = items.reduce((n, i) => n + i.pricePaise * Math.min(i.qty, i.stock), 0)
  const mrpTotal = items.reduce((n, i) => n + i.mrpPaise * Math.min(i.qty, i.stock), 0)
  return { subtotal, savings: mrpTotal - subtotal }
}
