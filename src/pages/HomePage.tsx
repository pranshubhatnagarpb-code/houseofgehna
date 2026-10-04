import { BadgeCheck, MapPin, Star, Truck } from 'lucide-react'
import { Link } from 'react-router'
import { Button } from '@/components/ui/button'
import { SITE } from '@/lib/site'

// Phase 1 shell: enough of the home page to judge the design system.
// Phase 2 replaces the static tiles with live categories, featured products and reviews.

const CATEGORY_TILES = [
  { slug: 'rings', label: 'Rings' },
  { slug: 'earrings', label: 'Earrings' },
  { slug: 'pendants', label: 'Pendants' },
  { slug: 'chains', label: 'Chains' },
  { slug: 'bracelets', label: 'Bracelets' },
  { slug: 'anklets', label: 'Anklets' },
  { slug: 'sets', label: 'Sets' },
]

const TRUST = [
  { icon: Star, title: `${SITE.googleRating} on Google`, text: `Rated by ${SITE.googleReviewCount} customers` },
  { icon: BadgeCheck, title: '92.5 Sterling Silver', text: 'Purity you can trust' },
  { icon: Truck, title: 'Free delivery', text: 'Anywhere in Rajasthan' },
  { icon: MapPin, title: 'Udaipur showroom', text: 'Visit us in Ashok Nagar' },
]

export function HomePage() {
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
              <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-brand md:text-xs">{SITE.showroomLine}</p>
              <h1 className="mt-4 font-serif text-[2.6rem] leading-[1.08] font-medium tracking-[0.06em] text-ink uppercase md:text-6xl lg:text-7xl">
                Silver, made to be worn
              </h1>
              <p className="mt-4 font-serif text-xl italic text-ink-muted">{SITE.tagline}</p>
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
          {TRUST.map(({ icon: Icon, title, text }) => (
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
          <p className="mt-2 text-sm text-ink-muted">Sterling silver for every day and every celebration</p>
        </div>
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-7 lg:gap-5">
          {CATEGORY_TILES.map((c) => (
            <li key={c.slug}>
              <Link to={`/collections/${c.slug}`} className="group block text-center">
                <span className="block overflow-hidden rounded-full border border-line bg-ivory">
                  <img
                    src={`/demo/categories/${c.slug}.webp`}
                    alt=""
                    width={800}
                    height={1000}
                    loading="lazy"
                    decoding="async"
                    className="aspect-square w-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                </span>
                <span className="mt-3 block text-xs font-medium uppercase tracking-[0.14em] text-ink group-hover:text-brand">
                  {c.label}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
