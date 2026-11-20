import { env } from './env'

/**
 * Resolves a product_images.path / categories.banner_path to a URL.
 * Site-relative paths ('/demo/...') are served by Netlify; anything else is an
 * object in the public `product-images` bucket.
 */
export function imageUrl(path: string, bucket: 'product-images' | 'site' = 'product-images'): string {
  if (path.startsWith('/') || /^https?:\/\//.test(path)) return path
  return `${env.supabaseUrl}/storage/v1/object/public/${bucket}/${path.split('/').map(encodeURIComponent).join('/')}`
}

/**
 * srcset for photos uploaded through admin (stored as <base>-800.webp with -400 and -1200
 * siblings). Demo and other images return undefined.
 */
export function imageSrcSet(path: string): string | undefined {
  if (!/-800\.webp$/.test(path) || path.startsWith('/')) return undefined
  const base = path.replace(/-800\.webp$/, '')
  return [400, 800, 1200].map((w) => `${imageUrl(`${base}-${w}.webp`)} ${w}w`).join(', ')
}
