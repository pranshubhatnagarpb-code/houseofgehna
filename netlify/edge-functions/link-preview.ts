// Link previews + SEO meta for /, /products/*, /collections/* (Netlify Edge Function, Deno).
// Fetches public data with the publishable key and injects title, description, canonical,
// Open Graph/Twitter tags and Product JSON-LD into index.html. Cached at Netlify's CDN for
// 10 minutes. Fails open: any error returns the untouched page.
import { buildHead, injectHead, productJsonLd, type PageMeta } from './lib/meta.ts'

declare const Netlify: { env: { get(name: string): string | undefined } }
interface Context {
  next(): Promise<Response>
}

const DEFAULT_DESC =
  'Silver and gold polish jewellery from House of Gehna, Udaipur. Rings, earrings, payals, chains and wedding sets, delivered free across Rajasthan.'

async function rest<T>(path: string): Promise<T> {
  const url = Netlify.env.get('VITE_SUPABASE_URL')
  const key = Netlify.env.get('VITE_SUPABASE_ANON_KEY')
  if (!url || !key) throw new Error('Supabase env missing')
  const res = await fetch(`${url}/rest/v1/${path}`, { headers: { apikey: key, Accept: 'application/json' }, signal: AbortSignal.timeout(2500) })
  if (!res.ok) throw new Error(`REST ${res.status}`)
  return (await res.json()) as T
}

function imageUrl(origin: string, path: string | undefined): string | undefined {
  if (!path) return undefined
  if (/^https?:\/\//.test(path)) return path
  if (path.startsWith('/')) return `${origin}${path}`
  return `${Netlify.env.get('VITE_SUPABASE_URL')}/storage/v1/object/public/product-images/${path}`
}

async function metaFor(url: URL): Promise<PageMeta | null> {
  const origin = (Netlify.env.get('SITE_URL') || url.origin).replace(/\/$/, '')
  const canonical = `${origin}${url.pathname}`
  const [, section, slug] = url.pathname.split('/')

  if (!section) {
    return { title: 'House of Gehna — Silver & Gold Polish Jewellery, Udaipur', description: DEFAULT_DESC, url: `${origin}/`, image: `${origin}/demo/banners/home-desktop.webp` }
  }

  if (section === 'products' && slug) {
    type Row = {
      name: string
      description: string
      price_paise: number
      rating_avg: number
      rating_count: number
      images: { path: string; sort_order: number }[]
      variants: { sku: string; stock: number; price_paise: number | null }[]
    }
    const rows = await rest<Row[]>(
      `products?slug=eq.${encodeURIComponent(slug)}&is_active=eq.true&select=name,description,price_paise,rating_avg,rating_count,images:product_images(path,sort_order),variants:product_variants(sku,stock,price_paise)&limit=1`,
    )
    const p = rows[0]
    if (!p) return null
    const images = [...p.images].sort((a, b) => a.sort_order - b.sort_order).map((i) => imageUrl(origin, i.path)!).filter(Boolean)
    const prices = p.variants.map((v) => Number(v.price_paise ?? p.price_paise))
    const price = prices.length ? Math.min(...prices) : Number(p.price_paise)
    const inStock = p.variants.some((v) => v.stock > 0)
    const rupees = `₹${(price / 100).toLocaleString('en-IN')}`
    return {
      title: `${p.name} · ${rupees} | House of Gehna`,
      description: p.description || DEFAULT_DESC,
      url: canonical,
      image: images[0],
      type: 'product',
      jsonLd: productJsonLd({
        name: p.name,
        description: p.description,
        url: canonical,
        images,
        sku: p.variants[0]?.sku,
        pricePaise: price,
        inStock,
        ratingAvg: Number(p.rating_avg),
        ratingCount: Number(p.rating_count),
      }),
    }
  }

  if (section === 'collections' && slug) {
    if (slug === 'all') return { title: 'All Jewellery | House of Gehna', description: DEFAULT_DESC, url: canonical }
    const cats = await rest<{ name: string; description: string; banner_path: string | null }[]>(
      `categories?slug=eq.${encodeURIComponent(slug)}&is_active=eq.true&select=name,description,banner_path&limit=1`,
    )
    const c = cats[0]
    if (c) {
      const img = c.banner_path ? `${Netlify.env.get('VITE_SUPABASE_URL')}/storage/v1/object/public/site/${c.banner_path}` : undefined
      return { title: `${c.name} | House of Gehna`, description: c.description || DEFAULT_DESC, url: canonical, image: img }
    }
    const metals = await rest<{ label: string }[]>(`filter_options?option_group=eq.metal&value=eq.${encodeURIComponent(slug)}&select=label&limit=1`)
    if (metals[0]) return { title: `${metals[0].label} Jewellery | House of Gehna`, description: DEFAULT_DESC, url: canonical }
  }
  return null
}

export default async (request: Request, context: Context) => {
  const response = await context.next()
  try {
    if (!response.headers.get('content-type')?.includes('text/html')) return response
    const meta = await metaFor(new URL(request.url))
    if (!meta) return response
    const html = injectHead(await response.text(), buildHead(meta))
    const headers = new Headers(response.headers)
    headers.delete('content-length')
    headers.set('Cache-Control', 'public, max-age=0, must-revalidate')
    headers.set('Netlify-CDN-Cache-Control', 'public, durable, s-maxage=600, stale-while-revalidate=86400')
    return new Response(html, { status: response.status, headers })
  } catch (e) {
    console.error('link-preview failed open', e)
    return response
  }
}

export const config = {
  path: ['/', '/products/*', '/collections/*'],
  cache: 'manual',
}
