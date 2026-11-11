import { Phone } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { ProductDetail, ProductVariant } from '@/features/catalog/api'
import { telHref, useStoreSettings } from '@/lib/store-settings'

/**
 * Buy buttons on the product page. Phase 2 placeholder: online ordering arrives
 * with the cart in Phase 3; until then shoppers can call the showroom.
 */
export function ProductActions({ variant }: { product: ProductDetail; variant: ProductVariant }) {
  const { settings } = useStoreSettings()
  return (
    <div className="mt-6 grid gap-3">
      <Button size="xl" disabled>
        {variant.stock === 0 ? 'Sold out' : 'Online ordering opens soon'}
      </Button>
      <Button asChild size="xl" variant="outline" className="border-brand text-brand">
        <a href={telHref(settings.phone)}>
          <Phone className="size-4" /> Call to order
        </a>
      </Button>
    </div>
  )
}
