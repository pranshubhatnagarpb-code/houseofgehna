import type { CatalogFilters } from '@shared/catalog'

/** Every TanStack Query key in one place, so invalidation stays predictable. */
export const qk = {
  settings: ['settings'] as const,
  categories: ['categories'] as const,
  filterOptions: ['filter-options'] as const,
  listing: (collection: string, filters: CatalogFilters) => ['listing', collection, filters] as const,
  rail: (name: string, args: Record<string, unknown>) => ['rail', name, args] as const,
  product: (slug: string) => ['product', slug] as const,
  reviews: (productId: string) => ['reviews', productId] as const,
}
