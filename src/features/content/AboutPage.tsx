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
  usePageMeta('About us', 'Established in 2021, House of Gehna is a family-run silver and gold polish jewellery business in Ashok Nagar, Udaipur.')

  return (
    <>
      <section className="bg-ivory">
        <div className="container-page py-10 md:py-16">
          <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'About us' }]} />
          <p className="mt-8 text-xs font-medium tracking-[0.22em] text-brand uppercase">Established in {SITE.foundedYear}</p>
          <h1 className="heading-caps mt-3 max-w-4xl text-4xl leading-tight md:text-5xl">A family legacy, crafted with love</h1>
          <p className="mt-4 font-serif text-xl text-ink-muted italic">{SITE.tagline}</p>
        </div>
      </section>

      {/* Client-supplied copy (Nov 2026). */}
      <section className="container-page grid gap-12 py-12 md:grid-cols-[1.3fr_1fr] md:py-16">
        <div className="space-y-5 text-[15px] leading-relaxed text-ink/90">
          <p>
            Established in {SITE.foundedYear}, House of Gehna began with a vision and a passion for jewellery, founded by our father,
            whose love for the jewellery business laid the foundation of our journey.
          </p>
          <p>What started as a dream has grown into a family-run business built on trust, dedication and meaningful customer relationships.</p>
          <p>
            Inspired by tradition and embracing modern elegance, we bring you thoughtfully selected silver and gold polish jewellery for
            every occasion.
          </p>
          <p>
            For us, jewellery is not just about beautiful designs; it is about emotions, celebrations and memories that last forever.
          </p>
          <p>
            As a family, we take pride in carrying forward his vision and building relationships with every customer who becomes a part
            of our journey.
          </p>
          <p className="font-serif text-2xl text-brand italic">House of Gehna – A Family Legacy, Crafted with Love.</p>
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
