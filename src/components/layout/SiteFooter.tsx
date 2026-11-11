import { MapPin, Phone, Star } from 'lucide-react'
import { InstagramIcon } from '@/components/icons/InstagramIcon'
import { Link } from 'react-router'
import { Logo } from '@/components/Logo'
import { CATEGORY_NAV, FOOTER_ABOUT, FOOTER_HELP, SITE, type NavItem } from '@/lib/site'
import { telHref, useStoreSettings } from '@/lib/store-settings'

function FooterColumn({ title, items }: { title: string; items: NavItem[] }) {
  return (
    <div>
      <h2 className="mb-4 font-sans text-xs font-semibold uppercase tracking-[0.18em] text-white">{title}</h2>
      <ul className="space-y-2.5">
        {items.map((item) => (
          <li key={item.to}>
            <Link to={item.to} className="text-sm text-white/75 transition-colors hover:text-white">
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function SiteFooter() {
  const year = new Date().getFullYear()
  const { settings: s } = useStoreSettings()
  const grievance = [s.grievance_officer_name, s.grievance_officer_email, s.grievance_officer_phone].filter(Boolean).join(', ')
  return (
    <footer className="bg-brand text-white">
      <div className="container-page grid gap-10 py-12 md:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr] lg:py-16">
        <div className="space-y-5">
          <Logo variant="white" className="w-56" />
          <p className="font-serif text-lg italic text-white/85">{SITE.tagline}</p>
          <address className="space-y-2 text-sm not-italic text-white/75">
            <a href={s.google_maps_url} target="_blank" rel="noreferrer" className="flex gap-2 hover:text-white">
              <MapPin className="mt-0.5 size-4 shrink-0" />
              <span>
                {s.address_line}
                <br />
                {s.city}, {s.state} {s.pincode}
              </span>
            </a>
            <a href={telHref(s.phone)} className="flex items-center gap-2 hover:text-white">
              <Phone className="size-4 shrink-0" />
              {s.phone}
            </a>
          </address>
          <div className="flex flex-wrap gap-3">
            <a
              href={s.google_maps_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/25 px-3 py-1.5 text-xs text-white/90 hover:border-white/60"
            >
              <Star className="size-3.5 fill-current" />
              {s.google_rating.toFixed(1)} on Google · {s.google_review_count} reviews
            </a>
            <a
              href={s.instagram_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/25 px-3 py-1.5 text-xs text-white/90 hover:border-white/60"
            >
              <InstagramIcon className="size-3.5" />
              {s.instagram_followers_text} followers
            </a>
          </div>
        </div>

        <FooterColumn title="Shop" items={CATEGORY_NAV} />
        <FooterColumn title="Help" items={FOOTER_HELP} />
        <FooterColumn title="House of Gehna" items={FOOTER_ABOUT} />
      </div>

      <div className="bg-brand-deep">
        <div className="container-page flex flex-col gap-2 py-5 text-xs text-white/65 md:flex-row md:items-center md:justify-between">
          <p>
            © {year} {s.legal_name === s.store_name ? s.store_name : `${s.legal_name} (${s.store_name})`}, {s.city}. All prices are
            inclusive of all taxes.
          </p>
          {/* Consumer Protection (E-Commerce) Rules 2020: GSTIN + grievance officer. */}
          <p>
            {s.gstin && <>GSTIN: {s.gstin} · </>}Grievance Officer: {grievance || '[TO CONFIRM]'}
          </p>
        </div>
      </div>
    </footer>
  )
}
