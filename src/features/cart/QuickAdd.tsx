import { X } from 'lucide-react'
import { useState } from 'react'
import type { ListingProduct } from '@/features/catalog/api'
import { variantLabel, type VariantLike } from '@/features/catalog/variants'
import { getSupabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { cart, cartDrawer } from './cart-store'

async function fetchVariants(productId: string): Promise<VariantLike[]> {
  const { data, error } = await getSupabase()
    .from('product_variants')
    .select('id, sku, size, length, finish, mrp_paise, price_paise, stock, sort_order')
    .eq('product_id', productId)
    .order('sort_order')
  if (error) throw error
  return (data ?? []) as VariantLike[]
}

/** "Quick add" on product cards: adds directly, or shows a variant picker over the photo. */
export function QuickAdd({ product }: { product: ListingProduct }) {
  const [variants, setVariants] = useState<VariantLike[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)

  if (!product.in_stock) return null

  const add = (v: VariantLike) => {
    cart.add(v.id, 1, v.stock)
    setVariants(null)
    cartDrawer.open()
  }

  const start = async () => {
    setBusy(true)
    setError(false)
    try {
      const vs = await fetchVariants(product.id)
      const inStock = vs.filter((v) => v.stock > 0)
      if (vs.length === 1 && inStock[0]) add(inStock[0])
      else setVariants(vs)
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={start}
        disabled={busy}
        className="mt-2 h-9 w-full rounded-md border border-brand/40 text-xs font-semibold tracking-[0.12em] text-brand uppercase transition-colors hover:bg-brand hover:text-white disabled:opacity-60"
      >
        {busy ? 'Adding…' : error ? 'Try again' : 'Quick add'}
      </button>
      {variants && (
        <div className="absolute inset-x-0 top-0 z-10 flex aspect-[4/5] flex-col justify-end rounded-md bg-paper/95 p-3 backdrop-blur-sm" role="dialog" aria-label={`Choose an option for ${product.name}`}>
          <button type="button" onClick={() => setVariants(null)} aria-label="Close" className="absolute top-2 right-2 rounded-full p-1.5 text-ink-muted hover:text-ink">
            <X className="size-4" />
          </button>
          <p className="mb-2 text-xs font-semibold tracking-[0.12em] text-ink uppercase">Choose option</p>
          <div className="flex flex-wrap gap-1.5">
            {variants.map((v) => (
              <button
                key={v.id}
                type="button"
                disabled={v.stock === 0}
                onClick={() => add(v)}
                className={cn(
                  'min-h-9 rounded border border-line bg-paper px-2.5 text-xs text-ink hover:border-brand',
                  v.stock === 0 && 'cursor-not-allowed text-ink-muted line-through opacity-60',
                )}
              >
                {variantLabel(v).replace(/^Size /, '') || v.sku}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  )
}
