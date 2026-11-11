import { useParams } from 'react-router'
import { Breadcrumbs } from '@/components/Breadcrumbs'
import { imageUrl } from '@/lib/images'
import { usePageMeta } from '@/lib/seo'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { useCategories, useFilterOptions } from './api'
import { CatalogView } from './CatalogView'

interface Resolved {
  title: string
  description: string
  bannerPath: string | null
  showCategories: boolean
}

/** /collections/:slug — a category slug, a metal value ('silver') or 'all'. */
function useCollection(slug: string): { resolved: Resolved | null; pending: boolean } {
  const categories = useCategories()
  const options = useFilterOptions()
  if (slug === 'all') {
    return {
      pending: false,
      resolved: {
        title: 'All Jewellery',
        description: 'Every piece in the House of Gehna collection, in silver and gold polish.',
        bannerPath: null,
        showCategories: true,
      },
    }
  }
  const category = categories.data?.find((c) => c.slug === slug)
  if (category) {
    return {
      pending: false,
      resolved: { title: category.name, description: category.description, bannerPath: category.banner_path, showCategories: false },
    }
  }
  const metal = options.data?.find((o) => o.option_group === 'metal' && o.value === slug)
  if (metal) {
    return {
      pending: false,
      resolved: {
        title: `${metal.label} Jewellery`,
        description: `Our complete ${metal.label.toLowerCase()} collection: rings, earrings, payals, chains and wedding sets.`,
        bannerPath: null,
        showCategories: true,
      },
    }
  }
  return { pending: categories.isPending || options.isPending, resolved: null }
}

export function CollectionPage() {
  const { slug = 'all' } = useParams()
  const { resolved, pending } = useCollection(slug)
  usePageMeta(resolved?.title, resolved?.description)

  if (!resolved && !pending) return <NotFoundPage />

  return (
    <>
      <section className="relative overflow-hidden bg-ivory">
        {resolved?.bannerPath && (
          <img
            src={imageUrl(resolved.bannerPath, 'site')}
            alt=""
            width={1600}
            height={400}
            fetchPriority="high"
            className="absolute inset-0 size-full object-cover opacity-90"
          />
        )}
        <div className="container-page relative py-8 md:py-12">
          <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: resolved?.title ?? '…' }]} />
          <h1 className="heading-caps mt-3 text-3xl md:text-5xl">{resolved?.title ?? ' '}</h1>
          {resolved?.description && <p className="mt-2 max-w-2xl text-sm text-ink-muted md:text-base">{resolved.description}</p>}
        </div>
      </section>
      <div className="container-page py-6 md:py-10">
        {resolved && <CatalogView key={slug} collection={slug} showCategories={resolved.showCategories} />}
      </div>
    </>
  )
}
