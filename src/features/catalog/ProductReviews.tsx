import { BadgeCheck } from 'lucide-react'
import { Stars } from '@/components/RatingChip'
import { useReviews } from './api'

const dateFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

export function ProductReviews({ productId, avg, count }: { productId: string; avg: number; count: number }) {
  const { data: reviews, isPending } = useReviews(productId)

  const dist = [5, 4, 3, 2, 1].map((star) => ({ star, n: reviews?.filter((r) => r.rating === star).length ?? 0 }))
  const shown = reviews?.length ?? 0

  return (
    <section id="reviews" aria-labelledby="reviews-title" className="scroll-mt-32">
      <h2 id="reviews-title" className="heading-caps text-2xl md:text-3xl">
        Customer reviews
      </h2>

      {count === 0 ? (
        <p className="mt-4 text-sm text-ink-muted">
          No reviews yet. Customers who have received this piece can review it from <span className="text-ink">My orders</span>.
        </p>
      ) : (
        <div className="mt-6 grid gap-10 md:grid-cols-[260px_1fr]">
          <div>
            <p className="font-serif text-5xl text-ink">{avg.toFixed(1)}</p>
            <Stars value={avg} className="mt-1" />
            <p className="mt-1 text-sm text-ink-muted">
              Based on {count} {count === 1 ? 'review' : 'reviews'}
            </p>
            {shown > 0 && (
              <ul className="mt-5 space-y-1.5" aria-label="Rating breakdown">
                {dist.map(({ star, n }) => (
                  <li key={star} className="flex items-center gap-2 text-xs text-ink-muted">
                    <span className="w-3">{star}</span>
                    <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-brand-tint">
                      <span className="block h-full rounded-full bg-brand" style={{ width: `${(n / shown) * 100}%` }} />
                    </span>
                    <span className="w-6 text-right">{n}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <ul className="divide-y divide-line">
            {isPending &&
              [0, 1].map((i) => (
                <li key={i} className="animate-pulse py-5">
                  <div className="h-3 w-24 rounded bg-ivory" />
                  <div className="mt-3 h-3 w-3/4 rounded bg-ivory" />
                </li>
              ))}
            {reviews?.map((r) => (
              <li key={r.id} className="py-5 first:pt-0">
                <Stars value={r.rating} />
                {r.title && <p className="mt-2 font-medium text-ink">{r.title}</p>}
                {r.body && <p className="mt-1 text-sm leading-relaxed text-ink/85">{r.body}</p>}
                <p className="mt-2 flex flex-wrap items-center gap-x-2 text-xs text-ink-muted">
                  <span className="text-ink">{r.author_name}</span>
                  <span className="inline-flex items-center gap-1 text-brand">
                    <BadgeCheck className="size-3.5" aria-hidden /> Verified buyer
                  </span>
                  <span>· {dateFmt.format(new Date(r.created_at))}</span>
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}
