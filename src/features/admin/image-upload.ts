import { getSupabase } from '@/lib/supabase'

/** Widths produced for every product photo. The 800w file is the canonical `path`. */
export const IMAGE_WIDTHS = [400, 800, 1200] as const

async function resizeToWebp(file: File, width: number): Promise<{ blob: Blob; width: number; height: number }> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, width / bitmap.width)
  const w = Math.round(bitmap.width * scale)
  const h = Math.round(bitmap.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Image processing is not supported in this browser.')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bitmap, 0, 0, w, h)
  bitmap.close()
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/webp', 0.82))
  if (!blob) throw new Error('Could not convert the photo.')
  return { blob, width: w, height: h }
}

/**
 * Resizes a photo in the browser to WebP at 400/800/1200 px wide and uploads all three to
 * product-images/products/<productId>/<uuid>-<w>.webp. Returns the 800w path + its size.
 */
export async function uploadProductPhoto(productId: string, file: File) {
  if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(file.type)) throw new Error(`${file.name}: please use a JPG, PNG or WebP photo.`)
  const id = crypto.randomUUID()
  const base = `products/${productId}/${id}`
  let main: { width: number; height: number } | null = null
  for (const w of IMAGE_WIDTHS) {
    const out = await resizeToWebp(file, w)
    const { error } = await getSupabase().storage.from('product-images').upload(`${base}-${w}.webp`, out.blob, {
      contentType: 'image/webp',
      cacheControl: '31536000',
      upsert: false,
    })
    if (error) throw error
    if (w === 800) main = { width: out.width, height: out.height }
  }
  return { path: `${base}-800.webp`, ...(main ?? { width: 800, height: 1000 }) }
}

/** Removes all sizes of an uploaded photo (demo '/demo/...' paths are left alone). */
export async function deleteProductPhoto(path: string) {
  if (path.startsWith('/')) return
  const base = path.replace(/-800\.webp$/, '')
  await getSupabase().storage.from('product-images').remove(IMAGE_WIDTHS.map((w) => `${base}-${w}.webp`))
}
