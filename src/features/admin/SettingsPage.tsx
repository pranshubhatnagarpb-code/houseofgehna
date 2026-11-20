import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { usePageMeta } from '@/lib/seo'
import { getSupabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { useAdmin } from './AdminLayout'
import { errorText } from './session'
import { Card, Field, inputClass, Notice, PageTitle, Spinner, textareaClass } from './ui'

interface Settings {
  store_name: string
  legal_name: string
  gstin: string | null
  address_line: string
  city: string
  pincode: string
  phone: string
  contact_email: string | null
  showroom_hours: string
  default_eta_text: string
  announcement_messages: string[]
  google_rating: number
  google_review_count: number
  google_maps_url: string
  instagram_url: string
  instagram_followers_text: string
  grievance_officer_name: string | null
  grievance_officer_email: string | null
  grievance_officer_phone: string | null
  policy_shipping: string
  policy_returns: string
  policy_privacy: string
  policy_terms: string
  invoice_prefix: string
  gst_rounding: 'line' | 'invoice'
  collect_buyer_gstin: boolean
  shipping_fee_paise: number
}
interface Private {
  owner_notification_email: string | null
  low_stock_threshold: number
}

const COLS =
  'store_name, legal_name, gstin, address_line, city, pincode, phone, contact_email, showroom_hours, default_eta_text, announcement_messages, google_rating, google_review_count, google_maps_url, instagram_url, instagram_followers_text, grievance_officer_name, grievance_officer_email, grievance_officer_phone, policy_shipping, policy_returns, policy_privacy, policy_terms, invoice_prefix, gst_rounding, collect_buyer_gstin, shipping_fee_paise'

const POLICIES = [
  ['policy_shipping', 'Shipping policy'],
  ['policy_returns', 'Returns & buy-back policy'],
  ['policy_privacy', 'Privacy policy'],
  ['policy_terms', 'Terms of use'],
] as const

export function SettingsPage() {
  const { role } = useAdmin()
  const canPrivate = role !== 'staff'
  const query = useQuery({
    queryKey: ['admin-settings'],
    queryFn: async () => {
      const sb = getSupabase()
      const s = await sb.from('store_settings').select(COLS).eq('id', 1).single()
      if (s.error) throw s.error
      const p = canPrivate ? await sb.from('private_settings').select('owner_notification_email, low_stock_threshold').eq('id', 1).maybeSingle() : null
      return { s: s.data as unknown as Settings, p: (p?.data ?? null) as Private | null }
    },
  })
  usePageMeta('Settings')
  if (query.isPending) return <Spinner />
  if (!query.data) return <Notice kind="error">Could not load settings.</Notice>
  return <Form initial={query.data.s} initialPrivate={query.data.p} />
}

function Form({ initial, initialPrivate }: { initial: Settings; initialPrivate: Private | null }) {
  const qc = useQueryClient()
  const [s, setS] = useState(initial)
  const [p, setP] = useState(initialPrivate)
  const [announcements, setAnnouncements] = useState(initial.announcement_messages.join('\n'))
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ kind: 'error' | 'success'; text: string } | null>(null)
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setS((x) => ({ ...x, [k]: v }))
  const text = (k: keyof Settings, label: string, opts: { hint?: string; type?: string; className?: string } = {}) => (
    <Field label={label} hint={opts.hint} className={opts.className}>
      <input type={opts.type ?? 'text'} value={String(s[k] ?? '')} onChange={(e) => set(k, e.target.value as never)} className={inputClass} />
    </Field>
  )

  const save = async () => {
    setBusy(true)
    setMessage(null)
    const sb = getSupabase()
    const gstin = s.gstin?.trim().toUpperCase() || null
    const rating = Number(s.google_rating)
    if (!(rating >= 0 && rating <= 5)) {
      setBusy(false)
      return setMessage({ kind: 'error', text: 'Google rating must be between 0 and 5.' })
    }
    const nullable = (v: string | null) => v?.trim() || null
    const { error } = await sb
      .from('store_settings')
      .update({
        ...s,
        gstin,
        contact_email: nullable(s.contact_email),
        grievance_officer_name: nullable(s.grievance_officer_name),
        grievance_officer_email: nullable(s.grievance_officer_email),
        grievance_officer_phone: nullable(s.grievance_officer_phone),
        google_rating: rating,
        google_review_count: Math.max(0, Math.round(Number(s.google_review_count))),
        announcement_messages: announcements
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean)
          .slice(0, 6),
      })
      .eq('id', 1)
    let err = error
    if (!err && p) {
      const r = await sb
        .from('private_settings')
        .update({ owner_notification_email: nullable(p.owner_notification_email), low_stock_threshold: Math.max(0, Math.round(Number(p.low_stock_threshold))) })
        .eq('id', 1)
      err = r.error
    }
    setBusy(false)
    if (err) setMessage({ kind: 'error', text: /gstin/i.test(err.message) ? 'The GSTIN does not look right. Please check it.' : errorText(err) })
    else {
      setMessage({ kind: 'success', text: 'Saved. The website updates within a few minutes.' })
      qc.invalidateQueries({ queryKey: ['settings'] })
      qc.invalidateQueries({ queryKey: ['admin-settings'] })
    }
  }

  return (
    <>
      <PageTitle title="Settings" subtitle="Shop details shown on the website, invoices and emails." />
      <div className="space-y-4">
        <Card className="grid gap-4 sm:grid-cols-2">
          <h2 className="font-sans text-base font-semibold sm:col-span-2">Shop details</h2>
          {text('store_name', 'Shop name')}
          {text('legal_name', 'Legal name (as on GST certificate)')}
          {text('gstin', 'GSTIN')}
          {text('phone', 'Phone shown on website')}
          {text('address_line', 'Address', { className: 'sm:col-span-2' })}
          {text('city', 'City')}
          {text('pincode', 'Pincode')}
          {text('contact_email', 'Shop email (shown on website)', { type: 'email' })}
          {text('showroom_hours', 'Showroom hours')}
        </Card>

        <Card className="grid gap-4 sm:grid-cols-2">
          <h2 className="font-sans text-base font-semibold sm:col-span-2">Website</h2>
          <Field label="Messages in the green bar at the top" hint="One message per line (up to 6)." className="sm:col-span-2">
            <textarea value={announcements} onChange={(e) => setAnnouncements(e.target.value)} className={textareaClass} />
          </Field>
          {text('default_eta_text', 'Delivery time shown to customers', { className: 'sm:col-span-2' })}
          {text('google_rating', 'Google rating', { type: 'number' })}
          {text('google_review_count', 'Number of Google reviews', { type: 'number' })}
          {text('google_maps_url', 'Google Maps link', { className: 'sm:col-span-2' })}
          {text('instagram_url', 'Instagram link')}
          {text('instagram_followers_text', 'Instagram followers (e.g. 81.4k)')}
        </Card>

        <Card className="grid gap-4 sm:grid-cols-3">
          <h2 className="font-sans text-base font-semibold sm:col-span-3">Grievance Officer (required by law)</h2>
          {text('grievance_officer_name', 'Name')}
          {text('grievance_officer_phone', 'Phone')}
          {text('grievance_officer_email', 'Email', { type: 'email' })}
        </Card>

        {p && (
          <Card className="grid gap-4 sm:grid-cols-2">
            <h2 className="font-sans text-base font-semibold sm:col-span-2">Alerts</h2>
            <Field label="Email for new-order alerts">
              <input type="email" value={p.owner_notification_email ?? ''} onChange={(e) => setP({ ...p, owner_notification_email: e.target.value })} className={inputClass} />
            </Field>
            <Field label="Low stock warning at" hint="Products with this many or fewer left show on the home screen.">
              <input type="number" min={0} value={p.low_stock_threshold} onChange={(e) => setP({ ...p, low_stock_threshold: Number(e.target.value) })} className={inputClass} />
            </Field>
          </Card>
        )}

        <Card className="space-y-4">
          <h2 className="font-sans text-base font-semibold">Policy pages</h2>
          <p className="text-xs text-ink-muted">Use “## ” at the start of a line for a heading, “- ” for a list item and **two stars** for bold.</p>
          {POLICIES.map(([k, label]) => (
            <details key={k} className="rounded-md border border-line p-3">
              <summary className="cursor-pointer text-sm font-medium">{label}</summary>
              <textarea value={s[k]} onChange={(e) => set(k, e.target.value)} className={cn(textareaClass, 'mt-3 min-h-80 font-mono text-xs')} />
            </details>
          ))}
        </Card>

        <Card>
          <details>
            <summary className="cursor-pointer text-sm font-medium">Tax & invoice settings (change only on your CA’s advice)</summary>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {text('invoice_prefix', 'Invoice number prefix', { hint: 'Invoices look like HOG/26-27/0001' })}
              <Field label="GST rounding">
                <select value={s.gst_rounding} onChange={(e) => set('gst_rounding', e.target.value as 'line' | 'invoice')} className={inputClass}>
                  <option value="line">Per item (default)</option>
                  <option value="invoice">Per invoice</option>
                </select>
              </Field>
              <label className="flex min-h-11 items-center gap-3 text-sm sm:col-span-2">
                <input type="checkbox" checked={s.collect_buyer_gstin} onChange={(e) => set('collect_buyer_gstin', e.target.checked)} className="size-5 accent-brand" />
                Let business customers enter their GSTIN at checkout
              </label>
            </div>
          </details>
        </Card>

        <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center gap-3 border-t border-line bg-[#f6f6f4]/95 px-4 py-3 md:mx-0 md:rounded-lg md:border">
          <Button size="xl" disabled={busy} onClick={save}>
            {busy ? 'Saving…' : 'Save settings'}
          </Button>
          {message && <Notice kind={message.kind}>{message.text}</Notice>}
        </div>
      </div>
    </>
  )
}
