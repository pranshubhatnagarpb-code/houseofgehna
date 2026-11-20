import { getSupabase } from '@/lib/supabase'

export interface AdminVariant {
  id: string
  sku: string
  size: string | null
  length: string | null
  finish: string | null
  mrp_paise: number | null
  price_paise: number | null
  stock: number
  weight_g: number | null
  sort_order: number
  is_active: boolean
}

export interface AdminImage {
  id: string
  path: string
  alt: string
  width: number | null
  height: number | null
  sort_order: number
}

export interface AdminProduct {
  id: string
  slug: string
  name: string
  description: string
  care_text: string
  buyback_policy: string
  category_id: string
  metal: string
  purity: string | null
  occasions: string[]
  genders: string[]
  weight_g: number | null
  mrp_paise: number
  price_paise: number
  hsn_code: string
  gst_rate: number
  country_of_origin: string
  is_active: boolean
  is_featured: boolean
  is_demo: boolean
  category: { name: string } | null
  variants: AdminVariant[]
  images: AdminImage[]
}

const SELECT = `id, slug, name, description, care_text, buyback_policy, category_id, metal, purity, occasions, genders, weight_g,
  mrp_paise, price_paise, hsn_code, gst_rate, country_of_origin, is_active, is_featured, is_demo,
  category:categories(name),
  variants:product_variants(id, sku, size, length, finish, mrp_paise, price_paise, stock, weight_g, sort_order, is_active),
  images:product_images(id, path, alt, width, height, sort_order)`

function normalise(p: AdminProduct): AdminProduct {
  return {
    ...p,
    mrp_paise: Number(p.mrp_paise),
    price_paise: Number(p.price_paise),
    gst_rate: Number(p.gst_rate),
    weight_g: p.weight_g == null ? null : Number(p.weight_g),
    variants: [...p.variants]
      .map((v) => ({
        ...v,
        mrp_paise: v.mrp_paise == null ? null : Number(v.mrp_paise),
        price_paise: v.price_paise == null ? null : Number(v.price_paise),
        weight_g: v.weight_g == null ? null : Number(v.weight_g),
      }))
      .sort((a, b) => a.sort_order - b.sort_order),
    images: [...p.images].sort((a, b) => a.sort_order - b.sort_order),
  }
}

export async function fetchAdminProducts(): Promise<AdminProduct[]> {
  const { data, error } = await getSupabase().from('products').select(SELECT).order('name').limit(1000)
  if (error) throw error
  return ((data ?? []) as unknown as AdminProduct[]).map(normalise)
}

export async function fetchAdminProduct(id: string): Promise<AdminProduct | null> {
  const { data, error } = await getSupabase().from('products').select(SELECT).eq('id', id).maybeSingle()
  if (error) throw error
  return data ? normalise(data as unknown as AdminProduct) : null
}

export async function setVariantStock(variantId: string, stock: number) {
  const { error } = await getSupabase().from('product_variants').update({ stock }).eq('id', variantId)
  if (error) throw error
}
