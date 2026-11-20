import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowDown, ArrowLeft, ArrowUp, ImagePlus, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { z } from 'zod'
import { formatINR, rupeesToPaise } from '@shared/money'
import { Button } from '@/components/ui/button'
import { useCategories, useFilterOptions } from '@/features/catalog/api'
import { imageUrl } from '@/lib/images'
import { usePageMeta } from '@/lib/seo'
import { getSupabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { useAdmin } from './AdminLayout'
import { deleteProductPhoto, uploadProductPhoto } from './image-upload'
import { fetchAdminProduct, type AdminProduct } from './products-api'
import { errorText } from './session'
import { confirmAction } from './format'
import { Card, Field, inputClass, Notice, PageTitle, Spinner, textareaClass } from './ui'

// ── Form model (rupees as strings while editing) ─────────────────────────────────

interface VariantForm {
  id?: string
  sku: string
  size: string
  length: string
  finish: string
  stock: string
  price: string // '' = same as product
  mrp: string
}

interface ProductForm {
  name: string
  slug: string
  category_id: string
  metal: string
  purity: string
  occasions: string[]
  genders: string[]
  weight_g: string
  price: string
  mrp: string
  hsn_code: string
  gst_rate: string
  country_of_origin: string
  description: string
  care_text: string
  buyback_policy: string
  is_active: boolean
  is_featured: boolean
  variants: VariantForm[]
}

const toRupees = (p: number | null) => (p == null ? '' : String(p / 100))

function fromProduct(p: AdminProduct): ProductForm {
  return {
    name: p.name,
    slug: p.slug,
    category_id: p.category_id,
    metal: p.metal,
    purity: p.purity ?? '',
    occasions: p.occasions,
    genders: p.genders,
    weight_g: p.weight_g == null ? '' : String(p.weight_g),
    price: toRupees(p.price_paise),
    mrp: toRupees(p.mrp_paise),
    hsn_code: p.hsn_code,
    gst_rate: String(p.gst_rate),
    country_of_origin: p.country_of_origin,
    description: p.description,
    care_text: p.care_text,
    buyback_policy: p.buyback_policy,
    is_active: p.is_active,
    is_featured: p.is_featured,
    variants: p.variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      size: v.size ?? '',
      length: v.length ?? '',
      finish: v.finish ?? '',
      stock: String(v.stock),
      price: toRupees(v.price_paise),
      mrp: toRupees(v.mrp_paise),
    })),
  }
}

const EMPTY: ProductForm = {
  name: '',
  slug: '',
  category_id: '',
  metal: 'silver',
  purity: '925',
  occasions: [],
  genders: ['women'],
  weight_g: '',
  price: '',
  mrp: '',
  hsn_code: '7113',
  gst_rate: '3',
  country_of_origin: 'India',
  description: '',
  care_text: '',
  buyback_policy: '',
  is_active: false,
  is_featured: false,
  variants: [{ sku: '', size: '', length: '', finish: '', stock: '0', price: '', mrp: '' }],
}

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 120)

const rupees = z
  .string()
  .trim()
  .regex(/^\d+(\.\d{1,2})?$/, 'Enter an amount like 1299 or 1299.50')
  .refine((v) => Number(v) > 0, 'Must be more than 0')
const optionalRupees = z.union([z.literal(''), rupees])

const schema = z
  .object({
    name: z.string().trim().min(2, 'Enter a name').max(160),
    slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and dashes'),
    category_id: z.string().uuid('Choose a category'),
    price: rupees,
    mrp: rupees,
    weight_g: z.union([z.literal(''), z.string().regex(/^\d+(\.\d{1,3})?$/, 'Enter grams, like 4.5')]),
    hsn_code: z.string().regex(/^\d{4,8}$/, '4–8 digits'),
    gst_rate: z.string().regex(/^\d+(\.\d{1,2})?$/, 'Enter a rate like 3'),
    variants: z
      .array(
        z.object({
          sku: z.string().trim().toUpperCase().regex(/^[A-Z0-9][A-Z0-9-]{1,39}$/, 'SKU: capital letters, numbers, dashes'),
          stock: z.string().regex(/^\d{1,4}$/, 'Whole number'),
          price: optionalRupees,
          mrp: optionalRupees,
        }),
      )
      .min(1, 'Add at least one option'),
  })
  .refine((f) => Number(f.price) <= Number(f.mrp), { message: 'Selling price cannot be more than MRP', path: ['price'] })

type Errors = Record<string, string>

function validate(form: ProductForm, developer: boolean): Errors {
  const errors: Errors = {}
  const result = schema.safeParse(form)
  if (!result.success) {
    for (const issue of result.error.issues) {
      const key = issue.path.join('.')
      if (!errors[key]) errors[key] = issue.message
    }
  }
  form.variants.forEach((v, i) => {
    const price = Number(v.price || form.price)
    const mrp = Number(v.mrp || form.mrp)
    if (price > mrp) errors[`variants.${i}.price`] = 'Price is more than MRP'
  })
  const skus = form.variants.map((v) => v.sku.trim().toUpperCase())
  skus.forEach((s, i) => {
    if (s && skus.indexOf(s) !== i) errors[`variants.${i}.sku`] = 'Duplicate SKU'
  })
  if (!developer) {
    // Owners never edit these; ignore their validation so legacy values never block a save.
    for (const k of Object.keys(errors)) if (/^(name|slug|category_id|hsn_code|gst_rate|weight_g)$|\.sku$/.test(k)) delete errors[k]
  }
  return errors
}

// ── Page ──────────────────────────────────────────────────────────────────────

export function ProductEditPage() {
  const { id } = useParams()
  const isNew = id === 'new'
  const { isDeveloper } = useAdmin()
  const query = useQuery({ queryKey: ['admin-product', id], queryFn: () => fetchAdminProduct(id!), enabled: !isNew })
  usePageMeta(isNew ? 'Add product' : (query.data?.name ?? 'Product'))

  if (isNew && !isDeveloper) return <Notice kind="error">Only SynioAI can add products.</Notice>
  if (!isNew && query.isPending) return <Spinner />
  if (!isNew && !query.data) return <Notice kind="error">Product not found.</Notice>

  return <Editor key={query.data?.id ?? 'new'} product={query.data ?? null} developer={isDeveloper} />
}

function Editor({ product, developer }: { product: AdminProduct | null; developer: boolean }) {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { data: categories } = useCategories()
  const { data: options } = useFilterOptions()
  const [form, setForm] = useState<ProductForm>(product ? fromProduct(product) : EMPTY)
  const [errors, setErrors] = useState<Errors>({})
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ kind: 'error' | 'success'; text: string } | null>(null)
  const set = <K extends keyof ProductForm>(k: K, v: ProductForm[K]) => setForm((f) => ({ ...f, [k]: v }))
  const setVariant = (i: number, patch: Partial<VariantForm>) =>
    setForm((f) => ({ ...f, variants: f.variants.map((v, k) => (k === i ? { ...v, ...patch } : v)) }))
  const lockedForOwner = !developer
  const opts = (g: string) => (options ?? []).filter((o) => o.option_group === g)

  const save = async () => {
    const errs = validate(form, developer)
    setErrors(errs)
    if (Object.keys(errs).length) {
      setMessage({ kind: 'error', text: 'Please fix the highlighted fields.' })
      return
    }
    setBusy(true)
    setMessage(null)
    const sb = getSupabase()
    try {
      const priceFields = {
        price_paise: rupeesToPaise(Number(form.price)),
        mrp_paise: rupeesToPaise(Number(form.mrp)),
        is_featured: form.is_featured,
        description: form.description.trim(),
        care_text: form.care_text.trim(),
        buyback_policy: form.buyback_policy.trim(),
      }
      const all = {
        ...priceFields,
        name: form.name.trim(),
        slug: form.slug,
        category_id: form.category_id,
        metal: form.metal,
        purity: form.purity || null,
        occasions: form.occasions,
        genders: form.genders,
        weight_g: form.weight_g ? Number(form.weight_g) : null,
        hsn_code: form.hsn_code,
        gst_rate: Number(form.gst_rate),
        country_of_origin: form.country_of_origin.trim() || 'India',
        is_active: form.is_active,
      }

      let productId = product?.id
      if (!productId) {
        const { data, error } = await sb.from('products').insert(all).select('id').single()
        if (error) throw error
        productId = (data as { id: string }).id
      } else {
        const { error } = await sb.from('products').update(developer ? all : priceFields).eq('id', productId)
        if (error) throw error
      }

      // Variants
      const keep = new Set(form.variants.map((v) => v.id).filter(Boolean))
      if (developer && product) {
        const removed = product.variants.filter((v) => !keep.has(v.id)).map((v) => v.id)
        if (removed.length) {
          const { error } = await sb.from('product_variants').delete().in('id', removed)
          if (error) throw error
        }
      }
      for (const [i, v] of form.variants.entries()) {
        const priceOverride = {
          stock: Number(v.stock),
          price_paise: v.price ? rupeesToPaise(Number(v.price)) : null,
          mrp_paise: v.mrp ? rupeesToPaise(Number(v.mrp)) : null,
        }
        const full = {
          ...priceOverride,
          sku: v.sku.trim().toUpperCase(),
          size: v.size.trim() || null,
          length: v.length.trim() || null,
          finish: v.finish.trim() || null,
          sort_order: i,
        }
        if (v.id) {
          const { error } = await sb.from('product_variants').update(developer ? full : priceOverride).eq('id', v.id)
          if (error) throw error
        } else if (developer) {
          const { error } = await sb.from('product_variants').insert({ ...full, product_id: productId })
          if (error) throw error
        }
      }

      qc.invalidateQueries({ queryKey: ['admin-products'] })
      qc.invalidateQueries({ queryKey: ['admin-product'] })
      qc.invalidateQueries({ queryKey: ['listing'] })
      qc.invalidateQueries({ queryKey: ['product'] })
      if (!product) navigate(`/admin/products/${productId}`, { replace: true, state: { created: true } })
      else setMessage({ kind: 'success', text: 'Saved. The website shows the change within a few minutes.' })
    } catch (e) {
      setMessage({ kind: 'error', text: errorText(e) })
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!product) return
    const { count } = await getSupabase().from('order_items').select('id', { count: 'exact', head: true }).eq('product_id', product.id)
    if (count) {
      setMessage({ kind: 'error', text: 'This product has orders, so it cannot be deleted. Untick “Show on website” to hide it instead.' })
      return
    }
    if (!confirmAction(`Delete “${product.name}” permanently? This cannot be undone.`)) return
    setBusy(true)
    try {
      await Promise.all(product.images.map((img) => deleteProductPhoto(img.path)))
      const { error } = await getSupabase().from('products').delete().eq('id', product.id)
      if (error) throw error
      qc.invalidateQueries({ queryKey: ['admin-products'] })
      navigate('/admin/products', { replace: true })
    } catch (e) {
      setMessage({ kind: 'error', text: errorText(e) })
      setBusy(false)
    }
  }

  const err = (k: string) => errors[k]

  return (
    <>
      <Link to="/admin/products" className="mb-3 inline-flex items-center gap-1 text-sm text-brand">
        <ArrowLeft className="size-4" /> All products
      </Link>
      <PageTitle
        title={product ? product.name : 'Add product'}
        subtitle={product ? (product.is_active ? 'Showing on the website' : 'Not showing on the website') : 'Save first, then add photos.'}
        actions={
          product && (
            <a href={`/products/${product.slug}`} target="_blank" rel="noreferrer" className="text-sm text-brand underline underline-offset-4">
              View on website
            </a>
          )
        }
      />
      {lockedForOwner && (
        <div className="mb-4">
          <Notice>You can change prices, stock and the text below. To change the name, photos or sizes, or to add a new product, please contact SynioAI.</Notice>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-4">
          <Card className="space-y-4">
            <Field label="Product name" error={err('name')}>
              <input
                value={form.name}
                disabled={lockedForOwner}
                onChange={(e) => {
                  const name = e.target.value
                  setForm((f) => ({ ...f, name, slug: product ? f.slug : slugify(name) }))
                }}
                className={inputClass}
              />
            </Field>
            {developer && (
              <Field label="Web address" hint={`/products/${form.slug || '…'}`} error={err('slug')}>
                <input value={form.slug} onChange={(e) => set('slug', slugify(e.target.value))} className={inputClass} />
              </Field>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Selling price (₹)" error={err('price')} hint="Including GST">
                <input inputMode="decimal" value={form.price} onChange={(e) => set('price', e.target.value)} className={inputClass} />
              </Field>
              <Field label="MRP (₹)" error={err('mrp')} hint={form.price && form.mrp && Number(form.mrp) > Number(form.price) ? `${Math.round(((Number(form.mrp) - Number(form.price)) / Number(form.mrp)) * 100)}% off` : 'Shown struck through'}>
                <input inputMode="decimal" value={form.mrp} onChange={(e) => set('mrp', e.target.value)} className={inputClass} />
              </Field>
            </div>
            <Field label="Description">
              <textarea value={form.description} onChange={(e) => set('description', e.target.value)} className={cn(textareaClass, 'min-h-32')} />
            </Field>
            <Field label="Buy-back terms" hint="Shown under “Buy-back” on the product page and saved with every order.">
              <textarea value={form.buyback_policy} onChange={(e) => set('buyback_policy', e.target.value)} className={textareaClass} />
            </Field>
            <Field label="Care instructions">
              <textarea value={form.care_text} onChange={(e) => set('care_text', e.target.value)} className={textareaClass} />
            </Field>
          </Card>

          <Card>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-sans text-base font-semibold">Sizes / options & stock</h2>
              {developer && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => set('variants', [...form.variants, { sku: '', size: '', length: '', finish: '', stock: '0', price: '', mrp: '' }])}
                >
                  <Plus className="size-4" /> Add option
                </Button>
              )}
            </div>
            {err('variants') && <p className="mb-2 text-xs text-destructive">{err('variants')}</p>}
            <div className="space-y-3">
              {form.variants.map((v, i) => (
                <div key={v.id ?? `new-${i}`} className="rounded-md border border-line p-3">
                  <div className="grid gap-3 sm:grid-cols-4">
                    <Field label="SKU" error={err(`variants.${i}.sku`)}>
                      <input value={v.sku} disabled={lockedForOwner || !!v.id} onChange={(e) => setVariant(i, { sku: e.target.value.toUpperCase() })} className={inputClass} />
                    </Field>
                    <Field label="Size">
                      <input value={v.size} disabled={lockedForOwner} onChange={(e) => setVariant(i, { size: e.target.value })} className={inputClass} />
                    </Field>
                    <Field label="Length">
                      <input value={v.length} disabled={lockedForOwner} onChange={(e) => setVariant(i, { length: e.target.value })} placeholder="e.g. 18 in" className={inputClass} />
                    </Field>
                    <Field label="Finish">
                      <input value={v.finish} disabled={lockedForOwner} list="finishes" onChange={(e) => setVariant(i, { finish: e.target.value })} className={inputClass} />
                    </Field>
                    <Field label="Stock" error={err(`variants.${i}.stock`)}>
                      <input inputMode="numeric" value={v.stock} onChange={(e) => setVariant(i, { stock: e.target.value })} className={inputClass} />
                    </Field>
                    <Field label="Own price (₹)" hint={`Blank = ${form.price ? formatINR(rupeesToPaise(Number(form.price))) : 'product price'}`} error={err(`variants.${i}.price`)}>
                      <input inputMode="decimal" value={v.price} onChange={(e) => setVariant(i, { price: e.target.value })} className={inputClass} />
                    </Field>
                    <Field label="Own MRP (₹)" error={err(`variants.${i}.mrp`)}>
                      <input inputMode="decimal" value={v.mrp} onChange={(e) => setVariant(i, { mrp: e.target.value })} className={inputClass} />
                    </Field>
                    {developer && form.variants.length > 1 && (
                      <div className="flex items-end">
                        <Button variant="ghost" className="text-destructive" onClick={() => set('variants', form.variants.filter((_, k) => k !== i))}>
                          <Trash2 className="size-4" /> Remove
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
            <datalist id="finishes">
              {opts('finish').map((o) => (
                <option key={o.value} value={o.label} />
              ))}
            </datalist>
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="space-y-3">
            {developer && (
              <label className="flex min-h-11 items-center gap-3 text-sm">
                <input type="checkbox" checked={form.is_active} onChange={(e) => set('is_active', e.target.checked)} className="size-5 accent-brand" />
                Show on website
              </label>
            )}
            <label className="flex min-h-11 items-center gap-3 text-sm">
              <input type="checkbox" checked={form.is_featured} onChange={(e) => set('is_featured', e.target.checked)} className="size-5 accent-brand" />
              Show in Bestsellers on the home page
            </label>
            {message && <Notice kind={message.kind}>{message.text}</Notice>}
            <Button size="xl" className="w-full" disabled={busy} onClick={save}>
              {busy ? 'Saving…' : product ? 'Save changes' : 'Create product'}
            </Button>
          </Card>

          <Card className="space-y-4">
            <h2 className="font-sans text-base font-semibold">Details</h2>
            <Field label="Category" error={err('category_id')}>
              <select value={form.category_id} disabled={lockedForOwner} onChange={(e) => set('category_id', e.target.value)} className={inputClass}>
                <option value="">Choose…</option>
                {(categories ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Metal">
                <select value={form.metal} disabled={lockedForOwner} onChange={(e) => set('metal', e.target.value)} className={inputClass}>
                  {opts('metal').map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Purity">
                <select value={form.purity} disabled={lockedForOwner} onChange={(e) => set('purity', e.target.value)} className={inputClass}>
                  <option value="">—</option>
                  {opts('purity').map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <Field label="Approx. weight (g)" error={err('weight_g')}>
              <input inputMode="decimal" value={form.weight_g} disabled={lockedForOwner} onChange={(e) => set('weight_g', e.target.value)} className={inputClass} />
            </Field>
            {(['occasion', 'gender'] as const).map((g) => {
              const key = g === 'occasion' ? 'occasions' : 'genders'
              return (
                <fieldset key={g} disabled={lockedForOwner}>
                  <legend className="mb-1.5 text-sm font-medium">{g === 'occasion' ? 'Occasions' : 'For'}</legend>
                  <div className="flex flex-wrap gap-2">
                    {opts(g).map((o) => {
                      const on = form[key].includes(o.value)
                      return (
                        <button
                          key={o.value}
                          type="button"
                          aria-pressed={on}
                          disabled={lockedForOwner}
                          onClick={() => set(key, on ? form[key].filter((x) => x !== o.value) : [...form[key], o.value])}
                          className={cn('h-9 rounded-full border px-3 text-sm disabled:opacity-60', on ? 'border-brand bg-brand text-white' : 'border-line')}
                        >
                          {o.label}
                        </button>
                      )
                    })}
                  </div>
                </fieldset>
              )
            })}
            <details className="rounded-md border border-line p-3">
              <summary className="cursor-pointer text-sm font-medium">Tax details</summary>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <Field label="HSN code" error={err('hsn_code')}>
                  <input value={form.hsn_code} disabled={lockedForOwner} onChange={(e) => set('hsn_code', e.target.value)} className={inputClass} />
                </Field>
                <Field label="GST %" error={err('gst_rate')}>
                  <input value={form.gst_rate} disabled={lockedForOwner} onChange={(e) => set('gst_rate', e.target.value)} className={inputClass} />
                </Field>
                <Field label="Country of origin" className="col-span-2">
                  <input value={form.country_of_origin} disabled={lockedForOwner} onChange={(e) => set('country_of_origin', e.target.value)} className={inputClass} />
                </Field>
              </div>
            </details>
          </Card>

          {product && <Photos product={product} developer={developer} />}

          {developer && product && (
            <Button variant="outline" className="w-full border-destructive/40 text-destructive" disabled={busy} onClick={remove}>
              <Trash2 className="size-4" /> Delete product
            </Button>
          )}
        </div>
      </div>
    </>
  )
}

function Photos({ product, developer }: { product: AdminProduct; developer: boolean }) {
  const qc = useQueryClient()
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const images = product.images
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['admin-product', product.id] })
    qc.invalidateQueries({ queryKey: ['admin-products'] })
  }
  const sb = getSupabase()

  const upload = async (files: FileList | null) => {
    if (!files?.length) return
    setError(null)
    let order = images.reduce((n, i) => Math.max(n, i.sort_order), -1) + 1
    for (const [k, file] of [...files].entries()) {
      setBusy(`Uploading ${k + 1} of ${files.length}…`)
      try {
        const up = await uploadProductPhoto(product.id, file)
        const { error: e } = await sb.from('product_images').insert({ product_id: product.id, path: up.path, width: up.width, height: up.height, alt: product.name, sort_order: order++ })
        if (e) throw e
      } catch (e) {
        setError(errorText(e))
        break
      }
    }
    setBusy(null)
    refresh()
  }

  const move = async (i: number, dir: -1 | 1) => {
    const a = images[i]
    const b = images[i + dir]
    if (!a || !b) return
    setBusy('Saving…')
    await sb.from('product_images').update({ sort_order: b.sort_order }).eq('id', a.id)
    await sb.from('product_images').update({ sort_order: a.sort_order }).eq('id', b.id)
    setBusy(null)
    refresh()
  }

  const remove = async (id: string, path: string) => {
    if (!confirmAction('Delete this photo?')) return
    setBusy('Deleting…')
    const { error: e } = await sb.from('product_images').delete().eq('id', id)
    if (e) setError(errorText(e))
    else await deleteProductPhoto(path)
    setBusy(null)
    refresh()
  }

  return (
    <Card>
      <h2 className="mb-3 font-sans text-base font-semibold">Photos</h2>
      {images.length === 0 && <p className="mb-3 text-sm text-ink-muted">No photos yet.</p>}
      <ul className="grid grid-cols-3 gap-2">
        {images.map((img, i) => (
          <li key={img.id} className="relative">
            <img src={imageUrl(img.path)} alt={img.alt} className="aspect-[4/5] w-full rounded object-cover" />
            {i === 0 && <span className="absolute top-1 left-1 rounded bg-brand px-1.5 text-[10px] text-white">Main</span>}
            {developer && (
              <div className="mt-1 flex justify-between">
                <button type="button" aria-label="Move earlier" disabled={i === 0 || !!busy} onClick={() => move(i, -1)} className="p-1 disabled:opacity-30">
                  <ArrowUp className="size-4" />
                </button>
                <button type="button" aria-label="Move later" disabled={i === images.length - 1 || !!busy} onClick={() => move(i, 1)} className="p-1 disabled:opacity-30">
                  <ArrowDown className="size-4" />
                </button>
                <button type="button" aria-label="Delete photo" disabled={!!busy} onClick={() => remove(img.id, img.path)} className="p-1 text-destructive">
                  <Trash2 className="size-4" />
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {developer && (
        <label className={cn('mt-3 flex h-12 cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-brand text-sm text-brand', busy && 'pointer-events-none opacity-60')}>
          <ImagePlus className="size-5" />
          {busy ?? 'Add photos'}
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={(e) => upload(e.target.files)} />
        </label>
      )}
      {!developer && busy && <p className="text-sm text-ink-muted">{busy}</p>}
      {error && <div className="mt-2"><Notice kind="error">{error}</Notice></div>}
      {developer && <p className="mt-2 text-xs text-ink-muted">Photos are resized automatically (400/800/1200 px WebP). Portrait 4:5 looks best.</p>}
    </Card>
  )
}
