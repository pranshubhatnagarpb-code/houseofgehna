/**
 * Static site facts. Editable values (announcements, rating, Instagram stats,
 * policies) move to store_settings in Phase 2; these remain the fallbacks.
 */
export const SITE = {
  name: 'House of Gehna',
  tagline: 'Sparkle with Elegance and Style',
  showroomLine: 'Exclusive Showroom for Silver & Gold Polish Jewellery',
  signboardLine: 'Silver & Gold Polish Jewellery',
  gstin: '08AVLPJ7937R1ZH',
  address: {
    line1: '431 B, Bhopalpura Main Rd',
    line2: 'Near Lotus Showroom, Ashok Nagar',
    city: 'Udaipur',
    state: 'Rajasthan',
    pincode: '313001',
  },
  phoneDisplay: '+91 99509 16244',
  phoneHref: 'tel:+919950916244',
  mapsUrl: 'https://maps.google.com/?q=House+of+Gehna+Ashok+Nagar+Udaipur',
  instagramUrl: 'https://www.instagram.com/house_of_gehna_udaipur/',
  instagramHandle: '@house_of_gehna_udaipur',
  instagramFollowers: '81.4k',
  googleRating: 4.9,
  googleReviewCount: 83,
  announcements: [
    'Free delivery across Rajasthan',
    'Hallmarked 92.5 sterling silver',
    'Visit our showroom in Ashok Nagar, Udaipur',
  ],
} as const

export interface NavItem {
  label: string
  to: string
}

/** Category navigation. Mirrors the categories table; loaded from the database in Phase 2. */
export const CATEGORY_NAV: NavItem[] = [
  { label: 'Silver', to: '/collections/silver' },
  { label: 'Rings', to: '/collections/rings' },
  { label: 'Earrings', to: '/collections/earrings' },
  { label: 'Pendants', to: '/collections/pendants' },
  { label: 'Chains', to: '/collections/chains' },
  { label: 'Bracelets', to: '/collections/bracelets' },
  { label: 'Anklets', to: '/collections/anklets' },
  { label: 'Sets', to: '/collections/sets' },
]

export const FOOTER_HELP: NavItem[] = [
  { label: 'Contact us', to: '/contact' },
  { label: 'My orders', to: '/account/orders' },
  { label: 'Shipping policy', to: '/policies/shipping' },
  { label: 'Returns & exchanges', to: '/policies/returns' },
]

export const FOOTER_ABOUT: NavItem[] = [
  { label: 'About us', to: '/about' },
  { label: 'Privacy policy', to: '/policies/privacy' },
  { label: 'Terms of use', to: '/policies/terms' },
]
