import { Search } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { usePageMeta } from '@/lib/seo'
import { CatalogView } from './CatalogView'
import { useCatalogFilters } from './use-catalog-filters'

const SUGGESTIONS = ['Jhumka', 'Payal', 'Ring', 'Chain', 'Pendant', 'Kada', 'Oxidised']

export function SearchPage() {
  const { filters, setFilters } = useCatalogFilters()
  const inputRef = useRef<HTMLInputElement>(null)
  usePageMeta(filters.q ? `Search: ${filters.q}` : 'Search')

  useEffect(() => {
    if (!filters.q) inputRef.current?.focus()
    // Only on first render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="container-page py-6 md:py-10">
      <form
        role="search"
        className="relative mx-auto max-w-2xl"
        onSubmit={(e) => {
          e.preventDefault()
          const q = new FormData(e.currentTarget).get('q')?.toString().trim() ?? ''
          setFilters({ ...filters, q })
          inputRef.current?.blur()
        }}
      >
        <label htmlFor="search-page-input" className="sr-only">
          Search jewellery
        </label>
        <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-ink-muted" />
        <input
          ref={inputRef}
          // Re-mount when the query changes elsewhere (e.g. the header search) so the box shows it.
          key={filters.q}
          id="search-page-input"
          name="q"
          type="search"
          defaultValue={filters.q}
          placeholder="Search rings, jhumkas, payals…"
          maxLength={80}
          enterKeyHint="search"
          className="h-14 w-full rounded-full border border-line bg-ivory pr-5 pl-12 text-base text-ink outline-none placeholder:text-ink-muted focus:border-brand focus:bg-paper"
        />
      </form>

      {filters.q ? (
        <>
          <h1 className="mt-8 mb-6 font-serif text-2xl md:text-3xl">
            Results for “<span className="text-brand">{filters.q}</span>”
          </h1>
          <CatalogView
            collection="all"
            showCategories
            emptyMessage={
              <>
                <p className="text-ink">Nothing found for “{filters.q}”.</p>
                <p className="mt-1 text-sm text-ink-muted">
                  Try a simpler word, or <Link to="/collections/all" className="text-brand underline underline-offset-4">browse everything</Link>.
                </p>
              </>
            }
          />
        </>
      ) : (
        <div className="mx-auto mt-8 max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.14em] text-ink-muted uppercase">Popular searches</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {SUGGESTIONS.map((s) => (
              <li key={s}>
                <button
                  type="button"
                  onClick={() => setFilters({ ...filters, q: s })}
                  className="h-10 rounded-full border border-line px-4 text-sm text-ink hover:border-brand hover:text-brand"
                >
                  {s}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
