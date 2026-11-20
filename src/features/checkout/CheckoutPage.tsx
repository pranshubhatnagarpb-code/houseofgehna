import { useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Lock, ShieldCheck, XCircle } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { formatINR } from '@shared/money'
import { checkoutSchema, type CheckoutInput } from '@shared/schemas'
import { Breadcrumbs } from '@/components/Breadcrumbs'
import { Button } from '@/components/ui/button'
import { cartTotals, useCartItems } from '@/features/cart/api'
import { cart, useCartLines } from '@/features/cart/cart-store'
import { savedPincode, usePincodeCheck } from '@/features/pincode/pincode-store'
import { imageUrl } from '@/lib/images'
import { createLocalStore } from '@/lib/local-store'
import { usePageMeta } from '@/lib/seo'
import { telHref, useStoreSettings } from '@/lib/store-settings'
import { getSupabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { openRazorpay } from './razorpay'
import { rememberOrder } from './recent-orders'

type Form = Omit<CheckoutInput, 'items'> & { address: Required<CheckoutInput['address']> }

const EMPTY: Form = {
  name: '',
  email: '',
  phone: '',
  address: { line1: '', line2: '', landmark: '', city: '', pincode: '' },
  buyerGstin: '',
  buyerLegalName: '',
}

/** Contact + address remembered on this device for next time (never sent anywhere else). */
const savedDetails = createLocalStore<Form | null>('hog-checkout-v1', null, (raw) => {
  const r = raw as Partial<Form> | null
  if (!r || typeof r !== 'object' || typeof r.name !== 'string') return null
  return { ...EMPTY, ...r, address: { ...EMPTY.address, ...(r.address ?? {}) } }
})

interface CreateOrderResult {
  orderNumber: string
  accessToken: string
  razorpayOrderId: string
  amount: number
  keyId: string
  prefill: { name: string; email: string; contact: string }
}

async function invoke<T>(name: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await getSupabase().functions.invoke<T>(name, { body })
  if (error) {
    // FunctionsHttpError carries the response; surface our friendly { error } message.
    const ctx = (error as { context?: Response }).context
    let message = 'Something went wrong. Please try again.'
    let payload: Record<string, unknown> = {}
    try {
      payload = ((await ctx?.json()) ?? {}) as Record<string, unknown>
      if (typeof payload.error === 'string') message = payload.error
    } catch {
      /* not JSON */
    }
    throw Object.assign(new Error(message), { payload })
  }
  return data as T
}

function TextField({ label, value, onChange, error, className, ...rest }: { label: string; value: string; onChange: (v: string) => void; error?: string; className?: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  return (
    <label className={cn('block', className)}>
      <span className="mb-1.5 block text-sm font-medium text-ink">{label}</span>
      <input
        {...rest}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={!!error}
        className={cn('h-12 w-full rounded-md border bg-paper px-3 text-base text-ink outline-none focus:border-brand', error ? 'border-destructive' : 'border-input')}
      />
      {error && <span className="mt-1 block text-xs font-medium text-destructive">{error}</span>}
    </label>
  )
}

export function CheckoutPage() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { settings } = useStoreSettings()
  const lines = useCartLines()
  const items = useCartItems(lines)
  const [form, setForm] = useState<Form>(() => {
    const saved = savedDetails.get()
    const pin = savedPincode.get()
    const base = saved ?? EMPTY
    return { ...base, address: { ...base.address, pincode: base.address.pincode || pin } }
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [status, setStatus] = useState<'idle' | 'creating' | 'paying' | 'verifying'>('idle')
  const [message, setMessage] = useState<string | null>(null)
  const pending = useRef<{ key: string; order: CreateOrderResult } | null>(null)
  const pin = usePincodeCheck(form.address.pincode.length === 6 ? form.address.pincode : '')
  usePageMeta('Checkout')

  useEffect(() => {
    if (form.address.pincode.length === 6) savedPincode.set(form.address.pincode)
  }, [form.address.pincode])

  const set = (k: keyof Form, v: string) => setForm((f) => ({ ...f, [k]: v }))
  const setAddr = (k: keyof Form['address'], v: string) => setForm((f) => ({ ...f, address: { ...f.address, [k]: v } }))
  const live = items.data?.items ?? []
  const { subtotal, savings } = cartTotals(live)
  const soldOut = live.some((i) => i.stock === 0 || i.stock < i.qty)
  const busy = status !== 'idle'

  if (lines.length === 0 && status === 'idle') {
    return (
      <section className="container-page flex flex-col items-center py-24 text-center">
        <h1 className="heading-caps text-3xl">Your bag is empty</h1>
        <Button asChild size="xl" className="mt-6">
          <Link to="/collections/all">Browse jewellery</Link>
        </Button>
      </section>
    )
  }

  const pay = async (e: React.FormEvent) => {
    e.preventDefault()
    setMessage(null)
    const parsed = checkoutSchema.safeParse({ ...form, items: lines })
    if (!parsed.success) {
      const errs: Record<string, string> = {}
      for (const i of parsed.error.issues) errs[i.path.join('.')] ??= i.message
      setErrors(errs)
      document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
      return
    }
    if (pin && !('pending' in pin) && !pin.serviceable) {
      setErrors({ 'address.pincode': pin.message })
      return
    }
    setErrors({})
    savedDetails.set(form)

    try {
      // Re-use the pending order if nothing changed since the shopper closed the payment window.
      const key = JSON.stringify(parsed.data)
      let order = pending.current?.key === key ? pending.current.order : null
      if (!order) {
        setStatus('creating')
        order = await invoke<CreateOrderResult>('create-order', parsed.data)
        pending.current = { key, order }
        rememberOrder(order.orderNumber, order.accessToken)
      }
      setStatus('paying')
      const brand = getComputedStyle(document.documentElement).getPropertyValue('--brand').trim() || undefined
      const result = await openRazorpay({
        key: order.keyId,
        amount: order.amount,
        currency: 'INR',
        name: settings.store_name,
        description: `Order ${order.orderNumber}`,
        order_id: order.razorpayOrderId,
        prefill: order.prefill,
        notes: { order_number: order.orderNumber },
        theme: brand ? { color: brand } : undefined,
      })
      if (result.status === 'dismissed') {
        setStatus('idle')
        setMessage('Payment was not completed. Your bag is saved; you can try again.')
        return
      }
      if (result.status === 'failed') {
        setStatus('idle')
        setMessage(`${result.message} No money has been taken. Please try again or use another method.`)
        return
      }
      setStatus('verifying')
      try {
        await invoke('verify-payment', { orderNumber: order.orderNumber, ...result.response })
      } catch {
        // The Razorpay webhook confirms the payment independently; the order page waits for it.
      }
      cart.clear()
      pending.current = null
      navigate(`/order/${order.orderNumber}?t=${order.accessToken}`, { replace: true })
    } catch (err) {
      setStatus('idle')
      const payload = (err as { payload?: { field?: string; problems?: unknown[] } }).payload
      if (payload?.field) setErrors({ [payload.field]: (err as Error).message })
      if (payload?.problems) qc.invalidateQueries({ queryKey: ['cart-items'] })
      setMessage((err as Error).message)
    }
  }

  return (
    <div className="container-page py-6 md:py-10">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Checkout' }]} />
      <h1 className="heading-caps mt-4 text-3xl md:text-4xl">Checkout</h1>

      <form onSubmit={pay} noValidate className="mt-6 grid gap-8 lg:grid-cols-[1.3fr_1fr] lg:gap-12">
        <div className="space-y-8">
          <fieldset disabled={busy} className="space-y-4">
            <legend className="mb-3 font-serif text-2xl">1. Contact</legend>
            <TextField label="Full name" autoComplete="name" value={form.name} onChange={(v) => set('name', v)} error={errors.name} />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="Mobile number" type="tel" inputMode="tel" autoComplete="tel-national" value={form.phone} onChange={(v) => set('phone', v)} error={errors.phone} />
              <TextField label="Email" type="email" autoComplete="email" value={form.email} onChange={(v) => set('email', v)} error={errors.email} />
            </div>
            <p className="text-xs text-ink-muted">We send your order confirmation and GST invoice to this email.</p>
          </fieldset>

          <fieldset disabled={busy} className="space-y-4">
            <legend className="mb-3 font-serif text-2xl">2. Delivery address</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <TextField
                  label="Pincode"
                  inputMode="numeric"
                  autoComplete="postal-code"
                  maxLength={6}
                  value={form.address.pincode}
                  onChange={(v) => setAddr('pincode', v.replace(/\D/g, '').slice(0, 6))}
                  error={errors['address.pincode']}
                />
                <p className="mt-1.5 min-h-5 text-sm" aria-live="polite">
                  {pin && 'pending' in pin ? (
                    <span className="text-ink-muted">Checking…</span>
                  ) : pin?.serviceable ? (
                    <span className="flex items-center gap-1 text-brand">
                      <CheckCircle2 className="size-4" /> {pin.etaText} · Free delivery
                    </span>
                  ) : pin ? (
                    <span className="flex items-center gap-1 text-logo-red">
                      <XCircle className="size-4" /> {pin.message}
                    </span>
                  ) : null}
                </p>
              </div>
              <TextField label="City / town" autoComplete="address-level2" value={form.address.city} onChange={(v) => setAddr('city', v)} error={errors['address.city']} />
            </div>
            <TextField label="House / flat, building, street" autoComplete="address-line1" value={form.address.line1} onChange={(v) => setAddr('line1', v)} error={errors['address.line1']} />
            <TextField label="Area, colony (optional)" autoComplete="address-line2" value={form.address.line2} onChange={(v) => setAddr('line2', v)} />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="Landmark (optional)" value={form.address.landmark} onChange={(v) => setAddr('landmark', v)} />
              <TextField label="State" value="Rajasthan" onChange={() => undefined} readOnly disabled />
            </div>
            <p className="text-xs text-ink-muted">We currently deliver only within Rajasthan.</p>
          </fieldset>

          {settings.collect_buyer_gstin && (
            <fieldset disabled={busy} className="space-y-4">
              <legend className="mb-3 font-serif text-2xl">Business invoice (optional)</legend>
              <div className="grid gap-4 sm:grid-cols-2">
                <TextField label="GSTIN" value={form.buyerGstin ?? ''} onChange={(v) => set('buyerGstin', v.toUpperCase())} error={errors.buyerGstin} maxLength={15} />
                <TextField label="Business name" value={form.buyerLegalName ?? ''} onChange={(v) => set('buyerLegalName', v)} />
              </div>
            </fieldset>
          )}
        </div>

        <aside className="lg:sticky lg:top-36 lg:self-start">
          <div className="rounded-lg border border-line bg-ivory p-5">
            <h2 className="mb-4 font-serif text-2xl">3. Review & pay</h2>
            {items.isPending ? (
              <p className="text-sm text-ink-muted">Loading your bag…</p>
            ) : (
              <ul className="divide-y divide-line">
                {live.map((i) => (
                  <li key={i.variantId} className="flex gap-3 py-3">
                    {i.imagePath && <img src={imageUrl(i.imagePath)} alt="" width={56} height={70} className="aspect-[4/5] w-14 shrink-0 rounded object-cover" />}
                    <div className="min-w-0 flex-1 text-sm">
                      <p className="line-clamp-2 text-ink">{i.name}</p>
                      <p className="text-xs text-ink-muted">
                        {[i.label, `Qty ${i.qty}`].filter(Boolean).join(' · ')}
                      </p>
                      {(i.stock === 0 || i.stock < i.qty) && <p className="text-xs font-medium text-logo-red">{i.stock === 0 ? 'Sold out' : `Only ${i.stock} left`}</p>}
                    </div>
                    <p className="text-sm font-semibold">{formatINR(i.pricePaise * i.qty)}</p>
                  </li>
                ))}
              </ul>
            )}
            <dl className="mt-3 space-y-1.5 border-t border-line pt-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-ink-muted">Subtotal</dt>
                <dd>{formatINR(subtotal)}</dd>
              </div>
              {savings > 0 && (
                <div className="flex justify-between text-brand">
                  <dt>You save</dt>
                  <dd>{formatINR(savings)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-ink-muted">Delivery</dt>
                <dd className="text-brand">Free</dd>
              </div>
              <div className="flex justify-between border-t border-line pt-2 text-lg font-semibold">
                <dt>Total</dt>
                <dd>{formatINR(subtotal)}</dd>
              </div>
              <p className="text-xs text-ink-muted">Inclusive of all taxes. A GST invoice is emailed after payment.</p>
            </dl>

            {message && (
              <p role="alert" className="mt-4 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
                {message}
              </p>
            )}
            <Button type="submit" size="xl" className="mt-4 w-full" disabled={busy || soldOut || items.isPending || live.length === 0}>
              <Lock className="size-4" />
              {status === 'creating' ? 'Preparing…' : status === 'paying' ? 'Complete payment in the window…' : status === 'verifying' ? 'Confirming payment…' : `Pay ${formatINR(subtotal)}`}
            </Button>
            {soldOut && <p className="mt-2 text-center text-xs text-logo-red">Some items are no longer available. Please update your bag.</p>}
            <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-ink-muted">
              <ShieldCheck className="size-4 text-brand" /> Secure payment by Razorpay · UPI, cards, net banking
            </p>
            <p className="mt-2 text-center text-xs text-ink-muted">
              By paying you agree to our{' '}
              <Link to="/policies/terms" className="underline">
                terms
              </Link>{' '}
              and{' '}
              <Link to="/policies/returns" className="underline">
                buy-back policy
              </Link>
              . Need help?{' '}
              <a href={telHref(settings.phone)} className="underline">
                {settings.phone}
              </a>
            </p>
          </div>
        </aside>
      </form>
    </div>
  )
}
