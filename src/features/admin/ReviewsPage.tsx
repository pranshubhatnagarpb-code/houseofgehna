import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Stars } from '@/components/RatingChip'
import { usePageMeta } from '@/lib/seo'
import { getSupabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { errorText } from './session'
import { dateOnly } from './format'
import { Notice, PageTitle, Spinner, StatusPill } from './ui'

type Status = 'pending' | 'approved' | 'rejected'
interface ReviewRow {
  id: string
  rating: number
  title: string
  body: string
  author_name: string
  status: Status
  is_demo: boolean
  created_at: string
  product: { name: string; slug: string } | null
}

export function ReviewsPage() {
  const [tab, setTab] = useState<Status>('pending')
  const qc = useQueryClient()
  const [error, setError] = useState<string | null>(null)
  const query = useQuery({
    queryKey: ['admin-reviews', tab],
    queryFn: async () => {
      const { data, error: e } = await getSupabase()
        .from('reviews')
        .select('id, rating, title, body, author_name, status, is_demo, created_at, product:products(name, slug)')
        .eq('status', tab)
        .order('created_at', { ascending: false })
        .limit(100)
      if (e) throw e
      return (data ?? []) as unknown as ReviewRow[]
    },
  })
  const update = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: Status }) => {
      const { error: e } = await getSupabase().from('reviews').update({ status }).eq('id', id)
      if (e) throw e
    },
    onSuccess: () => {
      setError(null)
      qc.invalidateQueries({ queryKey: ['admin-reviews'] })
      qc.invalidateQueries({ queryKey: ['admin-dashboard'] })
    },
    onError: (e) => setError(errorText(e)),
  })
  usePageMeta('Reviews')

  return (
    <>
      <PageTitle title="Reviews" subtitle="Only customers who received the piece can write a review. Nothing shows on the website until you approve it." />
      <div className="mb-4 flex gap-2">
        {(['pending', 'approved', 'rejected'] as const).map((s) => (
          <button key={s} type="button" onClick={() => setTab(s)} className={cn('h-10 rounded-full border px-4 text-sm capitalize', tab === s ? 'border-brand bg-brand text-white' : 'border-line bg-paper')}>
            {s === 'pending' ? 'To check' : s}
          </button>
        ))}
      </div>
      {error && <Notice kind="error">{error}</Notice>}
      {query.isPending ? (
        <Spinner />
      ) : query.data?.length === 0 ? (
        <p className="rounded-lg border border-line bg-paper p-8 text-center text-ink-muted">Nothing here.</p>
      ) : (
        <ul className="space-y-3">
          {query.data?.map((r) => (
            <li key={r.id} className="rounded-lg border border-line bg-paper p-4">
              <div className="flex flex-wrap items-center gap-2">
                <Stars value={r.rating} />
                {r.is_demo && <StatusPill tone="amber">Demo</StatusPill>}
                <span className="text-xs text-ink-muted">
                  {r.author_name} · {dateOnly.format(new Date(r.created_at))}
                </span>
              </div>
              {r.product && (
                <a href={`/products/${r.product.slug}`} target="_blank" rel="noreferrer" className="mt-1 block text-sm text-brand">
                  {r.product.name}
                </a>
              )}
              {r.title && <p className="mt-2 font-medium">{r.title}</p>}
              {r.body && <p className="mt-1 text-sm text-ink/85">{r.body}</p>}
              <div className="mt-3 flex gap-2">
                {r.status !== 'approved' && (
                  <Button disabled={update.isPending} onClick={() => update.mutate({ id: r.id, status: 'approved' })}>
                    Approve
                  </Button>
                )}
                {r.status !== 'rejected' && (
                  <Button variant="outline" disabled={update.isPending} onClick={() => update.mutate({ id: r.id, status: 'rejected' })}>
                    {r.status === 'approved' ? 'Hide' : 'Reject'}
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
