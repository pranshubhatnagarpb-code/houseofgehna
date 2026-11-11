import { BadgeCheck, MapPin, Phone, RotateCcw, Star, Truck } from 'lucide-react'
import { Link } from 'react-router'
import { InstagramIcon } from '@/components/icons/InstagramIcon'
import { ProductGrid, ProductGridSkeleton } from '@/components/ProductGrid'
import { Button } from '@/components/ui/button'
import { useCategories, useProductRail } from '@/features/catalog/api'
import { imageUrl } from '@/lib/images'
import { usePageMeta } from '@/lib/seo'
import { CATEGORY_NAV, SITE } from '@/lib/site'
import { telHref, useStoreSettings } from '@/lib/store-settings'

/** Category tiles: live from the database, static list while loading / if offline. */
function useCategoryTiles() {
  const { data } = useCategories()
  // DEMO: tile photos fall back to /demo/categories until each category has a banner uploaded in admin.
  const demo = (slug: string) => `/demo/categories/${slug}.webp`
  if (data?.length) return data.map((c) => ({ slug: c.slug, label: c.name, image: c.banner_path ? imageUrl(c.banner_path, 'site') : demo(c.slug) }))
  return CATEGORY_NAV.filter((c) => c.to !== '/collections/silver').map((c) => {
    const slug = c.to.split('/').pop() ?? ''
    return { slug, label: c.label, image: demo(slug) }
  })
}

function Rail({ title, subtitle, name, args, viewAll }: { title: string; subtitle: string; name: string; args: Parameters<typeof useProductRail>[1]; viewAll: string }) {
  const { data, isPending, isError } = useProductRail(name, args)
  if (isError || (!isPending && !data?.length)) return null
  return (
    <section className="container-page py-12 lg:py-16">
      <div className="mb-8 text-center">
        <h2 className="heading-caps text-3xl md:text-4xl">{title}</h2>
        <p className="mt-2 text-sm text-ink-muted">{subtitle}</p>
      </div>
      {isPending ? <ProductGridSkeleton /> : <ProductGrid products={data ?? []} priorityCount={0} />}
      <div className="mt-10 text-center">
        <Button asChild variant="outline" size="xl" className="border-brand text-brand">
          <Link to={viewAll}>View all</Link>
        </Button>
      </div>
    </section>
  )
}

export function HomePage() {
  const { settings } = useStoreSettings()
  const tiles = useCategoryTiles()
  usePageMeta('')

  const trust = [
    { icon: Star, title: `${settings.google_rating.toFixed(1)} on Google`, text: `Rated by ${settings.google_review_count} customers` },
    { icon: BadgeCheck, title: '92.5 Sterling Silver', text: 'Purity you can trust' },
    { icon: Truck, title: 'Free delivery', text: 'Anywhere in Rajasthan' },
    { icon: RotateCcw, title: 'Buy-back', text: 'Clear terms on every piece' },
  ]

  return (
    <>
      <section className="relative overflow-hidden bg-ivory">
        <picture>
          <source media="(min-width: 768px)" srcSet="/demo/banners/home-desktop.webp" width={1600} height={640} />
          <img
            src="/demo/banners/home-mobile.webp"
            alt=""
            width={800}
            height={1000}
            fetchPriority="high"
            className="h-[560px] w-full object-cover object-right md:h-[520px] lg:h-[600px]"
          />
        </picture>
        <div className="absolute inset-0 flex items-end md:items-center">
          <div className="container-page pb-12 md:pb-0">
            <div className="max-w-xl rounded-lg bg-paper/85 p-6 backdrop-blur-sm md:bg-transparent md:p-0 md:backdrop-blur-none">
              <p className="text-[11px] font-medium tracking-[0.22em] text-brand uppercase md:text-xs">{SITE.showroomLine}</p>
              <h1 className="mt-4 font-serif text-[2.6rem] leading-[1.08] font-medium tracking-[0.06em] text-ink uppercase md:text-6xl lg:text-7xl">
                Silver, made to be worn
              </h1>
              <p className="mt-4 font-serif text-xl text-ink-muted italic">{SITE.tagline}</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <Button asChild size="xl">
                  <Link to="/collections/silver">Shop silver</Link>
                </Button>
                <Button asChild size="xl" variant="outline" className="border-brand text-brand hover:bg-brand-tint">
                  <Link to="/collections/sets">Wedding sets</Link>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-b border-line">
        <ul className="container-page grid grid-cols-2 gap-x-4 gap-y-6 py-8 md:grid-cols-4">
          {trust.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex items-center gap-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-tint text-brand">
                <Icon className="size-5" />
              </span>
              <span>
                <span className="block text-sm font-semibold text-ink">{title}</span>
                <span className="block text-xs text-ink-muted">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="container-page py-14 lg:py-20">
        <div className="mb-8 text-center">
          <h2 className="heading-caps text-3xl md:text-4xl">Shop by category</h2>
          <p className="mt-2 text-sm text-ink-muted">Sterling silver and gold polish, for every day and every celebration</p>
        </div>
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-7 lg:gap-5">
          {tiles.map((c) => (
            <li key={c.slug}>
              <Link to={`/collections/${c.slug}`} className="group block text-center">
                <span className="block overflow-hidden rounded-full border border-line bg-ivory">
                  <img
                    src={c.image}
                    alt=""
                    width={800}
                    height={1000}
                    loading="lazy"
                    decoding="async"
                    onError={(e) => (e.currentTarget.style.visibility = 'hidden')}
                    className="aspect-square w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </span>
                <span className="mt-3 block text-xs font-medium tracking-[0.14em] text-ink uppercase group-hover:text-brand">{c.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="bg-ivory">
        <Rail
          name="featured"
          title="Bestsellers"
          subtitle="The pieces Udaipur keeps coming back for"
          args={{ featuredOnly: true, limit: 8 }}
          viewAll="/collections/all"
        />
      </div>

      <Rail
        name="new"
        title="New arrivals"
        subtitle="Fresh from the showroom"
        args={{ filters: { sort: 'newest' }, limit: 8 }}
        viewAll="/collections/all?sort=newest"
      />

      <section className="bg-brand text-white">
        <div className="container-page grid items-center gap-8 py-14 md:grid-cols-2 lg:py-20">
          <div>
            <p className="text-xs font-medium tracking-[0.22em] text-white/70 uppercase">Visit us</p>
            <h2 className="heading-caps mt-3 text-3xl text-white md:text-4xl">See it in person</h2>
            <p className="mt-4 max-w-md text-white/80">
              Every piece online is also in our showroom in Ashok Nagar, Udaipur. Come and try it on, and we will help you choose.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild size="xl" className="bg-paper text-brand hover:bg-brand-tint">
                <a href={settings.google_maps_url} target="_blank" rel="noreferrer">
                  <MapPin className="size-4" /> Get directions
                </a>
              </Button>
              <Button asChild size="xl" variant="outline" className="border-white/40 bg-transparent text-white hover:bg-white/10 hover:text-white">
                <a href={telHref(settings.phone)}>
                  <Phone className="size-4" /> {settings.phone}
                </a>
              </Button>
            </div>
          </div>
          <ul className="grid grid-cols-2 gap-4">
            <li className="rounded-lg border border-white/20 p-5">
              <p className="font-serif text-4xl">{settings.google_rating.toFixed(1)} ★</p>
              <p className="mt-1 text-sm text-white/75">{settings.google_review_count} Google reviews</p>
            </li>
            <li>
              <a href={settings.instagram_url} target="_blank" rel="noreferrer" className="block rounded-lg border border-white/20 p-5 hover:border-white/50">
                <p className="flex items-center gap-2 font-serif text-4xl">
                  {settings.instagram_followers_text}
                  <InstagramIcon className="size-5" />
                </p>
                <p className="mt-1 text-sm text-white/75">Instagram followers</p>
              </a>
            </li>
          </ul>
        </div>
      </section>
    </>
  )
}
