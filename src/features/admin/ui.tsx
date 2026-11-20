import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Small, consistent building blocks for the admin screens (big targets, plain words). */

export function PageTitle({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-sans text-2xl font-semibold text-ink md:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-ink-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return <section className={cn('rounded-lg border border-line bg-paper p-4 md:p-5', className)}>{children}</section>
}

export function Field({ label, hint, error, children, className }: { label: string; hint?: string; error?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn('block', className)}>
      <span className="mb-1.5 block text-sm font-medium text-ink">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-ink-muted">{hint}</span>}
      {error && <span className="mt-1 block text-xs font-medium text-destructive">{error}</span>}
    </label>
  )
}

export const inputClass =
  'h-11 w-full rounded-md border border-input bg-paper px-3 text-base text-ink outline-none focus:border-brand disabled:bg-muted disabled:text-ink-muted md:text-sm'
export const textareaClass =
  'min-h-24 w-full rounded-md border border-input bg-paper px-3 py-2 text-base text-ink outline-none focus:border-brand disabled:bg-muted md:text-sm'

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('size-5 animate-spin text-brand', className)} aria-label="Loading" />
}

export function Notice({ kind = 'info', children }: { kind?: 'info' | 'error' | 'success'; children: React.ReactNode }) {
  return (
    <p
      role={kind === 'error' ? 'alert' : 'status'}
      className={cn(
        'rounded-md px-3 py-2 text-sm',
        kind === 'error' && 'bg-destructive/10 text-destructive',
        kind === 'success' && 'bg-brand-tint text-brand',
        kind === 'info' && 'bg-muted text-ink-muted',
      )}
    >
      {children}
    </p>
  )
}

export function StatusPill({ tone, children }: { tone: 'green' | 'amber' | 'red' | 'grey' | 'blue'; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
        tone === 'green' && 'bg-brand-tint text-brand',
        tone === 'amber' && 'bg-amber-100 text-amber-900',
        tone === 'red' && 'bg-destructive/10 text-destructive',
        tone === 'grey' && 'bg-muted text-ink-muted',
        tone === 'blue' && 'bg-sky-100 text-sky-900',
      )}
    >
      {children}
    </span>
  )
}
