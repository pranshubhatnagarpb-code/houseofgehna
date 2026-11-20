/**
 * Pure helpers for link previews / SEO: build <head> tags and inject them into index.html.
 * Shared by the Netlify edge functions; unit-tested with Vitest.
 */

export interface PageMeta {
  title: string
  description: string
  url: string // canonical, absolute
  image?: string // absolute
  type?: 'website' | 'product'
  jsonLd?: Record<string, unknown>
}

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s)

export function buildHead(m: PageMeta, siteName = 'House of Gehna'): string {
  const title = esc(clip(m.title, 70))
  const desc = esc(clip(m.description.replace(/\s+/g, ' ').trim(), 160))
  const tags = [
    `<title>${title}</title>`,
    `<meta name="description" content="${desc}" />`,
    `<link rel="canonical" href="${esc(m.url)}" />`,
    `<meta property="og:site_name" content="${esc(siteName)}" />`,
    `<meta property="og:type" content="${m.type === 'product' ? 'product' : 'website'}" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${desc}" />`,
    `<meta property="og:url" content="${esc(m.url)}" />`,
    `<meta property="og:locale" content="en_IN" />`,
    `<meta name="twitter:card" content="${m.image ? 'summary_large_image' : 'summary'}" />`,
    `<meta name="twitter:title" content="${title}" />`,
    `<meta name="twitter:description" content="${desc}" />`,
  ]
  if (m.image) tags.push(`<meta property="og:image" content="${esc(m.image)}" />`, `<meta name="twitter:image" content="${esc(m.image)}" />`)
  if (m.jsonLd) tags.push(`<script type="application/ld+json">${JSON.stringify(m.jsonLd).replace(/</g, '\\u003c')}</script>`)
  return tags.join('\n    ')
}

/** Replaces the default <title> and description in index.html with page-specific tags. */
export function injectHead(html: string, head: string): string {
  const stripped = html
    .replace(/<title>[\s\S]*?<\/title>/i, '')
    .replace(/<meta\s+name="description"[\s\S]*?\/?>/i, '')
  return stripped.replace(/<\/head>/i, `    ${head}\n  </head>`)
}

export function productJsonLd(p: {
  name: string
  description: string
  url: string
  images: string[]
  sku?: string
  pricePaise: number
  inStock: boolean
  ratingAvg: number
  ratingCount: number
  brand?: string
}): Record<string, unknown> {
  const ld: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: p.name,
    description: p.description,
    image: p.images,
    brand: { '@type': 'Brand', name: p.brand ?? 'House of Gehna' },
    offers: {
      '@type': 'Offer',
      url: p.url,
      priceCurrency: 'INR',
      price: (p.pricePaise / 100).toFixed(2),
      availability: p.inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
    },
  }
  if (p.sku) ld.sku = p.sku
  // Only real, approved on-site reviews (never the Google badge).
  if (p.ratingCount > 0) ld.aggregateRating = { '@type': 'AggregateRating', ratingValue: p.ratingAvg.toFixed(1), reviewCount: p.ratingCount }
  return ld
}

export function sitemapXml(urls: { loc: string; lastmod?: string }[]): string {
  const body = urls.map((u) => `  <url><loc>${esc(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod.slice(0, 10)}</lastmod>` : ''}</url>`).join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`
}
