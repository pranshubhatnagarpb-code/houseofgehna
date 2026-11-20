import { describe, expect, it } from 'vitest'
import { buildHead, injectHead, productJsonLd, sitemapXml } from './meta'

const html = `<!doctype html><html><head>\n<meta charset="UTF-8" />\n<title>Default</title>\n<meta\n  name="description"\n  content="Default desc"\n/>\n</head><body><div id="root"></div></body></html>`

describe('link preview meta', () => {
  it('replaces title and description and escapes values', () => {
    const head = buildHead({ title: 'Jhumka "Bell" <b>', description: 'Silver & gold', url: 'https://x.in/products/a', image: 'https://x.in/a.webp' })
    const out = injectHead(html, head)
    expect(out).not.toContain('Default')
    expect(out.match(/<title>/g)).toHaveLength(1)
    expect(out).toContain('<title>Jhumka &quot;Bell&quot; &lt;b&gt;</title>')
    expect(out).toContain('content="Silver &amp; gold"')
    expect(out).toContain('og:image')
    expect(out.indexOf('og:title')).toBeLessThan(out.indexOf('</head>'))
  })

  it('makes JSON-LD safe inside a script tag and omits empty ratings', () => {
    const ld = productJsonLd({ name: 'A </script><x>', description: 'd', url: 'u', images: [], pricePaise: 129900, inStock: true, ratingAvg: 0, ratingCount: 0 })
    expect(ld.aggregateRating).toBeUndefined()
    expect((ld.offers as { price: string }).price).toBe('1299.00')
    const head = buildHead({ title: 't', description: 'd', url: 'u', jsonLd: ld })
    expect(head).not.toContain('</script><x>')
  })

  it('builds a sitemap', () => {
    const xml = sitemapXml([{ loc: 'https://x.in/?a=1&b=2', lastmod: '2026-11-20T10:00:00Z' }])
    expect(xml).toContain('<loc>https://x.in/?a=1&amp;b=2</loc><lastmod>2026-11-20</lastmod>')
  })
})
