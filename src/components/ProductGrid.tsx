import type { ListingProduct } from '@/features/catalog/api'
import { cn } from '@/lib/utils'
import { ProductCard } from './ProductCard'

const GRID = 'grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4'

export function ProductGrid({ products, className, priorityCount = 4 }: { products: ListingProduct[]; className?: string; priorityCount?: number }) {
  return (
    <ul className={cn(GRID, className)}>
      {products.map((p, i) => (
        <li key={p.id} className="h-full">
          <ProductCard product={p} priority={i < priorityCount} />
        </li>
      ))}
    </ul>
  )
}

export function ProductGridSkeleton({ count = 8, className }: { count?: number; className?: string }) {
  return (
    <ul className={cn(GRID, className)} aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="animate-pulse">
          <div className="aspect-[4/5] rounded-md bg-ivory" />
          <div className="mt-3 h-3 w-4/5 rounded bg-ivory" />
          <div className="mt-2 h-3 w-2/5 rounded bg-ivory" />
        </li>
      ))}
    </ul>
  )
}
