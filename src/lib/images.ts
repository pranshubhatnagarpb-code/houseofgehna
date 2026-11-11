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
