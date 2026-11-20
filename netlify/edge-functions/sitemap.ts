// /sitemap.xml — home, collections, products and content pages. Cached 1 hour at the CDN.
import { sitemapXml } from './lib/meta.ts'

declare const Netlify: { env: { get(name: string): string | undefined } }

export default async (request: Request) => {
  const origin = (Netlify.env.get('SITE_URL') || new URL(request.url).origin).replace(/\/$/, '')
  const url = Netlify.env.get('VITE_SUPABASE_URL')
  const key = Netlify.env.get('VITE_SUPABASE_ANON_KEY') ?? ''
  const get = async <T,>(path: string): Promise<T> => {
    const r = await fetch(`${url}/rest/v1/${path}`, { headers: { apikey: key }, signal: AbortSignal.timeout(4000) })
    if (!r.ok) throw new Error(`REST ${r.status}`)
    return (await r.json()) as T
  }
  try {
    const [cats, metals, products] = await Promise.all([
      get<{ slug: string; updated_at: string }[]>('categories?is_active=eq.true&select=slug,updated_at'),
      get<{ value: string }[]>('filter_options?option_group=eq.metal&is_active=eq.true&select=value'),
      get<{ slug: string; published_at: string }[]>('product_listing?select=slug,published_at&limit=5000'),
    ])
    const pages = ['/', '/collections/all', '/about', '/contact', '/policies/shipping', '/policies/returns', '/policies/privacy', '/policies/terms']
    const xml = sitemapXml([
      ...pages.map((p) => ({ loc: `${origin}${p}` })),
      ...metals.map((m) => ({ loc: `${origin}/collections/${m.value}` })),
      ...cats.map((c) => ({ loc: `${origin}/collections/${c.slug}`, lastmod: c.updated_at })),
      ...products.map((p) => ({ loc: `${origin}/products/${p.slug}`, lastmod: p.published_at })),
    ])
    return new Response(xml, {
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        'Cache-Control': 'public, max-age=0, must-revalidate',
        'Netlify-CDN-Cache-Control': 'public, durable, s-maxage=3600, stale-while-revalidate=86400',
      },
    })
  } catch (e) {
    console.error('sitemap failed', e)
    return new Response('Sitemap temporarily unavailable', { status: 503 })
  }
}

export const config = { path: '/sitemap.xml', cache: 'manual' }
