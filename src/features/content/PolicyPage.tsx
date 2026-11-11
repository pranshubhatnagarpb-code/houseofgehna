import { Link, useParams } from 'react-router'
import { Breadcrumbs } from '@/components/Breadcrumbs'
import { Markdown } from '@/components/Markdown'
import { usePageMeta } from '@/lib/seo'
import { useStoreSettings, type StoreSettings } from '@/lib/store-settings'
import { cn } from '@/lib/utils'
import { NotFoundPage } from '@/pages/NotFoundPage'

const POLICIES = {
  shipping: { title: 'Shipping Policy', field: 'policy_shipping' },
  returns: { title: 'Returns & Exchanges', field: 'policy_returns' },
  privacy: { title: 'Privacy Policy', field: 'policy_privacy' },
  terms: { title: 'Terms of Use', field: 'policy_terms' },
} as const satisfies Record<string, { title: string; field: keyof StoreSettings }>

type PolicySlug = keyof typeof POLICIES
const isPolicy = (s: string | undefined): s is PolicySlug => !!s && s in POLICIES

export function PolicyPage() {
  const { slug } = useParams()
  const { settings, isPending, isError } = useStoreSettings()
  const policy = isPolicy(slug) ? POLICIES[slug] : null
  usePageMeta(policy?.title)
  if (!policy) return <NotFoundPage />

  const text = settings[policy.field]

  return (
    <div className="container-page py-8 md:py-12">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: policy.title }]} />
      <div className="mt-6 grid gap-10 lg:grid-cols-[220px_1fr]">
        <nav aria-label="Policies" className="order-last lg:order-first">
          <ul className="flex flex-wrap gap-2 lg:flex-col lg:gap-1">
            {(Object.keys(POLICIES) as PolicySlug[]).map((s) => (
              <li key={s}>
                <Link
                  to={`/policies/${s}`}
                  className={cn(
                    'block rounded-md px-3 py-2 text-sm',
                    s === slug ? 'bg-brand-tint font-medium text-brand' : 'text-ink-muted hover:text-brand',
                  )}
                >
                  {POLICIES[s].title}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <article className="max-w-3xl">
          <h1 className="heading-caps text-3xl md:text-4xl">{policy.title}</h1>
          <div className="mt-6">
            {text ? (
              <Markdown source={text} />
            ) : isPending ? (
              <div className="space-y-3" aria-busy>
                {[0, 1, 2].map((i) => (
                  <div key={i} className="h-4 animate-pulse rounded bg-ivory" />
                ))}
              </div>
            ) : (
              <p className="text-ink-muted">
                {isError ? 'This page could not be loaded just now. Please try again shortly.' : 'This policy is being updated.'} For
                questions, call us on {settings.phone}.
              </p>
            )}
          </div>
        </article>
      </div>
    </div>
  )
}
