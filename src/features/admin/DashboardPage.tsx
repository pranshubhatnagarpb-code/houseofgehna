import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, ClipboardList, Gem, PackageCheck, Star, Truck } from 'lucide-react'
import { Link } from 'react-router'
import { formatINR } from '@shared/money'
import { usePageMeta } from '@/lib/seo'
import { getSupabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { useAdmin } from './AdminLayout'
import { Card, PageTitle, Spinner } from './ui'

/** Midnight today in India, as an ISO timestamp. */
function istMidnight(): string {
  const now = new Date()
  const ist = new Date(now.getTime() + 330 * 60_000)
  ist.setUTCHours(0, 0, 0, 0)
  return new Date(ist.getTime() - 330 * 60_000).toISOString()
}

async function fetchDashboard() {
  const sb = getSupabase()
  const count = async (q: PromiseLike<{ count: number | null; error: unknown }>) => {
    const { count: n, error } = await q
    if (error) throw error
    return n ?? 0
  }
  const since = istMidnight()
  const [today, toPack, toShip, pendingReviews, stockIssues, threshold] = await Promise.all([
    sb.from('orders').select('total_paise').in('payment_status', ['paid', 'refunded']).gte('paid_at', since),
    count(sb.from('orders').select('id', { count: 'exact', head: true }).eq('status', 'paid')),
    count(sb.from('orders').select('id', { count: 'exact', head: true }).eq('status', 'packed')),
    count(sb.from('reviews').select('id', { count: 'exact', head: true }).eq('status', 'pending')),
    count(sb.from('orders').select('id', { count: 'exact', head: true }).eq('stock_issue', true).in('status', ['paid', 'packed'])),
    sb.from('private_settings').select('low_stock_threshold').eq('id', 1).maybeSingle(),
  ])
  if (today.error) throw today.error
  const limit = (threshold.data as { low_stock_threshold: number } | null)?.low_stock_threshold ?? 2
  const low = await sb
    .from('product_variants')
    .select('id, sku, stock, size, length, finish, product:products!inner(id, name, is_active)')
    .lte('stock', limit)
    .eq('is_active', true)
    .eq('product.is_active', true)
    .order('stock')
    .limit(20)
  if (low.error) throw low.error
  const paid = (today.data ?? []) as { total_paise: number }[]
  return {
    todayOrders: paid.length,
    todayRevenue: paid.reduce((n, o) => n + Number(o.total_paise), 0),
    toPack,
    toShip,
    pendingReviews,
    stockIssues,
    limit,
    lowStock: (low.data ?? []) as unknown as { id: string; sku: string; stock: number; product: { id: string; name: string } }[],
  }
}

function Tile({ to, icon: Icon, label, value, tone = 'normal' }: { to: string; icon: typeof Star; label: string; value: string | number; tone?: 'normal' | 'alert' }) {
  return (
    <Link to={to} className={cn('flex items-center gap-4 rounded-lg border bg-paper p-4 hover:border-brand', tone === 'alert' ? 'border-destructive/40' : 'border-line')}>
      <span className={cn('flex size-12 shrink-0 items-center justify-center rounded-full', tone === 'alert' ? 'bg-destructive/10 text-destructive' : 'bg-brand-tint text-brand')}>
        <Icon className="size-6" aria-hidden />
      </span>
      <span>
        <span className="block text-2xl font-semibold text-ink">{value}</span>
        <span className="block text-sm text-ink-muted">{label}</span>
      </span>
    </Link>
  )
}

export function DashboardPage() {
  const { email } = useAdmin()
  const { data, isPending, isError } = useQuery({ queryKey: ['admin-dashboard'], queryFn: fetchDashboard, staleTime: 30_000, refetchInterval: 60_000 })
  usePageMeta('Admin')

  return (
    <>
      <PageTitle title="Namaste!" subtitle={`Signed in as ${email}`} />
      {isPending ? (
        <Spinner />
      ) : isError || !data ? (
        <p className="text-ink-muted">Could not load the summary. Please refresh.</p>
      ) : (
        <div className="space-y-6">
          {data.stockIssues > 0 && (
            <Link to="/admin/orders?tab=paid" className="flex items-center gap-3 rounded-lg bg-destructive/10 p-4 text-destructive">
              <AlertTriangle className="size-5 shrink-0" />
              {data.stockIssues} paid {data.stockIssues === 1 ? 'order has' : 'orders have'} more items than were in stock. Please check and call the customer.
            </Link>
          )}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Tile to="/admin/orders" icon={ClipboardList} label="Orders paid today" value={data.todayOrders} />
            <Tile to="/admin/orders" icon={ClipboardList} label="Sales today" value={formatINR(data.todayRevenue)} />
            <Tile to="/admin/orders?tab=paid" icon={PackageCheck} label="To pack" value={data.toPack} tone={data.toPack ? 'alert' : 'normal'} />
            <Tile to="/admin/orders?tab=packed" icon={Truck} label="To ship" value={data.toShip} tone={data.toShip ? 'alert' : 'normal'} />
            <Tile to="/admin/reviews" icon={Star} label="Reviews to check" value={data.pendingReviews} />
            <Tile to="/admin/products?filter=low" icon={Gem} label={`Low stock (${data.limit} or fewer)`} value={data.lowStock.length} />
          </div>
          {data.lowStock.length > 0 && (
            <Card>
              <h2 className="mb-3 font-sans text-base font-semibold">Running low</h2>
              <ul className="divide-y divide-line">
                {data.lowStock.map((v) => (
                  <li key={v.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <Link to={`/admin/products/${v.product.id}`} className="min-w-0 truncate text-ink hover:text-brand">
                      {v.product.name} <span className="text-ink-muted">· {v.sku}</span>
                    </Link>
                    <span className={cn('font-semibold', v.stock === 0 ? 'text-destructive' : 'text-ink')}>{v.stock === 0 ? 'Sold out' : `${v.stock} left`}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      )}
    </>
  )
}
