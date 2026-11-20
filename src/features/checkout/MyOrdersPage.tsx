import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { Breadcrumbs } from '@/components/Breadcrumbs'
import { usePageMeta } from '@/lib/seo'
import { useStoreSettings } from '@/lib/store-settings'
import { recentOrders } from './recent-orders'

const dateFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

/** Orders placed on this device. Every order is also reachable from its confirmation email link. */
export function MyOrdersPage() {
  const orders = recentOrders.useValue()
  const { settings } = useStoreSettings()
  usePageMeta('My orders')
  return (
    <div className="container-page max-w-2xl py-8 md:py-12">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'My orders' }]} />
      <h1 className="heading-caps mt-4 text-3xl md:text-4xl">My orders</h1>
      <p className="mt-2 text-sm text-ink-muted">Orders placed on this device. For any other order, open the link in your confirmation email.</p>
      {orders.length === 0 ? (
        <p className="mt-8 rounded-lg bg-ivory p-8 text-center text-ink-muted">No orders on this device yet. Need help? Call {settings.phone}.</p>
      ) : (
        <ul className="mt-6 divide-y divide-line rounded-lg border border-line">
          {orders.map((o) => (
            <li key={o.orderNumber}>
              <Link to={`/order/${o.orderNumber}?t=${o.token}`} className="flex items-center justify-between p-4 hover:bg-brand-tint/50">
                <span>
                  <span className="block font-semibold">{o.orderNumber}</span>
                  <span className="block text-xs text-ink-muted">{dateFmt.format(new Date(o.placedAt))}</span>
                </span>
                <ChevronRight className="size-5 text-ink-muted" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
