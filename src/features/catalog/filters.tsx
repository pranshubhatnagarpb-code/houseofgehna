import { X } from 'lucide-react'
import { useMemo } from 'react'
import {
  DISCOUNT_OPTIONS,
  PRICE_BUCKETS,
  SORT_OPTIONS,
  clearFilters,
  countActiveFilters,
  toggleValue,
  type ListFilterKey,
  type SortValue,
} from '@shared/catalog'
import { cn } from '@/lib/utils'
import { useCategories, useFilterOptions, type FilterGroup } from './api'
import { useCatalogFilters } from './use-catalog-filters'

interface Option {
  value: string
  label: string
}

/** Options for each multi-select group, from the database (category, purity…) or shared constants (price). */
function useGroups(showCategories: boolean) {
  const { data: categories } = useCategories()
  const { data: options } = useFilterOptions()
  return useMemo(() => {
    const fromDb = (g: FilterGroup): Option[] => (options ?? []).filter((o) => o.option_group === g)
    const groups: { key: ListFilterKey; title: string; options: Option[] }[] = [
      ...(showCategories
        ? [{ key: 'categories' as const, title: 'Category', options: (categories ?? []).map((c) => ({ value: c.slug, label: c.name })) }]
        : []),
      { key: 'prices', title: 'Price', options: PRICE_BUCKETS.map((b) => ({ value: b.value, label: b.label })) },
      { key: 'purities', title: 'Purity', options: fromDb('purity') },
      { key: 'occasions', title: 'Occasion', options: fromDb('occasion') },
      { key: 'genders', title: 'Gender', options: fromDb('gender') },
    ]
    return groups.filter((g) => g.options.length > 0)
  }, [categories, options, showCategories])
}

function Group({ title, children, defaultOpen = true }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  return (
    <details open={defaultOpen} className="group border-b border-line py-4 first:pt-0">
      <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-semibold tracking-[0.14em] text-ink uppercase [&::-webkit-details-marker]:hidden">
        {title}
        <span aria-hidden className="text-lg leading-none font-normal text-ink-muted group-open:rotate-45 motion-safe:transition-transform">
          +
        </span>
      </summary>
      <div className="mt-3 space-y-1">{children}</div>
    </details>
  )
}

function CheckRow({ checked, onChange, label, type = 'checkbox', name }: { checked: boolean; onChange: () => void; label: string; type?: 'checkbox' | 'radio'; name?: string }) {
  return (
    <label className="flex min-h-10 cursor-pointer items-center gap-3 rounded px-1 text-sm text-ink hover:bg-brand-tint/60">
      <input
        type={type}
        name={name}
        checked={checked}
        onChange={onChange}
        onClick={type === 'radio' && checked ? onChange : undefined}
        className="size-4 shrink-0 accent-brand"
      />
      {label}
    </label>
  )
}

export function FilterPanel({ showCategories }: { showCategories: boolean }) {
  const { filters, setFilters } = useCatalogFilters()
  const groups = useGroups(showCategories)

  return (
    <div>
      {groups.map((g) => (
        <Group key={g.key} title={g.title}>
          {g.options.map((o) => (
            <CheckRow
              key={o.value}
              label={o.label}
              checked={(filters[g.key] as string[]).includes(o.value)}
              onChange={() => setFilters({ ...filters, [g.key]: toggleValue(filters[g.key] as string[], o.value) })}
            />
          ))}
        </Group>
      ))}
      <Group title="Discount">
        {DISCOUNT_OPTIONS.map((d) => (
          <CheckRow
            key={d}
            type="radio"
            name="discount"
            label={`${d}% off or more`}
            checked={filters.minDiscount === d}
            onChange={() => setFilters({ ...filters, minDiscount: filters.minDiscount === d ? null : d })}
          />
        ))}
      </Group>
      <Group title="Availability">
        <CheckRow label="In stock only" checked={filters.inStock} onChange={() => setFilters({ ...filters, inStock: !filters.inStock })} />
      </Group>
    </div>
  )
}

/** Removable chips for every active filter, plus "Clear all". */
export function ActiveChips({ showCategories }: { showCategories: boolean }) {
  const { filters, setFilters } = useCatalogFilters()
  const groups = useGroups(showCategories)
  if (countActiveFilters(filters) === 0) return null

  const chips: { key: string; label: string; remove: () => void }[] = []
  for (const g of groups) {
    for (const v of filters[g.key] as string[]) {
      chips.push({
        key: `${g.key}:${v}`,
        label: g.options.find((o) => o.value === v)?.label ?? v,
        remove: () => setFilters({ ...filters, [g.key]: (filters[g.key] as string[]).filter((x) => x !== v) }),
      })
    }
  }
  if (filters.minDiscount != null) {
    chips.push({ key: 'discount', label: `${filters.minDiscount}%+ off`, remove: () => setFilters({ ...filters, minDiscount: null }) })
  }
  if (filters.inStock) chips.push({ key: 'stock', label: 'In stock', remove: () => setFilters({ ...filters, inStock: false }) })

  return (
    <div className="flex flex-wrap items-center gap-2">
      {chips.map((c) => (
        <button
          key={c.key}
          type="button"
          onClick={c.remove}
          className="inline-flex h-8 items-center gap-1.5 rounded-full border border-brand/30 bg-brand-tint pr-2 pl-3 text-xs text-brand hover:border-brand"
        >
          {c.label}
          <X className="size-3.5" aria-hidden />
          <span className="sr-only">Remove filter</span>
        </button>
      ))}
      <button type="button" onClick={() => setFilters(clearFilters(filters))} className="h-8 px-2 text-xs font-medium text-ink underline underline-offset-4 hover:text-brand">
        Clear all
      </button>
    </div>
  )
}

export function SortSelect({ className }: { className?: string }) {
  const { filters, setFilters } = useCatalogFilters()
  return (
    <label className={cn('relative inline-flex items-center gap-2 text-sm', className)}>
      <span className="hidden text-ink-muted sm:inline">Sort by</span>
      <span className="sr-only sm:hidden">Sort by</span>
      <select
        value={filters.sort}
        onChange={(e) => setFilters({ ...filters, sort: e.target.value as SortValue })}
        className="h-10 rounded-md border border-line bg-paper pr-8 pl-3 text-sm text-ink outline-none focus:border-brand"
      >
        {SORT_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  )
}
