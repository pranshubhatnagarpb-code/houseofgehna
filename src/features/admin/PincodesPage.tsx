import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { checkServiceability, isRajasthanPincode, type PincodeRule } from '@shared/pincode'
import { Button } from '@/components/ui/button'
import { usePageMeta } from '@/lib/seo'
import { getSupabase } from '@/lib/supabase'
import { useStoreSettings } from '@/lib/store-settings'
import { errorText } from './session'
import { confirmAction } from './format'
import { Card, Field, inputClass, Notice, PageTitle, Spinner, StatusPill } from './ui'

interface Row {
  pincode: string
  rule: 'allow' | 'deny'
  eta_text: string | null
  note: string | null
}

export function PincodesPage() {
  const qc = useQueryClient()
  const { settings } = useStoreSettings()
  const [form, setForm] = useState({ pincode: '', rule: 'deny' as 'allow' | 'deny', eta: '', note: '' })
  const [test, setTest] = useState('')
  const [message, setMessage] = useState<{ kind: 'error' | 'success'; text: string } | null>(null)
  const query = useQuery({
    queryKey: ['admin-pincodes'],
    queryFn: async () => {
      const { data, error } = await getSupabase().from('pincodes').select('pincode, rule, eta_text, note').order('pincode')
      if (error) throw error
      return (data ?? []) as Row[]
    },
  })
  const done = (text: string) => {
    setMessage({ kind: 'success', text })
    qc.invalidateQueries({ queryKey: ['admin-pincodes'] })
    qc.invalidateQueries({ queryKey: ['pincode'] })
  }
  const save = useMutation({
    mutationFn: async () => {
      if (!isRajasthanPincode(form.pincode)) throw new Error('Enter a Rajasthan pincode (301001–345999).')
      const { error } = await getSupabase()
        .from('pincodes')
        .upsert({ pincode: form.pincode, rule: form.rule, eta_text: form.rule === 'allow' ? form.eta.trim() || null : null, note: form.note.trim() || null })
      if (error) throw error
    },
    onSuccess: () => {
      done(`Saved ${form.pincode}.`)
      setForm({ pincode: '', rule: 'deny', eta: '', note: '' })
    },
    onError: (e) => setMessage({ kind: 'error', text: errorText(e) }),
  })
  const remove = useMutation({
    mutationFn: async (pin: string) => {
      const { error } = await getSupabase().from('pincodes').delete().eq('pincode', pin)
      if (error) throw error
    },
    onSuccess: () => done('Removed.'),
    onError: (e) => setMessage({ kind: 'error', text: errorText(e) }),
  })
  usePageMeta('Delivery pincodes')

  const rows = query.data ?? []
  const testRow = rows.find((r) => r.pincode === test)
  const testRule: PincodeRule | null = testRow ? { pincode: testRow.pincode, rule: testRow.rule, etaText: testRow.eta_text } : null
  const testResult = test.length === 6 ? checkServiceability(test, testRule, settings.default_eta_text) : null

  return (
    <>
      <PageTitle title="Delivery pincodes" subtitle="Every Rajasthan pincode gets delivery by default. Block a pincode here, or give one a different delivery time." />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="space-y-3">
          <h2 className="font-sans text-base font-semibold">Add or change a pincode</h2>
          <Field label="Pincode">
            <input inputMode="numeric" maxLength={6} value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value.replace(/\D/g, '') })} className={inputClass} />
          </Field>
          <fieldset className="flex gap-4 text-sm">
            <label className="flex min-h-11 items-center gap-2">
              <input type="radio" checked={form.rule === 'deny'} onChange={() => setForm({ ...form, rule: 'deny' })} className="size-5 accent-brand" />
              Do not deliver here
            </label>
            <label className="flex min-h-11 items-center gap-2">
              <input type="radio" checked={form.rule === 'allow'} onChange={() => setForm({ ...form, rule: 'allow' })} className="size-5 accent-brand" />
              Deliver, with a special time
            </label>
          </fieldset>
          {form.rule === 'allow' && (
            <Field label="Delivery time text" hint={`Default: “${settings.default_eta_text}”`}>
              <input value={form.eta} maxLength={80} onChange={(e) => setForm({ ...form, eta: e.target.value })} placeholder="e.g. Delivered in 1–2 working days" className={inputClass} />
            </Field>
          )}
          <Field label="Note (optional)">
            <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} className={inputClass} />
          </Field>
          {message && <Notice kind={message.kind}>{message.text}</Notice>}
          <Button size="xl" disabled={save.isPending || form.pincode.length !== 6} onClick={() => save.mutate()}>
            Save
          </Button>
        </Card>

        <Card className="space-y-3">
          <h2 className="font-sans text-base font-semibold">Test a pincode</h2>
          <input inputMode="numeric" maxLength={6} value={test} onChange={(e) => setTest(e.target.value.replace(/\D/g, ''))} placeholder="Type a pincode" className={inputClass} />
          {testResult && <Notice kind={testResult.serviceable ? 'success' : 'error'}>{testResult.serviceable ? `Delivers · ${testResult.etaText}` : testResult.message}</Notice>}
        </Card>
      </div>

      <Card className="mt-4">
        <h2 className="mb-3 font-sans text-base font-semibold">Special pincodes ({rows.length})</h2>
        {query.isPending ? (
          <Spinner />
        ) : rows.length === 0 ? (
          <p className="text-sm text-ink-muted">None. All Rajasthan pincodes get the default delivery time.</p>
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((r) => (
              <li key={r.pincode} className="flex flex-wrap items-center gap-3 py-2.5 text-sm">
                <span className="w-16 font-mono">{r.pincode}</span>
                <StatusPill tone={r.rule === 'deny' ? 'red' : 'green'}>{r.rule === 'deny' ? 'No delivery' : r.eta_text || 'Default time'}</StatusPill>
                <span className="flex-1 text-ink-muted">{r.note}</span>
                <button type="button" aria-label={`Remove ${r.pincode}`} onClick={() => confirmAction(`Remove ${r.pincode} from the list?`) && remove.mutate(r.pincode)} className="p-2 text-destructive">
                  <Trash2 className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  )
}
