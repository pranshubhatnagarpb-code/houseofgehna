import { MapPin, Star } from 'lucide-react'
import { Link } from 'react-router'
import { Breadcrumbs } from '@/components/Breadcrumbs'
import { InstagramIcon } from '@/components/icons/InstagramIcon'
import { Button } from '@/components/ui/button'
import { usePageMeta } from '@/lib/seo'
import { SITE } from '@/lib/site'
import { useStoreSettings } from '@/lib/store-settings'

export function AboutPage() {
  const { settings } = useStoreSettings()
  usePageMeta('About us', 'House of Gehna is a silver and gold polish jewellery showroom in Ashok Nagar, Udaipur.')

  return (
    <>
      <section className="bg-ivory">
        <div className="container-page py-10 md:py-16">
          <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'About us' }]} />
          <p className="mt-8 text-xs font-medium tracking-[0.22em] text-brand uppercase">{SITE.showroomLine}</p>
          <h1 className="heading-caps mt-3 max-w-3xl text-4xl leading-tight md:text-6xl">Jewellery from the heart of Udaipur</h1>
          <p className="mt-4 font-serif text-xl text-ink-muted italic">{SITE.tagline}</p>
        </div>
      </section>

      <section className="container-page grid gap-12 py-12 md:grid-cols-[1.3fr_1fr] md:py-16">
        <div className="space-y-5 text-[15px] leading-relaxed text-ink/90">
          <p>
            House of Gehna is a jewellery showroom on Bhopalpura Main Road in Ashok Nagar, Udaipur. We bring together sterling silver
            and gold polish jewellery, from light everyday pieces to heavy wedding sets, all chosen with the same care.
          </p>
          <p>
            Our customers come to us for honest purity, fair prices and pieces that feel special without feeling out of reach. Every
            piece you see on this website is one you could also hold in our showroom. Each one comes with its own clear buy-back and
            exchange terms, shown right on the product page.
          </p>
          <p>
            Now we deliver the same jewellery to your door, anywhere in Rajasthan, free of charge, with a proper GST invoice on every
            order. <mark className="rounded bg-amber-100 px-1 text-amber-900">[TO CONFIRM: year founded, family story, hallmarking]</mark>
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Button asChild size="xl">
              <Link to="/collections/all">Explore the collection</Link>
            </Button>
            <Button asChild size="xl" variant="outline" className="border-brand text-brand">
              <Link to="/contact">Visit the showroom</Link>
            </Button>
          </div>
        </div>

        <aside className="space-y-4">
          <a
            href={settings.google_maps_url}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-4 rounded-lg border border-line p-5 hover:border-brand"
          >
            <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand text-white">
              <Star className="size-5 fill-current" aria-hidden />
            </span>
            <span>
              <span className="block font-serif text-3xl text-ink">{settings.google_rating.toFixed(1)} ★</span>
              <span className="block text-sm text-ink-muted">from {settings.google_review_count} Google reviews</span>
            </span>
          </a>
          <a
            href={settings.instagram_url}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-4 rounded-lg border border-line p-5 hover:border-brand"
          >
            <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-tint text-brand">
              <InstagramIcon className="size-5" />
            </span>
            <span>
              <span className="block font-serif text-3xl text-ink">{settings.instagram_followers_text}</span>
              <span className="block text-sm text-ink-muted">followers on Instagram · {SITE.instagramHandle}</span>
            </span>
          </a>
          <a
            href={settings.google_maps_url}
            target="_blank"
            rel="noreferrer"
            className="flex items-start gap-4 rounded-lg border border-line p-5 hover:border-brand"
          >
            <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-tint text-brand">
              <MapPin className="size-5" aria-hidden />
            </span>
            <span className="text-sm text-ink-muted">
              <span className="block font-medium text-ink">Our showroom</span>
              {settings.address_line}, {settings.city}, {settings.state} {settings.pincode}
            </span>
          </a>
        </aside>
      </section>
    </>
  )
}
