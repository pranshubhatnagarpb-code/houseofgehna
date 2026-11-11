import { Clock, Mail, MapPin, Phone } from 'lucide-react'
import { Breadcrumbs } from '@/components/Breadcrumbs'
import { InstagramIcon } from '@/components/icons/InstagramIcon'
import { Button } from '@/components/ui/button'
import { usePageMeta } from '@/lib/seo'
import { SITE } from '@/lib/site'
import { telHref, useStoreSettings } from '@/lib/store-settings'

function Row({ icon: Icon, title, children }: { icon: React.ComponentType<{ className?: string }>; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-4 border-b border-line py-5 first:pt-0">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-tint text-brand">
        <Icon className="size-5" />
      </span>
      <div className="text-sm text-ink-muted">
        <p className="mb-0.5 font-medium text-ink">{title}</p>
        {children}
      </div>
    </li>
  )
}

export function ContactPage() {
  const { settings } = useStoreSettings()
  usePageMeta('Contact us', `Call ${settings.phone} or visit House of Gehna in Ashok Nagar, Udaipur.`)
  const grievance = [settings.grievance_officer_name, settings.grievance_officer_email, settings.grievance_officer_phone].filter(Boolean)

  return (
    <div className="container-page py-8 md:py-12">
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Contact us' }]} />
      <div className="mt-6 grid gap-12 md:grid-cols-2">
        <div>
          <h1 className="heading-caps text-3xl md:text-5xl">Contact us</h1>
          <p className="mt-3 max-w-md text-ink-muted">
            Questions about a piece, your size or an order? Call us, or visit the showroom to see the collection in person.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button asChild size="xl">
              <a href={telHref(settings.phone)}>
                <Phone className="size-4" /> Call {settings.phone}
              </a>
            </Button>
            <Button asChild size="xl" variant="outline" className="border-brand text-brand">
              <a href={settings.google_maps_url} target="_blank" rel="noreferrer">
                <MapPin className="size-4" /> Get directions
              </a>
            </Button>
          </div>
        </div>

        <ul>
          <Row icon={MapPin} title="Showroom">
            <a href={settings.google_maps_url} target="_blank" rel="noreferrer" className="hover:text-brand">
              {settings.store_name}, {settings.address_line}, {settings.city}, {settings.state} {settings.pincode}
            </a>
          </Row>
          <Row icon={Phone} title="Phone">
            <a href={telHref(settings.phone)} className="hover:text-brand">
              {settings.phone}
            </a>
          </Row>
          {settings.contact_email && (
            <Row icon={Mail} title="Email">
              <a href={`mailto:${settings.contact_email}`} className="hover:text-brand">
                {settings.contact_email}
              </a>
            </Row>
          )}
          <Row icon={Clock} title="Showroom hours">
            <mark className="rounded bg-amber-100 px-1 text-amber-900">[TO CONFIRM]</mark>
          </Row>
          <Row icon={InstagramIcon} title="Instagram">
            <a href={settings.instagram_url} target="_blank" rel="noreferrer" className="hover:text-brand">
              {SITE.instagramHandle}
            </a>
          </Row>
          <Row icon={Mail} title="Grievance Officer">
            {grievance.length ? grievance.join(' · ') : <mark className="rounded bg-amber-100 px-1 text-amber-900">[TO CONFIRM]</mark>}
            <span className="mt-1 block text-xs">Complaints are acknowledged within 48 hours and resolved within one month.</span>
          </Row>
        </ul>
      </div>
    </div>
  )
}
