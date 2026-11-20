import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Plus, Search } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { formatINR } from '@shared/money'
import { Button } from '@/components/ui/button'
import { variantLabel } from '@/features/catalog/variants'
import { imageUrl } from '@/lib/images'
import { usePageMeta } from '@/lib/seo'
import { cn } from '@/lib/utils'
import { useAdmin } from './AdminLayout'
import { fetchAdminProducts, setVariantStock, type AdminVariant } from './products-api'
import { errorText } from './session'
import { inputClass, Notice, PageTitle, Spinner, StatusPill } from './ui'

/** Inline stock box: saves on Enter or when the box loses focus. */
function StockInput({ variant, onSaved }: { variant: AdminVariant; onSaved: () => void }) {
  const [value, setValue] = useState(String(variant.stock))
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [err, setErr] = useState('')

  const save = async () => {
    const n = Number(value)
    if (!Number.isInteger(n) || n < 0 || n > 9999) {
      setState('error')
      setErr('Enter a whole number')
      return
    }
    if (n === variant.stock) return
    setState('saving')
    try {
      await setVariantStock(variant.id, n)
      setState('saved')
      onSaved()
      window.setTimeout(() => setState('idle'), 1500)
    } catch (e) {
      setState('error')
      setErr(errorText(e))
    }
  }

  return (
    <span className="inline-flex items-center gap-1.5">
      <input
        type="number"
        inputMode="numeric"
        min={0}
        aria-label={`Stock for ${variant.sku}`}
        value={value}
        onChange={(e) => {
          setValue(e.target.value)
          setState('idle')
        }}
        onBlur={save}
        onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
        className={cn('h-10 w-20 rounded-md border bg-paper px-2 text-center text-base outline-none focus:border-brand', state === 'error' ? 'border-destructive' : 'border-input', Number(value) === 0 && 'text-destructive')}
      />
      <span className="w-5" aria-live="polite">
        {state === 'saving' && <span className="text-xs text-ink-muted">…</span>}
        {state === 'saved' && <Check className="size-4 text-brand" aria-label="Saved" />}
      </span>
      {state === 'error' && <span className="text-xs text-destructive">{err}</span>}
    </span>
  )
}

export function ProductsPage() {
  const { isDeveloper } = useAdmin()
  const qc = useQueryClient()
  const [params, setParams] = useSearchParams()
  const filter = params.get('filter') ?? 'all'
  const [search, setSearch] = useState('')
  const { data, isPending, isError } = useQuery({ queryKey: ['admin-products'], queryFn: fetchAdminProducts })
  usePageMeta('Products & stock')

  const s = search.trim().toLowerCase()
  const products = (data ?? []).filter((p) => {
    if (s && !p.name.toLowerCase().includes(s) && !p.variants.some((v) => v.sku.toLowerCase().includes(s))) return false
    if (filter === 'low') return p.variants.some((v) => v.is_active && v.stock <= 2)
    if (filter === 'hidden') return !p.is_active
    return true
  })

  return (
    <>
      <PageTitle
        title="Products & stock"
        subtitle="Change stock right here; it saves by itself. Tap a product name to edit its price or details."
        actions={
          isDeveloper && (
            <Button asChild size="xl">
              <Link to="/admin/products/new">
                <Plus className="size-4" /> Add product
              </Link>
            </Button>
          )
        }
      />
      {!isDeveloper && (
        <div className="mb-4">
          <Notice>To add new products or photos, send them to SynioAI and we will upload them for you.</Notice>
        </div>
      )}
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted" />
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or SKU" className={cn(inputClass, 'pl-9')} />
        </div>
        {[
          ['all', 'All'],
          ['low', 'Low stock'],
          ['hidden', 'Not on website'],
        ].map(([v, label]) => (
          <button
            key={v}
            type="button"
            onClick={() => setParams(v === 'all' ? {} : { filter: v! }, { replace: true })}
            className={cn('h-11 rounded-full border px-4 text-sm', filter === v ? 'border-brand bg-brand text-white' : 'border-line bg-paper')}
          >
            {label}
          </button>
        ))}
      </div>

      {isPending ? (
        <Spinner />
      ) : isError ? (
        <p className="text-ink-muted">Could not load products.</p>
      ) : (
        <ul className="space-y-3">
          {products.map((p) => (
            <li key={p.id} className="rounded-lg border border-line bg-paper p-4">
              <div className="flex gap-3">
                {p.images[0] ? (
                  <img src={imageUrl(p.images[0].path)} alt="" width={56} height={70} loading="lazy" className="aspect-[4/5] w-14 shrink-0 rounded object-cover" />
                ) : (
                  <span className="aspect-[4/5] w-14 shrink-0 rounded bg-ivory" />
                )}
                <div className="min-w-0 flex-1">
                  <Link to={`/admin/products/${p.id}`} className="font-medium text-ink hover:text-brand">
                    {p.name}
                  </Link>
                  <p className="text-sm text-ink-muted">
                    {p.category?.name} · {formatINR(p.price_paise)}
                    {p.mrp_paise > p.price_paise && <span className="ml-1 line-through">{formatINR(p.mrp_paise)}</span>}
                  </p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {!p.is_active && <StatusPill tone="grey">Not on website</StatusPill>}
                    {p.is_featured && <StatusPill tone="green">Bestseller</StatusPill>}
                    {p.is_demo && <StatusPill tone="amber">Demo</StatusPill>}
                  </div>
                </div>
              </div>
              <table className="mt-3 w-full text-sm">
                <thead className="sr-only">
                  <tr>
                    <th>Option</th>
                    <th>Stock</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line border-t border-line">
                  {p.variants.map((v) => (
                    <tr key={v.id}>
                      <td className="py-2 pr-3">
                        <span className="text-ink">{variantLabel(v) || 'Standard'}</span>
                        <span className="block text-xs text-ink-muted">{v.sku}</span>
                      </td>
                      <td className="py-2 text-right">
                        <StockInput variant={v} onSaved={() => qc.invalidateQueries({ queryKey: ['admin-dashboard'] })} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </li>
          ))}
          {products.length === 0 && <li className="rounded-lg border border-line bg-paper p-8 text-center text-ink-muted">No products found.</li>}
        </ul>
      )}
    </>
  )
}
