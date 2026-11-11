import { Star } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Brand-green chip with a white star: "4.6 ★ | 12". Hidden when there are no reviews. */
export function RatingChip({ avg, count, className }: { avg: number; count: number; className?: string }) {
  if (count <= 0) return null
  return (
    <span
      className={cn('inline-flex items-center gap-1 rounded bg-brand px-1.5 py-0.5 text-[11px] font-semibold text-white', className)}
      aria-label={`Rated ${avg.toFixed(1)} out of 5 from ${count} ${count === 1 ? 'review' : 'reviews'}`}
    >
      {avg.toFixed(1)}
      <Star className="size-3 fill-current" aria-hidden />
      <span className="font-normal text-white/80" aria-hidden>
        | {count}
      </span>
    </span>
  )
}

/** Five read-only stars for review lists. */
export function Stars({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn('inline-flex gap-0.5 text-brand', className)} aria-label={`${value} out of 5 stars`} role="img">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} className={cn('size-3.5', i <= Math.round(value) ? 'fill-current' : 'text-line')} aria-hidden />
      ))}
    </span>
  )
}
