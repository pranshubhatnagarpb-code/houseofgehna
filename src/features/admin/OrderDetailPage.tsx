import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, ArrowLeft, Copy, FileText, Mail, Phone } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { formatINR } from '@shared/money'
import { ADMIN_TRANSITIONS, ORDER_STATUS_LABEL, type OrderStatus } from '@shared/order-status'
import { Button } from '@/components/ui/button'
import { usePageMeta } from '@/lib/seo'
import { downloadInvoice, resendOrderEmails } from './functions'
import { fetchOrder, rpc, type OrderDetail } from './orders-api'
import { statusTone } from './OrdersPage'
import { errorText } from './session'
import { confirmAction, dateTime } from './format'
import { Card, Field, inputClass, Notice, PageTitle, Spinner, StatusPill, textareaClass } from './ui'

const ACTION_LABEL: Partial<Record<OrderStatus, string>> = {
  packed: 'Mark as packed',
  shipped: 'Mark as shipped',
  delivered: 'Mark as delivered',
  cancelled: 'Cancel order',
}

function addressText(o: OrderDetail) {
  const a = o.shipping_address
  return [o.customer_name, a.line1, a.line2, a.landmark, `${a.city ?? ''} ${a.pincode ?? ''}`.trim(), a.state, `Phone: ${o.phone}`].filter(Boolean).join('\n')
}

export function OrderDetailPage() {
  const { id = '' } = useParams()
  const qc = useQueryClient()
  const query = useQuery({ queryKey: ['admin-order', id], queryFn: () => fetchOrder(id) })
  const [message, setMessage] = useState<{ kind: 'error' | 'success'; text: string } | null>(null)
  const [copied, setCopied] = useState(false)
  const o = query.data
  usePageMeta(o ? `Order ${o.order_number}` : 'Order')

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['admin-order', id] })
    qc.invalidateQueries({ queryKey: ['admin-orders'] })
    qc.invalidateQueries({ queryKey: ['admin-dashboard'] })
  }
  const act = useMutation({
    mutationFn: async (fn: () => Promise<unknown>) => fn(),
    onSuccess: () => {
      setMessage({ kind: 'success', text: 'Saved.' })
      refresh()
    },
    onError: (e) => setMessage({ kind: 'error', text: errorText(e) }),
  })

  if (query.isPending) return <Spinner />
  if (!o) return <p className="text-ink-muted">Order not found.</p>

  const next = ADMIN_TRANSITIONS[o.status]
  const changeStatus = (to: OrderStatus) => {
    let note: string | null = null
    if (to === 'cancelled') {
      if (!confirmAction(`Cancel order ${o.order_number}? ${o.payment_status === 'paid' ? 'Remember to refund the payment in Razorpay, then mark it refunded here.' : ''}`)) return
      note = window.prompt('Reason for cancelling (optional)') ?? null
    }
    act.mutate(() => rpc('admin_update_order_status', { p_order_id: o.id, p_to: to, p_note: note }))
  }

  return (
    <>
      <Link to="/admin/orders" className="mb-3 inline-flex items-center gap-1 text-sm text-brand">
        <ArrowLeft className="size-4" /> All orders
      </Link>
      <PageTitle
        title={`Order ${o.order_number}`}
        subtitle={`Placed ${dateTime.format(new Date(o.created_at))}${o.paid_at ? ` · Paid ${dateTime.format(new Date(o.paid_at))}` : ''}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {o.is_test && <StatusPill tone="grey">Test order</StatusPill>}
            <StatusPill tone={o.payment_status === 'paid' ? 'green' : o.payment_status === 'refunded' ? 'red' : 'grey'}>Payment: {o.payment_status}</StatusPill>
            <StatusPill tone={statusTone(o.status)}>{ORDER_STATUS_LABEL[o.status]}</StatusPill>
          </div>
        }
      />
      {message && (
        <div className="mb-4">
          <Notice kind={message.kind}>{message.text}</Notice>
        </div>
      )}
      {o.stock_issue && (
        <div className="mb-4 flex gap-2 rounded-md bg-destructive/10 p-3 text-sm text-destructive">
          <AlertTriangle className="size-5 shrink-0" />
          This order was paid but some items were not in stock. Call the customer, then either arrange the piece or cancel and refund.
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-4">
          <Card>
            <h2 className="mb-3 font-sans text-base font-semibold">Items</h2>
            <ul className="divide-y divide-line">
              {o.items.map((i) => (
                <li key={i.id} className="flex justify-between gap-3 py-2.5 text-sm">
                  <span>
                    {i.product ? (
                      <a href={`/products/${i.product.slug}`} target="_blank" rel="noreferrer" className="text-ink hover:text-brand">
                        {i.product_name}
                      </a>
                    ) : (
                      i.product_name
                    )}
                    <span className="block text-xs text-ink-muted">
                      {[i.variant_label, i.sku].filter(Boolean).join(' · ')} · Qty {i.qty} × {formatINR(Number(i.unit_price_paise))}
                    </span>
                  </span>
                  <span className="font-semibold">{formatINR(Number(i.line_total_paise))}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-3 space-y-1 border-t border-line pt-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-ink-muted">Delivery</dt>
                <dd>{Number(o.shipping_paise) ? formatINR(Number(o.shipping_paise)) : 'Free'}</dd>
              </div>
              <div className="flex justify-between text-base font-semibold">
                <dt>Total</dt>
                <dd>{formatINR(Number(o.total_paise))}</dd>
              </div>
            </dl>
          </Card>

          <Card>
            <h2 className="mb-3 font-sans text-base font-semibold">Update order</h2>
            {next.length === 0 ? (
              <p className="text-sm text-ink-muted">{o.status === 'placed' ? 'Waiting for payment.' : 'No further steps for this order.'}</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {next.map((to) => (
                  <Button
                    key={to}
                    size="xl"
                    variant={to === 'cancelled' ? 'outline' : 'default'}
                    className={to === 'cancelled' ? 'border-destructive/40 text-destructive' : undefined}
                    disabled={act.isPending || (to === 'shipped' && !(o.courier_name && o.tracking_number))}
                    onClick={() => changeStatus(to)}
                  >
                    {ACTION_LABEL[to] ?? to}
                  </Button>
                ))}
              </div>
            )}
            {next.includes('shipped') && !(o.courier_name && o.tracking_number) && (
              <p className="mt-2 text-xs text-ink-muted">Add the courier and tracking number below first.</p>
            )}
            <TrackingForm order={o} onSave={(c, t, u) => act.mutate(() => rpc('admin_set_tracking', { p_order_id: o.id, p_courier: c, p_tracking_number: t, p_tracking_url: u }))} busy={act.isPending} />
          </Card>

          <Card>
            <h2 className="mb-3 font-sans text-base font-semibold">History</h2>
            <ol className="space-y-2 text-sm">
              {o.events.map((e) => (
                <li key={e.id} className="flex gap-3">
                  <span className="w-32 shrink-0 text-ink-muted">{dateTime.format(new Date(e.created_at))}</span>
                  <span>
                    {ORDER_STATUS_LABEL[e.to_status as OrderStatus] ?? e.to_status}
                    {e.note && <span className="block text-xs text-ink-muted">{e.note}</span>}
                  </span>
                </li>
              ))}
              {o.events.length === 0 && <li className="text-ink-muted">No changes yet.</li>}
            </ol>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <h2 className="mb-3 font-sans text-base font-semibold">Customer & delivery</h2>
            <pre className="font-sans text-sm leading-relaxed whitespace-pre-wrap text-ink">{addressText(o)}</pre>
            <p className="mt-1 text-sm text-ink-muted">{o.email}</p>
            {o.buyer_gstin && (
              <p className="mt-1 text-sm">
                GSTIN {o.buyer_gstin} {o.buyer_legal_name && `· ${o.buyer_legal_name}`}
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={async () => {
                  await navigator.clipboard.writeText(addressText(o))
                  setCopied(true)
                  window.setTimeout(() => setCopied(false), 1500)
                }}
              >
                <Copy className="size-4" /> {copied ? 'Copied' : 'Copy address'}
              </Button>
              <Button asChild variant="outline">
                <a href={`tel:+91${o.phone}`}>
                  <Phone className="size-4" /> Call
                </a>
              </Button>
            </div>
          </Card>

          <Card>
            <h2 className="mb-3 font-sans text-base font-semibold">Invoice & emails</h2>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" disabled={o.invoice.length === 0 || act.isPending} onClick={() => act.mutate(() => downloadInvoice({ orderId: o.id }))}>
                <FileText className="size-4" /> {o.invoice[0] ? `Invoice ${o.invoice[0].document_number}` : 'Invoice after payment'}
              </Button>
              <Button
                variant="outline"
                disabled={o.payment_status !== 'paid' || act.isPending}
                onClick={() => confirmAction('Send the order confirmation email to the customer again?') && act.mutate(() => resendOrderEmails(o.id))}
              >
                <Mail className="size-4" /> Resend emails
              </Button>
            </div>
            {o.emails_sent_at && <p className="mt-2 text-xs text-ink-muted">Emails sent {dateTime.format(new Date(o.emails_sent_at))}</p>}
          </Card>

          <Card>
            <h2 className="mb-1 font-sans text-base font-semibold">Payment</h2>
            <p className="text-xs break-all text-ink-muted">Razorpay payment: {o.razorpay_payment_id ?? '—'}</p>
            {o.payment_status === 'refunded' ? (
              <Notice kind="info">
                Refunded {o.refunded_at && dateTime.format(new Date(o.refunded_at))}
                {o.refund_note && ` · ${o.refund_note}`}
              </Notice>
            ) : o.payment_status === 'paid' ? (
              <div className="mt-3">
                <p className="mb-2 text-xs text-ink-muted">First refund the money in your Razorpay dashboard. Then record it here.</p>
                <Button
                  variant="outline"
                  className="border-destructive/40 text-destructive"
                  disabled={act.isPending}
                  onClick={() => {
                    if (!confirmAction(`Have you already refunded ${formatINR(Number(o.total_paise))} in Razorpay for ${o.order_number}?`)) return
                    const note = window.prompt('Refund note (e.g. Razorpay refund ID)') ?? ''
                    act.mutate(() => rpc('admin_mark_refunded', { p_order_id: o.id, p_note: note || null }))
                  }}
                >
                  Mark as refunded
                </Button>
              </div>
            ) : null}
          </Card>

          <NoteCard order={o} busy={act.isPending} onSave={(n) => act.mutate(() => rpc('admin_set_order_note', { p_order_id: o.id, p_note: n }))} />
        </div>
      </div>
    </>
  )
}

function TrackingForm({ order, onSave, busy }: { order: OrderDetail; onSave: (courier: string, tracking: string, url: string) => void; busy: boolean }) {
  const [courier, setCourier] = useState(order.courier_name ?? '')
  const [tracking, setTracking] = useState(order.tracking_number ?? '')
  const [url, setUrl] = useState(order.tracking_url ?? '')
  if (order.status === 'placed' || order.status === 'cancelled') return null
  return (
    <form
      className="mt-5 grid gap-3 border-t border-line pt-4 sm:grid-cols-2"
      onSubmit={(e) => {
        e.preventDefault()
        onSave(courier, tracking, url)
      }}
    >
      <Field label="Courier name">
        <input value={courier} onChange={(e) => setCourier(e.target.value)} placeholder="e.g. Delhivery" className={inputClass} />
      </Field>
      <Field label="Tracking number">
        <input value={tracking} onChange={(e) => setTracking(e.target.value)} className={inputClass} />
      </Field>
      <Field label="Tracking link (optional)" className="sm:col-span-2">
        <input type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" className={inputClass} />
      </Field>
      <div className="sm:col-span-2">
        <Button type="submit" variant="outline" disabled={busy}>
          Save tracking
        </Button>
      </div>
    </form>
  )
}

function NoteCard({ order, onSave, busy }: { order: OrderDetail; onSave: (n: string) => void; busy: boolean }) {
  const [note, setNote] = useState(order.admin_note ?? '')
  return (
    <Card>
      <Field label="Private note" hint="Only visible to the shop team.">
        <textarea value={note} onChange={(e) => setNote(e.target.value)} className={textareaClass} />
      </Field>
      <Button variant="outline" className="mt-2" disabled={busy || note === (order.admin_note ?? '')} onClick={() => onSave(note)}>
        Save note
      </Button>
    </Card>
  )
}
