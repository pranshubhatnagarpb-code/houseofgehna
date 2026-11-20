import { useQuery } from '@tanstack/react-query'
import { Check, Copy, FileText, Loader2, Package, Truck } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { formatINR } from '@shared/money'
import { ORDER_STATUS_LABEL, type OrderStatus } from '@shared/order-status'
import { Button } from '@/components/ui/button'
import { usePageMeta } from '@/lib/seo'
import { telHref, useStoreSettings } from '@/lib/store-settings'
import { getSupabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { rememberOrder } from './recent-orders'

interface PublicOrder {
  order_number: string
  status: OrderStatus
  payment_status: 'pending' | 'paid' | 'failed' | 'refunded'
  customer_name: string
  email: string
  phone: string
  shipping_address: { line1?: string; line2?: string; landmark?: string; city?: string; pincode?: string }
  subtotal_paise: number
  shipping_paise: number
  total_paise: number
  courier_name: string | null
  tracking_number: string | null
  tracking_url: string | null
  created_at: string
  paid_at: string | null
  has_invoice: boolean
  items: { product_name: string; variant_label: string | null; qty: number; line_total_paise: number }[]
}

const STEPS: { status: OrderStatus; label: string }[] = [
  { status: 'paid', label: 'Confirmed' },
  { status: 'packed', label: 'Packed' },
  { status: 'shipped', label: 'Shipped' },
  { status: 'delivered', label: 'Delivered' },
]
const dateFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })

export function OrderPage() {
  const { orderNumber = '' } = useParams()
  const [params] = useSearchParams()
  const token = params.get('t') ?? ''
  const { settings } = useStoreSettings()
  const [polls, setPolls] = useState(0)
  const [copied, setCopied] = useState(false)
  const [invoiceState, setInvoiceState] = useState<'idle' | 'loading' | 'error'>('idle')

  const query = useQuery({
    queryKey: ['order', orderNumber, token],
    queryFn: async () => {
      setPolls((n) => n + 1)
      const { data, error } = await getSupabase().rpc('get_order_by_token', { p_order_number: orderNumber, p_token: token })
      if (error) throw error
      const o = data as PublicOrder | null
      if (o) rememberOrder(orderNumber, token)
      return o
    },
    // Wait for the payment confirmation (verify-payment or the Razorpay webhook).
    refetchInterval: (q) => (q.state.data?.payment_status === 'pending' && polls < 60 ? 3000 : false),
    staleTime: 0,
  })
  const o = query.data
  usePageMeta(o ? `Order ${o.order_number}` : 'Your order')

  if (query.isPending) {
    return (
      <div className="container-page flex justify-center py-24">
        <Loader2 className="size-6 animate-spin text-brand" />
      </div>
    )
  }
  if (!o) {
    return (
      <section className="container-page py-24 text-center">
        <h1 className="heading-caps text-3xl">Order not found</h1>
        <p className="mx-auto mt-3 max-w-md text-ink-muted">Please open the link from your order confirmation email, or call us on {settings.phone}.</p>
      </section>
    )
  }

  const confirmed = o.payment_status === 'paid' || o.payment_status === 'refunded'
  const stepIndex = STEPS.findIndex((s) => s.status === o.status)
  const link = `${window.location.origin}/order/${o.order_number}?t=${token}`

  const downloadInvoice = async () => {
    setInvoiceState('loading')
    const { data, error } = await getSupabase().functions.invoke<{ url: string }>('get-invoice', { body: { orderNumber: o.order_number, token } })
    if (error || !data?.url) return setInvoiceState('error')
    setInvoiceState('idle')
    window.location.href = data.url
  }

  return (
    <div className="container-page max-w-3xl py-8 md:py-12">
      {o.payment_status === 'pending' ? (
        <div className="rounded-lg bg-ivory p-6 text-center">
          <Loader2 className="mx-auto size-7 animate-spin text-brand" />
          <h1 className="mt-3 font-serif text-3xl">Confirming your payment…</h1>
          <p className="mt-2 text-sm text-ink-muted">
            This usually takes a few seconds. {polls >= 60 && `If money was taken but this page does not update, call us on ${settings.phone} with order ${o.order_number}.`}
          </p>
        </div>
      ) : o.payment_status === 'failed' && o.status === 'placed' ? (
        <div className="rounded-lg bg-destructive/10 p-6 text-center">
          <h1 className="font-serif text-3xl text-ink">Payment was not completed</h1>
          <p className="mt-2 text-sm text-ink-muted">No money was taken. Your bag is saved; please try again.</p>
          <Button asChild size="xl" className="mt-4">
            <Link to="/checkout">Try again</Link>
          </Button>
        </div>
      ) : o.status === 'cancelled' ? (
        <div className="rounded-lg bg-ivory p-6 text-center">
          <h1 className="font-serif text-3xl">Order cancelled</h1>
          {o.payment_status === 'refunded' && <p className="mt-2 text-sm text-ink-muted">Your refund has been processed to the original payment method.</p>}
        </div>
      ) : (
        <div className="text-center">
          <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-brand text-white">
            <Check className="size-7" />
          </span>
          <h1 className="mt-4 font-serif text-3xl md:text-4xl">Thank you, {o.customer_name.split(' ')[0]}!</h1>
          <p className="mt-2 text-ink-muted">
            Order <span className="font-semibold text-ink">{o.order_number}</span> is confirmed. We have emailed the details to {o.email}.
          </p>
        </div>
      )}

      {confirmed && o.status !== 'cancelled' && (
        <ol className="mt-10 grid grid-cols-4 gap-2" aria-label="Order progress">
          {STEPS.map((s, i) => (
            <li key={s.status} className="text-center">
              <span className={cn('mx-auto block h-1.5 rounded-full', i <= stepIndex ? 'bg-brand' : 'bg-line')} />
              <span className={cn('mt-2 block text-xs', i <= stepIndex ? 'font-semibold text-brand' : 'text-ink-muted')}>{s.label}</span>
            </li>
          ))}
        </ol>
      )}

      {o.tracking_number && (
        <div className="mt-6 flex items-start gap-3 rounded-lg border border-line p-4 text-sm">
          <Truck className="mt-0.5 size-5 text-brand" />
          <div>
            <p className="font-medium">
              Shipped with {o.courier_name} · {o.tracking_number}
            </p>
            {o.tracking_url && (
              <a href={o.tracking_url} target="_blank" rel="noreferrer" className="text-brand underline underline-offset-4">
                Track parcel
              </a>
            )}
          </div>
        </div>
      )}

      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <section className="rounded-lg border border-line p-5">
          <h2 className="mb-3 flex items-center gap-2 font-sans text-sm font-semibold tracking-[0.12em] uppercase">
            <Package className="size-4 text-brand" /> Items
          </h2>
          <ul className="space-y-2 text-sm">
            {o.items.map((i, k) => (
              <li key={k} className="flex justify-between gap-3">
                <span>
                  {i.product_name}
                  <span className="block text-xs text-ink-muted">{[i.variant_label, `Qty ${i.qty}`].filter(Boolean).join(' · ')}</span>
                </span>
                <span className="font-medium">{formatINR(Number(i.line_total_paise))}</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 flex justify-between border-t border-line pt-3 font-semibold">
            <span>Total paid</span>
            <span>{formatINR(Number(o.total_paise))}</span>
          </p>
        </section>
        <section className="rounded-lg border border-line p-5 text-sm">
          <h2 className="mb-3 font-sans text-sm font-semibold tracking-[0.12em] uppercase">Delivering to</h2>
          <p>{o.customer_name}</p>
          <p className="text-ink-muted">
            {[o.shipping_address.line1, o.shipping_address.line2, o.shipping_address.landmark].filter(Boolean).join(', ')}
            <br />
            {o.shipping_address.city} {o.shipping_address.pincode}, Rajasthan
            <br />
            {o.phone}
          </p>
          <p className="mt-3 text-xs text-ink-muted">
            Status: {ORDER_STATUS_LABEL[o.status]} · Placed {dateFmt.format(new Date(o.created_at))}
          </p>
        </section>
      </div>

      <div className="mt-6 flex flex-wrap gap-3">
        {confirmed && (
          <Button variant="outline" size="xl" className="border-brand text-brand" disabled={invoiceState === 'loading'} onClick={downloadInvoice}>
            <FileText className="size-4" /> {invoiceState === 'loading' ? 'Preparing…' : 'Download GST invoice'}
          </Button>
        )}
        <Button
          variant="outline"
          size="xl"
          onClick={async () => {
            await navigator.clipboard.writeText(link)
            setCopied(true)
            window.setTimeout(() => setCopied(false), 1500)
          }}
        >
          <Copy className="size-4" /> {copied ? 'Link copied' : 'Copy order link'}
        </Button>
      </div>
      {invoiceState === 'error' && <p className="mt-2 text-sm text-logo-red">The invoice is being prepared. Please try again in a minute.</p>}
      <p className="mt-6 text-xs text-ink-muted">
        Keep this link private: it shows your order and invoice. You will need your invoice for buy-back. Questions? Call{' '}
        <a href={telHref(settings.phone)} className="underline">
          {settings.phone}
        </a>
        .
      </p>
    </div>
  )
}
