import { SlidersHorizontal } from 'lucide-react'
import { useState } from 'react'
import { clearFilters, countActiveFilters } from '@shared/catalog'
import { ProductGrid, ProductGridSkeleton } from '@/components/ProductGrid'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { useListing } from './api'
import { ActiveChips, FilterPanel, SortSelect } from './filters'
import { useCatalogFilters } from './use-catalog-filters'

interface CatalogViewProps {
  /** Category slug, metal value, or 'all'. */
  collection: string
  /** Show the category filter (on /collections/all, metal collections and search). */
  showCategories: boolean
  emptyMessage?: React.ReactNode
}

function resultLabel(n: number) {
  return `${n} ${n === 1 ? 'piece' : 'pieces'}`
}

/** Toolbar + filters + grid + "Load more". Shared by collection and search pages. */
export function CatalogView({ collection, showCategories, emptyMessage }: CatalogViewProps) {
  const { filters, setFilters } = useCatalogFilters()
  const listing = useListing(collection, filters)
  const [sheetOpen, setSheetOpen] = useState(false)

  const products = listing.data?.pages.flat() ?? []
  const total = listing.data?.pages[0]?.[0]?.total_count ?? 0
  const active = countActiveFilters(filters)
  const loading = listing.isPending
  const refreshing = listing.isFetching && !listing.isFetchingNextPage && !loading

  return (
    <div className="lg:grid lg:grid-cols-[240px_1fr] lg:gap-10">
      <aside className="hidden lg:block" aria-label="Filters">
        <div className="sticky top-36">
          <h2 className="mb-4 font-sans text-sm font-semibold text-ink">Filters</h2>
          <FilterPanel showCategories={showCategories} />
        </div>
      </aside>

      <div>
        <div className="flex items-center justify-between gap-3 border-y border-line py-2.5 lg:border-t-0 lg:pt-0">
          <p className="text-sm text-ink-muted" aria-live="polite">
            {loading ? 'Loading…' : resultLabel(total)}
          </p>
          <div className="flex items-center gap-2">
            <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" className="h-10 lg:hidden">
                  <SlidersHorizontal className="size-4" />
                  Filter{active > 0 && ` (${active})`}
                </Button>
              </SheetTrigger>
              <SheetContent side="bottom" className="max-h-[88dvh] gap-0 rounded-t-xl p-0">
                <SheetHeader className="border-b border-line px-5 py-4">
                  <SheetTitle className="font-serif text-xl">Filter</SheetTitle>
                  <SheetDescription className="sr-only">Results update as you choose.</SheetDescription>
                </SheetHeader>
                <div className="flex-1 overflow-y-auto px-5 py-4">
                  <FilterPanel showCategories={showCategories} />
                </div>
                <SheetFooter className="grid grid-cols-2 gap-3 border-t border-line bg-paper px-5 py-3">
                  <Button variant="outline" size="xl" disabled={active === 0} onClick={() => setFilters(clearFilters(filters))}>
                    Clear all
                  </Button>
                  <Button size="xl" onClick={() => setSheetOpen(false)}>
                    {listing.isFetching ? 'Updating…' : `Show ${resultLabel(total)}`}
                  </Button>
                </SheetFooter>
              </SheetContent>
            </Sheet>
            <SortSelect />
          </div>
        </div>

        <div className="mt-4 empty:hidden">
          <ActiveChips showCategories={showCategories} />
        </div>

        <div className="mt-6">
          {loading ? (
            <ProductGridSkeleton />
          ) : listing.isError ? (
            <div className="rounded-md bg-ivory p-8 text-center">
              <p className="text-ink">We could not load the jewellery just now.</p>
              <Button variant="outline" className="mt-4" onClick={() => listing.refetch()}>
                Try again
              </Button>
            </div>
          ) : products.length === 0 ? (
            <div className="rounded-md bg-ivory p-10 text-center">
              {emptyMessage ?? <p className="text-ink">No pieces match these filters.</p>}
              {active > 0 && (
                <Button variant="outline" className="mt-4" onClick={() => setFilters(clearFilters(filters))}>
                  Clear filters
                </Button>
              )}
            </div>
          ) : (
            <div className={refreshing ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
              <ProductGrid products={products} />
              <div className="mt-12 flex flex-col items-center gap-3">
                <p className="text-xs text-ink-muted">
                  Showing {products.length} of {total}
                </p>
                {listing.hasNextPage && (
                  <Button variant="outline" size="xl" className="border-brand text-brand" onClick={() => listing.fetchNextPage()} disabled={listing.isFetchingNextPage}>
                    {listing.isFetchingNextPage ? 'Loading…' : 'Load more'}
                  </Button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
