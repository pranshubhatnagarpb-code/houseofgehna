import { CheckCircle2, MapPin, XCircle } from 'lucide-react'
import { useState } from 'react'
import { normalizePincode } from '@shared/pincode'
import { savedPincode, usePincodeCheck } from './pincode-store'
import { cn } from '@/lib/utils'

export function PincodeChecker({ className, compact = false }: { className?: string; compact?: boolean }) {
  const stored = savedPincode.useValue()
  const [draft, setDraft] = useState<string | null>(null)
  const result = usePincodeCheck(stored)
  const value = draft ?? stored

  return (
    <div className={cn('rounded-md border border-line p-4', className)}>
      <form
        className="flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          savedPincode.set(normalizePincode(value))
          setDraft(null)
        }}
      >
        <label htmlFor={compact ? 'pin-cart' : 'pin-product'} className={cn('flex items-center gap-1.5 text-sm font-medium text-ink', compact && 'sr-only')}>
          <MapPin className="size-4 text-brand" aria-hidden />
          Check delivery
        </label>
        <input
          id={compact ? 'pin-cart' : 'pin-product'}
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={6}
          placeholder="Pincode"
          value={value}
          onChange={(e) => setDraft(e.target.value.replace(/\D/g, '').slice(0, 6))}
          className="h-10 min-w-0 flex-1 rounded-md border border-line bg-paper px-3 text-sm tracking-wider outline-none focus:border-brand"
        />
        <button type="submit" className="h-10 rounded-md px-3 text-sm font-semibold text-brand hover:bg-brand-tint">
          Check
        </button>
      </form>
      <div aria-live="polite" className="mt-2 min-h-5 text-sm">
        {result && 'pending' in result ? (
          <span className="text-ink-muted">Checking…</span>
        ) : result?.serviceable ? (
          <span className="flex items-start gap-1.5 text-brand">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              Delivers to {stored}. <span className="text-ink">{result.etaText}</span> · Free delivery
            </span>
          </span>
        ) : result ? (
          <span className="flex items-start gap-1.5 text-logo-red">
            <XCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
            {result.message}
          </span>
        ) : (
          <span className="text-ink-muted">We deliver across Rajasthan.</span>
        )}
      </div>
    </div>
  )
}
