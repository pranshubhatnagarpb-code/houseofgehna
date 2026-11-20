import { Link } from 'react-router'
import type { ListingProduct } from '@/features/catalog/api'
import { QuickAdd } from '@/features/cart/QuickAdd'
import { WishlistButton } from '@/features/wishlist/WishlistButton'
import { imageSrcSet, imageUrl } from '@/lib/images'
import { cn } from '@/lib/utils'
import { Price } from './Price'
import { RatingChip } from './RatingChip'

interface ProductCardProps {
  product: ListingProduct
  /** First row of a page: load eagerly for LCP. */
  priority?: boolean
}

export function ProductCard({ product: p, priority = false }: ProductCardProps) {
  const [primary, hover] = p.image_paths
  return (
    <article className="group relative flex h-full flex-col">
      <Link to={`/products/${p.slug}`} className="block overflow-hidden rounded-md bg-ivory">
        <span className="relative block aspect-[4/5]">
          {primary ? (
            <img
              src={imageUrl(primary)}
              srcSet={imageSrcSet(primary)}
              sizes="(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw"
              alt={p.image_alts[0] || p.name}
              width={800}
              height={1000}
              loading={priority ? 'eager' : 'lazy'}
              fetchPriority={priority ? 'high' : undefined}
              decoding="async"
              className={cn(
                'absolute inset-0 size-full object-cover transition-opacity duration-300',
                hover && 'md:group-hover:opacity-0',
                !p.in_stock && 'opacity-70',
              )}
            />
          ) : (
            <span className="absolute inset-0 flex items-center justify-center text-xs text-ink-muted">Photo coming soon</span>
          )}
          {hover && (
            <img
              src={imageUrl(hover)}
              alt=""
              width={800}
              height={1000}
              loading="lazy"
              decoding="async"
              className="absolute inset-0 hidden size-full object-cover opacity-0 transition-opacity duration-300 md:block md:group-hover:opacity-100"
            />
          )}
        </span>
        {p.discount_percent > 0 && p.in_stock && (
          <span className="absolute top-2 left-2 rounded-sm bg-logo-red px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-white uppercase">
            Sale
          </span>
        )}
        {!p.in_stock && (
          <span className="absolute top-2 left-2 rounded-sm bg-ink/80 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-white uppercase">
            Sold out
          </span>
        )}
      </Link>
      <WishlistButton productId={p.id} name={p.name} className="absolute top-2 right-2" />
      <div className="mt-2.5 flex flex-1 flex-col gap-1">
        {/* Fixed-height rating row so cards without reviews line up with the rest. */}
        <div className="flex h-5 items-center">
          <RatingChip avg={p.rating_avg} count={p.rating_count} />
        </div>
        <h3 className="line-clamp-2 min-h-[2lh] font-sans text-[13px] leading-snug font-normal text-ink sm:text-sm">
          <Link to={`/products/${p.slug}`} className="hover:text-brand">
            {p.name}
          </Link>
        </h3>
        <Price pricePaise={p.price_paise} mrpPaise={p.mrp_paise} discountPercent={p.discount_percent} />
        {/* Pinned to the bottom so buttons align across a row. */}
        <div className="mt-auto">
          <QuickAdd product={p} />
        </div>
      </div>
    </article>
  )
}
