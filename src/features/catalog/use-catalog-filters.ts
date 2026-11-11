import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { filtersToParams, parseFilters, type CatalogFilters } from '@shared/catalog'

/** Filter state lives in the URL; this hook reads and writes it. */
export function useCatalogFilters() {
  const [params, setParams] = useSearchParams()
  const filters = useMemo(() => parseFilters(params), [params])
  const setFilters = useCallback(
    (next: CatalogFilters) => setParams(filtersToParams(next), { replace: true, preventScrollReset: true }),
    [setParams],
  )
  return { filters, setFilters }
}
