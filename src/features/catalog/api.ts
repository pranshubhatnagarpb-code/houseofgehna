import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query'
import type { CatalogFilters } from '@shared/catalog'
import { qk } from '@/lib/query-keys'
import { getSupabase } from '@/lib/supabase'

// ── Types (hand-written until `supabase gen types` runs against the project) ───

export interface Category {
  id: string
  slug: string
  name: string
  description: string
  banner_path: string | null
  sort_order: number
}

export type FilterGroup = 'metal' | 'purity' | 'occasion' | 'gender' | 'finish'

export interface FilterOption {
  option_group: FilterGroup
  value: string
  label: string
}

/** One row of list_products(). */
export interface ListingProduct {
  id: string
  slug: string
  name: string
  category_slug: string
  category_name: string
  metal: string
  purity: string | null
  price_paise: number
  mrp_paise: number
  discount_percent: number
  in_stock: boolean
  variant_count: number
  rating_avg: number
  rating_count: number
  image_paths: string[]
  image_alts: string[]
  is_featured: boolean
  total_count: number
}

export interface ProductVariant {
  id: string
  sku: string
  size: string | null
  length: string | null
  finish: string | null
  mrp_paise: number | null
  price_paise: number | null
  stock: number
  weight_g: number | null
  sort_order: number
}

export interface ProductImage {
  id: string
  path: string
  alt: string
  width: number | null
  height: number | null
  sort_order: number
  variant_id: string | null
}

export interface ProductDetail {
  id: string
  slug: string
  name: string
  description: string
  care_text: string
  buyback_policy: string
  metal: string
  purity: string | null
  occasions: string[]
  genders: string[]
  weight_g: number | null
  mrp_paise: number
  price_paise: number
  country_of_origin: string
  rating_avg: number
  rating_count: number
  category: { slug: string; name: string }
  variants: ProductVariant[]
  images: ProductImage[]
}

export interface Review {
  id: string
  rating: number
  title: string
  body: string
  author_name: string
  created_at: string
}

// ── Fetchers ───────────────────────────────────────────────────────────────────

export const PAGE_SIZE = 24

async function fetchCategories(): Promise<Category[]> {
  const { data, error } = await getSupabase()
    .from('categories')
    .select('id, slug, name, description, banner_path, sort_order')
    .order('sort_order')
    .overrideTypes<Category[], { merge: false }>()
  if (error) throw error
  return data
}

async function fetchFilterOptions(): Promise<FilterOption[]> {
  const { data, error } = await getSupabase()
    .from('filter_options')
    .select('option_group, value, label')
    .order('sort_order')
    .overrideTypes<FilterOption[], { merge: false }>()
  if (error) throw error
  return data
}

interface ListArgs {
  collection?: string
  filters?: Partial<CatalogFilters>
  featuredOnly?: boolean
  exclude?: string
  limit?: number
  offset?: number
}

const orNull = <T,>(a: T[] | undefined) => (a && a.length ? a : null)

export async function listProducts({ collection = 'all', filters = {}, featuredOnly, exclude, limit = PAGE_SIZE, offset = 0 }: ListArgs) {
  const { data, error } = await getSupabase()
    .rpc('list_products', {
      p_collection: collection,
      p_categories: orNull(filters.categories),
      p_purities: orNull(filters.purities),
      p_occasions: orNull(filters.occasions),
      p_genders: orNull(filters.genders),
      p_price_buckets: orNull(filters.prices),
      p_min_discount: filters.minDiscount ?? null,
      p_in_stock: filters.inStock ?? false,
      p_query: filters.q || null,
      p_sort: filters.sort ?? 'popular',
      p_featured_only: featuredOnly ?? false,
      p_exclude: exclude ?? null,
      p_limit: limit,
      p_offset: offset,
    })
  if (error) throw error
  // Untyped RPC until `supabase gen types` is wired in; rows match ListingProduct.
  const rows = (data ?? []) as ListingProduct[]
  return rows.map((p) => ({ ...p, rating_avg: Number(p.rating_avg) }))
}

const PRODUCT_SELECT = `
  id, slug, name, description, care_text, buyback_policy, metal, purity, occasions, genders, weight_g,
  mrp_paise, price_paise, country_of_origin, rating_avg, rating_count,
  category:categories!inner(slug, name),
  variants:product_variants(id, sku, size, length, finish, mrp_paise, price_paise, stock, weight_g, sort_order),
  images:product_images(id, path, alt, width, height, sort_order, variant_id)`

async function fetchProduct(slug: string): Promise<ProductDetail | null> {
  const { data, error } = await getSupabase()
    .from('products')
    .select(PRODUCT_SELECT)
    .eq('slug', slug)
    .eq('is_active', true)
    .maybeSingle()
    .overrideTypes<ProductDetail | null, { merge: false }>()
  if (error) throw error
  if (!data) return null
  return {
    ...data,
    rating_avg: Number(data.rating_avg),
    weight_g: data.weight_g == null ? null : Number(data.weight_g),
    variants: [...data.variants]
      .map((v) => ({ ...v, weight_g: v.weight_g == null ? null : Number(v.weight_g) }))
      .sort((a, b) => a.sort_order - b.sort_order),
    images: [...data.images].sort((a, b) => a.sort_order - b.sort_order),
  }
}

async function fetchReviews(productId: string): Promise<Review[]> {
  const { data, error } = await getSupabase()
    .from('reviews')
    .select('id, rating, title, body, author_name, created_at')
    .eq('product_id', productId)
    .eq('status', 'approved')
    .order('created_at', { ascending: false })
    .limit(50)
    .overrideTypes<Review[], { merge: false }>()
  if (error) throw error
  return data
}

// ── Hooks ──────────────────────────────────────────────────────────────────────

export function useCategories() {
  return useQuery({ queryKey: qk.categories, queryFn: fetchCategories, staleTime: 30 * 60 * 1000 })
}

export function useFilterOptions() {
  return useQuery({ queryKey: qk.filterOptions, queryFn: fetchFilterOptions, staleTime: 30 * 60 * 1000 })
}

/** Paged listing for collection and search pages ("Load more"). */
export function useListing(collection: string, filters: CatalogFilters) {
  return useInfiniteQuery({
    queryKey: qk.listing(collection, filters),
    queryFn: ({ pageParam }) => listProducts({ collection, filters, offset: pageParam }),
    initialPageParam: 0,
    getNextPageParam: (last, pages) => {
      const loaded = pages.reduce((n, p) => n + p.length, 0)
      const total = last[0]?.total_count ?? 0
      return last.length === PAGE_SIZE && loaded < total ? loaded : undefined
    },
    placeholderData: keepPreviousData,
  })
}

/** Small fixed lists: home rails, related products. */
export function useProductRail(name: string, args: ListArgs, enabled = true) {
  return useQuery({
    queryKey: qk.rail(name, { ...args }),
    queryFn: () => listProducts(args),
    enabled,
  })
}

export function useProduct(slug: string) {
  return useQuery({ queryKey: qk.product(slug), queryFn: () => fetchProduct(slug) })
}

export function useReviews(productId: string | undefined) {
  return useQuery({
    queryKey: qk.reviews(productId ?? ''),
    queryFn: () => fetchReviews(productId!),
    enabled: !!productId,
  })
}

/** Label lookup for filter option values (purity '925' → '92.5 Sterling Silver'). */
export function optionLabel(options: FilterOption[] | undefined, group: FilterGroup, value: string | null): string | null {
  if (!value) return null
  return options?.find((o) => o.option_group === group && o.value === value)?.label ?? value
}
