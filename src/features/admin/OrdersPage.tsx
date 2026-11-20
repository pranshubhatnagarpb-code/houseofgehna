import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { AlertTriangle, Search } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { formatINR } from '@shared/money'
import { ORDER_STATUS_LABEL, type OrderStatus } from '@shared/order-status'
import { Button } from '@/components/ui/button'
import { usePageMeta } from '@/lib/seo'
import { cn } from '@/lib/utils'
import { fetchOrders } from './orders-api'
import { dateTime } from './format'
import { inputClass, PageTitle, Spinner, StatusPill } from './ui'

const TABS: { value: string; label: string }[] = [
  { value: 'paid', label: 'To pack' },
  { value: 'packed', label: 'To ship' },
  { value: 'shipped', label: 'Shipped' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'placed', label: 'Awaiting payment' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'all', label: 'All' },
]

// eslint-disable-next-line react-refresh/only-export-components
export function statusTone(s: OrderStatus): 'green' | 'amber' | 'red' | 'grey' | 'blue' {
  return s === 'paid' || s === 'packed' ? 'amber' : s === 'shipped' ? 'blue' : s === 'delivered' ? 'green' : s === 'cancelled' ? 'red' : 'grey'
}

export function OrdersPage() {
  const [params, setParams] = useSearchParams()
  const tab = TABS.some((t) => t.value === params.get('tab')) ? params.get('tab')! : 'paid'
  const [search, setSearch] = useState('')
  const [limit, setLimit] = useState(50)
  const query = useQuery({
    queryKey: ['admin-orders', tab, search, limit],
    queryFn: () => fetchOrders(tab, search, limit),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  })
  usePageMeta('Orders')

  return (
    <>
      <PageTitle title="Orders" subtitle="New paid orders appear under “To pack”." />
      <div className="-mx-4 mb-4 overflow-x-auto px-4 md:mx-0 md:px-0">
        <div className="flex gap-2">
          {TABS.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => setParams({ tab: t.value }, { replace: true })}
              className={cn('h-10 shrink-0 rounded-full border px-4 text-sm', t.value === tab ? 'border-brand bg-brand text-white' : 'border-line bg-paper text-ink hover:border-brand')}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <form
        className="relative mb-4"
        onSubmit={(e) => {
          e.preventDefault()
          setSearch(String(new FormData(e.currentTarget).get('q') ?? ''))
        }}
      >
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-muted" />
        <input name="q" type="search" placeholder="Search order number, name, phone or email" className={cn(inputClass, 'pl-9')} />
      </form>

      {query.isPending ? (
        <Spinner />
      ) : query.isError ? (
        <p className="text-ink-muted">Could not load orders.</p>
      ) : query.data.length === 0 ? (
        <p className="rounded-lg border border-line bg-paper p-8 text-center text-ink-muted">No orders here.</p>
      ) : (
        <>
          <ul className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-paper">
            {query.data.map((o) => (
              <li key={o.id}>
                <Link to={`/admin/orders/${o.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 p-4 hover:bg-brand-tint/50">
                  <span className="w-28 font-mono text-sm font-semibold text-ink">{o.order_number}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-ink">{o.customer_name}</span>
                    <span className="block text-xs text-ink-muted">
                      {o.phone} · {dateTime.format(new Date(o.created_at))}
                    </span>
                  </span>
                  <span className="text-sm font-semibold">{formatINR(Number(o.total_paise))}</span>
                  <span className="flex items-center gap-2">
                    {o.stock_issue && <AlertTriangle className="size-4 text-destructive" aria-label="Stock issue" />}
                    {o.is_test && <StatusPill tone="grey">Test</StatusPill>}
                    {o.payment_status === 'refunded' && <StatusPill tone="red">Refunded</StatusPill>}
                    <StatusPill tone={statusTone(o.status)}>{ORDER_STATUS_LABEL[o.status]}</StatusPill>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {query.data.length === limit && (
            <Button variant="outline" className="mt-4" onClick={() => setLimit(limit + 50)}>
              Show more
            </Button>
          )}
        </>
      )}
    </>
  )
}
