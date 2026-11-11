import { Phone, RotateCcw, ShieldCheck, Truck } from 'lucide-react'
import { useMemo } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { Breadcrumbs } from '@/components/Breadcrumbs'
import { Markdown } from '@/components/Markdown'
import { Price } from '@/components/Price'
import { ProductGrid, ProductGridSkeleton } from '@/components/ProductGrid'
import { RatingChip } from '@/components/RatingChip'
import { ProductActions } from '@/features/cart/ProductActions'
import { usePageMeta } from '@/lib/seo'
import { telHref, useStoreSettings } from '@/lib/store-settings'
import { cn } from '@/lib/utils'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { optionLabel, useFilterOptions, useProduct, useProductRail, type ProductDetail, type ProductVariant } from './api'
import { ProductGallery } from './ProductGallery'
import { ProductReviews } from './ProductReviews'
import { DIMENSION_LABEL, defaultVariant, dimensionValues, effectivePrice, isValueInStock, selectValue } from './variants'

function Accordion({ title, children, defaultOpen = false }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  return (
    <details open={defaultOpen} className="group border-b border-line">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between text-sm font-semibold tracking-[0.12em] text-ink uppercase [&::-webkit-details-marker]:hidden">
        {title}
        <span aria-hidden className="text-xl leading-none font-normal text-ink-muted group-open:rotate-45 motion-safe:transition-transform">
          +
        </span>
      </summary>
      <div className="pb-5 text-sm leading-relaxed text-ink/85">{children}</div>
    </details>
  )
}

function VariantPicker({ product, variant, onSelect }: { product: ProductDetail; variant: ProductVariant; onSelect: (v: ProductVariant) => void }) {
  const dims = dimensionValues(product.variants)
  if (dims.length === 0) return null
  return (
    <div className="space-y-5">
      {dims.map(({ dim, values }) => (
        <fieldset key={dim}>
          <legend className="mb-2 text-xs font-semibold tracking-[0.14em] text-ink uppercase">
            {DIMENSION_LABEL[dim]}: <span className="font-normal tracking-normal text-ink-muted normal-case">{variant[dim]}</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {values.map((value) => {
              const selected = variant[dim] === value
              const inStock = isValueInStock(product.variants, variant, dim, value)
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={selected}
                  disabled={!inStock}
                  onClick={() => onSelect(selectValue(product.variants, variant, dim, value))}
                  className={cn(
                    'min-h-11 min-w-11 rounded-md border px-3 text-sm transition-colors',
                    selected ? 'border-brand bg-brand text-white' : 'border-line bg-paper text-ink hover:border-brand',
                    !inStock && 'cursor-not-allowed border-dashed text-ink-muted line-through opacity-60 hover:border-line',
                  )}
                >
                  {value}
                  {!inStock && <span className="sr-only"> (sold out)</span>}
                </button>
              )
            })}
          </div>
        </fieldset>
      ))}
    </div>
  )
}

function Related({ productId, categorySlug }: { productId: string; categorySlug: string }) {
  const { data, isPending } = useProductRail('related', { collection: categorySlug, exclude: productId, limit: 4 })
  if (!isPending && !data?.length) return null
  return (
    <section aria-labelledby="related-title" className="border-t border-line pt-12">
      <h2 id="related-title" className="heading-caps mb-8 text-center text-2xl md:text-3xl">
        You may also like
      </h2>
      {isPending ? <ProductGridSkeleton count={4} /> : <ProductGrid products={data ?? []} priorityCount={0} />}
    </section>
  )
}

export function ProductPage() {
  const { slug = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const { data: product, isPending, isError, refetch } = useProduct(slug)
  const { data: options } = useFilterOptions()
  const { settings } = useStoreSettings()

  const variant = useMemo(() => {
    if (!product) return undefined
    const sku = params.get('variant')
    return product.variants.find((v) => v.sku === sku) ?? defaultVariant(product.variants)
  }, [product, params])

  usePageMeta(product?.name, product?.description)

  if (isPending) {
    return (
      <div className="container-page grid gap-8 py-8 md:grid-cols-2 lg:gap-14" aria-busy>
        <div className="aspect-[4/5] animate-pulse rounded-md bg-ivory" />
        <div className="space-y-4">
          <div className="h-8 w-3/4 animate-pulse rounded bg-ivory" />
          <div className="h-6 w-1/3 animate-pulse rounded bg-ivory" />
        </div>
      </div>
    )
  }
  if (isError) {
    return (
      <div className="container-page py-24 text-center">
        <p className="text-ink">We could not load this piece just now.</p>
        <button type="button" onClick={() => refetch()} className="mt-4 text-brand underline underline-offset-4">
          Try again
        </button>
      </div>
    )
  }
  if (!product || !variant) return <NotFoundPage />

  const { price, mrp } = effectivePrice(variant, product)
  const purity = optionLabel(options, 'purity', product.purity)
  const metal = optionLabel(options, 'metal', product.metal)
  const weight = variant.weight_g ?? product.weight_g
  const images = [
    ...product.images.filter((i) => i.variant_id === variant.id),
    ...product.images.filter((i) => i.variant_id === null),
  ]

  const selectVariant = (v: ProductVariant) => {
    const next = new URLSearchParams(params)
    next.set('variant', v.sku)
    setParams(next, { replace: true, preventScrollReset: true })
  }

  return (
    <div className="container-page py-6 md:py-8">
      <Breadcrumbs
        items={[
          { label: 'Home', to: '/' },
          { label: product.category.name, to: `/collections/${product.category.slug}` },
          { label: product.name },
        ]}
      />

      <div className="mt-5 grid grid-cols-1 gap-8 md:grid-cols-2 lg:gap-14">
        <ProductGallery key={variant.id} images={images} name={product.name} />

        <div className="min-w-0 md:sticky md:top-36 md:self-start">
          <h1 className="font-serif text-3xl leading-tight md:text-4xl">{product.name}</h1>
          {purity && <p className="mt-1 text-sm text-ink-muted">{purity}</p>}

          {product.rating_count > 0 && (
            <a href="#reviews" className="mt-3 inline-flex items-center gap-2 text-sm text-ink-muted hover:text-brand">
              <RatingChip avg={product.rating_avg} count={product.rating_count} />
              <span className="underline underline-offset-4">Read reviews</span>
            </a>
          )}

          <div className="mt-5">
            <Price pricePaise={price} mrpPaise={mrp} size="lg" />
            <p className="mt-1 text-xs text-ink-muted">Inclusive of all taxes · Free delivery in Rajasthan</p>
          </div>

          <div className="mt-6">
            <VariantPicker product={product} variant={variant} onSelect={selectVariant} />
          </div>

          <p className={cn('mt-5 text-sm', variant.stock === 0 ? 'text-logo-red' : variant.stock <= 3 ? 'text-logo-red' : 'text-brand')} aria-live="polite">
            {variant.stock === 0 ? 'Sold out' : variant.stock <= 3 ? `Only ${variant.stock} left` : 'In stock'}
          </p>

          <ProductActions product={product} variant={variant} />

          <ul className="mt-6 grid grid-cols-3 gap-2 border-y border-line py-4 text-center text-[11px] leading-tight text-ink-muted">
            <li className="flex flex-col items-center gap-1.5">
              <ShieldCheck className="size-5 text-brand" aria-hidden />
              {purity ?? metal ?? 'Silver'}
            </li>
            <li className="flex flex-col items-center gap-1.5">
              <Truck className="size-5 text-brand" aria-hidden />
              Free delivery across Rajasthan
            </li>
            <li className="flex flex-col items-center gap-1.5">
              <RotateCcw className="size-5 text-brand" aria-hidden />
              Buy-back &amp; exchange terms below
            </li>
          </ul>

          <div className="mt-2">
            <Accordion title="Description" defaultOpen>
              <p className="whitespace-pre-line">{product.description}</p>
            </Accordion>
            <Accordion title="Product details">
              <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
                {metal && (
                  <>
                    <dt className="text-ink-muted">Metal</dt>
                    <dd>{metal}</dd>
                  </>
                )}
                {purity && (
                  <>
                    <dt className="text-ink-muted">Purity</dt>
                    <dd>{purity}</dd>
                  </>
                )}
                {variant.finish && (
                  <>
                    <dt className="text-ink-muted">Finish</dt>
                    <dd>{variant.finish}</dd>
                  </>
                )}
                {weight != null && (
                  <>
                    <dt className="text-ink-muted">Approx. weight</dt>
                    <dd>{weight} g</dd>
                  </>
                )}
                <dt className="text-ink-muted">Country of origin</dt>
                <dd>{product.country_of_origin}</dd>
                <dt className="text-ink-muted">SKU</dt>
                <dd>{variant.sku}</dd>
              </dl>
            </Accordion>
            {product.care_text && (
              <Accordion title="Care">
                <p className="whitespace-pre-line">{product.care_text}</p>
              </Accordion>
            )}
            <Accordion title="Buy-back & Exchange">
              {product.buyback_policy ? (
                <Markdown source={product.buyback_policy} />
              ) : (
                <p>
                  Buy-back and exchange terms for this piece are explained before you buy. Call us on{' '}
                  <a href={telHref(settings.phone)} className="text-brand underline underline-offset-4">
                    {settings.phone}
                  </a>
                  .
                </p>
              )}
              <p className="mt-3 text-xs text-ink-muted">
                These terms are saved with your order. Keep your invoice for buy-back or exchange.{' '}
                <Link to="/policies/returns" className="underline underline-offset-4">
                  Returns policy
                </Link>
              </p>
            </Accordion>
            <Accordion title="Delivery">
              <p>
                Free delivery anywhere in Rajasthan. {settings.default_eta_text} after payment. You will get the tracking number by email as
                soon as your order ships.{' '}
                <Link to="/policies/shipping" className="text-brand underline underline-offset-4">
                  Shipping policy
                </Link>
              </p>
            </Accordion>
          </div>

          <a href={telHref(settings.phone)} className="mt-6 inline-flex items-center gap-2 text-sm text-ink-muted hover:text-brand">
            <Phone className="size-4" aria-hidden />
            Questions about this piece? Call {settings.phone}
          </a>
        </div>
      </div>

      <div className="mt-16 space-y-16">
        <ProductReviews productId={product.id} avg={product.rating_avg} count={product.rating_count} />
        <Related productId={product.id} categorySlug={product.category.slug} />
      </div>
    </div>
  )
}
