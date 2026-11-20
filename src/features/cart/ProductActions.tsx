import { Check, ShoppingBag } from 'lucide-react'
import { useEffect, useState } from 'react'
import { formatINR } from '@shared/money'
import { Button } from '@/components/ui/button'
import type { ProductDetail, ProductVariant } from '@/features/catalog/api'
import { effectivePrice } from '@/features/catalog/variants'
import { PincodeChecker } from '@/features/pincode/PincodeChecker'
import { WishlistButton } from '@/features/wishlist/WishlistButton'
import { cart, cartDrawer } from './cart-store'

function useAddToBag(variant: ProductVariant) {
  const [added, setAdded] = useState(false)
  useEffect(() => {
    if (!added) return
    const t = window.setTimeout(() => setAdded(false), 1800)
    return () => window.clearTimeout(t)
  }, [added])
  const add = () => {
    cart.add(variant.id, 1, variant.stock)
    setAdded(true)
    cartDrawer.open()
  }
  return { added, add, soldOut: variant.stock === 0 }
}

/** Add to bag + wishlist + pincode checker, and a sticky bar on mobile. */
export function ProductActions({ product, variant }: { product: ProductDetail; variant: ProductVariant }) {
  const { added, add, soldOut } = useAddToBag(variant)
  const { price } = effectivePrice(variant, product)

  return (
    <>
      <div className="mt-6 flex gap-3">
        <Button size="xl" className="flex-1" disabled={soldOut} onClick={add}>
          {soldOut ? (
            'Sold out'
          ) : added ? (
            <>
              <Check className="size-4" /> Added to bag
            </>
          ) : (
            <>
              <ShoppingBag className="size-4" /> Add to bag
            </>
          )}
        </Button>
        <WishlistButton productId={product.id} name={product.name} variant="button" />
      </div>
      <PincodeChecker className="mt-4" />

      {/* Sticky mobile CTA */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 border-t border-line bg-paper/95 px-4 py-3 backdrop-blur md:hidden">
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs text-ink-muted">{product.name}</p>
          <p className="text-base font-semibold text-ink">{formatINR(price)}</p>
        </div>
        <Button size="xl" disabled={soldOut} onClick={add} className="px-6">
          {soldOut ? 'Sold out' : added ? 'Added' : 'Add to bag'}
        </Button>
      </div>
    </>
  )
}
