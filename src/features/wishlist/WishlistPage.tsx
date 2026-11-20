import { useQuery } from '@tanstack/react-query'
import { Heart } from 'lucide-react'
import { Link } from 'react-router'
import { Breadcrumbs } from '@/components/Breadcrumbs'
import { ProductGrid, ProductGridSkeleton } from '@/components/ProductGrid'
import { Button } from '@/components/ui/button'
import type { ListingProduct } from '@/features/catalog/api'
import { usePageMeta } from '@/lib/seo'
import { getSupabase } from '@/lib/supabase'
import { useWishlist } from './wishlist-store'

const COLUMNS =
  'id, slug, name, category_slug, category_name, metal, purity, price_paise, mrp_paise, discount_percent, in_stock, variant_count, rating_avg, rating_count, image_paths, image_alts, is_featured'

async function fetchWishlistProducts(ids: string[]): Promise<ListingProduct[]> {
  if (ids.length === 0) return []
  const { data, error } = await getSupabase().from('product_listing').select(COLUMNS).in('id', ids)
  if (error) throw error
  const rows = (data ?? []) as unknown as ListingProduct[]
  // Keep the order the shopper saved them in (newest first).
  return ids.flatMap((id) => {
    const r = rows.find((p) => p.id === id)
    return r ? [{ ...r, rating_avg: Number(r.rating_avg), total_count: rows.length }] : []
  })
}

export function WishlistPage() {
  const ids = useWishlist()
  const query = useQuery({ queryKey: ['wishlist-products', ids], queryFn: () => fetchWishlistProducts(ids) })
  usePageMeta('Wishlist')

  return (
    <div className="container-page py-8 md:py-12">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Wishlist' }]} />
      <h1 className="heading-caps mt-4 text-3xl md:text-5xl">Wishlist</h1>
      <p className="mt-2 text-sm text-ink-muted">Saved on this device. Sign in at checkout to keep it on your account.</p>
      <div className="mt-8">
        {ids.length === 0 ? (
          <div className="rounded-md bg-ivory p-10 text-center">
            <Heart className="mx-auto size-8 text-brand" aria-hidden />
            <p className="mt-3 text-ink">Nothing saved yet. Tap the heart on any piece to keep it here.</p>
            <Button asChild size="xl" className="mt-5">
              <Link to="/collections/all">Browse jewellery</Link>
            </Button>
          </div>
        ) : query.isPending ? (
          <ProductGridSkeleton count={Math.min(ids.length, 8)} />
        ) : query.isError ? (
          <p className="text-ink-muted">We could not load your wishlist just now.</p>
        ) : (
          <ProductGrid products={query.data ?? []} />
        )}
      </div>
    </div>
  )
}
