import { useState } from 'react'
import { Heart, Star } from 'lucide-react'
import { Logo } from '@/components/Logo'
import { Button } from '@/components/ui/button'
import { currentBrandPreview, setBrandPreview, type BrandOption } from '@/app/brand-preview'
import { discountPercent, formatINR } from '@shared/money'
import { cn } from '@/lib/utils'

// Brand-green decision page for the owner. Not linked from the site; noindex.
// Delete this page (and src/app/brand-preview.ts) once the green is locked in.

const OPTIONS: Array<{
  id: BrandOption
  name: string
  note: string
  swatches: Array<[string, string]>
  contrast: string
}> = [
  {
    id: 'a',
    name: 'Option A — Banner green',
    note: 'Sampled from the shop’s green banner. Softer, olive-leaning, matches existing print material.',
    swatches: [
      ['Primary', '#33412B'],
      ['Deep', '#212D17'],
      ['Hover', '#3B4A36'],
      ['Tint', '#EFF0EE'],
    ],
    contrast: 'White text 10.9 : 1 · Green on tint 9.5 : 1',
  },
  {
    id: 'b',
    name: 'Option B — Bottle green',
    note: 'Richer and cooler. Reads more “jewellery house”, stronger next to the red logo.',
    swatches: [
      ['Primary', '#0F3D2E'],
      ['Deep', '#082A1F'],
      ['Hover', '#1A4D3B'],
      ['Tint', '#ECF2EF'],
    ],
    contrast: 'White text 12.2 : 1 · Green on tint 10.7 : 1',
  },
]

function SampleCard() {
  const mrp = 1_899_00
  const price = 1_299_00
  return (
    <article className="w-full max-w-[220px]">
      <div className="relative overflow-hidden rounded-md bg-ivory">
        <img
          src="/demo/products/aranya-leaf-band-ring-1.webp"
          alt=""
          width={800}
          height={1000}
          className="aspect-[4/5] w-full object-cover"
        />
        <span className="absolute top-2 left-2 rounded-sm bg-logo-red px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
          {discountPercent(mrp, price)}% off
        </span>
        <span className="absolute top-2 right-2 flex size-8 items-center justify-center rounded-full bg-paper/90 text-ink">
          <Heart className="size-4" />
        </span>
        <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-sm bg-paper/95 px-1.5 py-0.5 text-[11px] font-semibold text-ink">
          4.8 <Star className="size-3 fill-brand text-brand" /> <span className="font-normal text-ink-muted">| 23</span>
        </span>
      </div>
      <h3 className="mt-2.5 line-clamp-2 font-sans text-sm font-normal text-ink">Aranya Leaf Band Ring</h3>
      <p className="mt-1 flex items-baseline gap-2 text-sm">
        <span className="font-semibold text-ink">{formatINR(price)}</span>
        <s className="text-xs text-ink-muted">{formatINR(mrp)}</s>
        <span className="text-xs font-semibold text-brand">{discountPercent(mrp, price)}% off</span>
      </p>
      <Button size="sm" variant="outline" className="mt-2.5 w-full border-brand text-brand hover:bg-brand-tint">
        Add to cart
      </Button>
    </article>
  )
}

function OptionPanel({ option, selected, onUse }: { option: (typeof OPTIONS)[number]; selected: boolean; onUse: () => void }) {
  return (
    <section className={cn(`brand-${option.id}`, 'overflow-hidden rounded-lg border bg-paper', selected ? 'border-brand ring-2 ring-brand' : 'border-line')}>
      <div className="bg-brand py-2 text-center text-[11px] font-medium uppercase tracking-[0.16em] text-white">
        Free delivery across Rajasthan
      </div>
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <Logo className="w-36" />
        <div className="flex gap-3 text-ink">
          <Heart className="size-5" />
        </div>
      </div>

      <div className="space-y-6 p-5">
        <div>
          <h2 className="text-2xl">{option.name}</h2>
          <p className="mt-1 text-sm text-ink-muted">{option.note}</p>
          <p className="mt-1 text-xs text-ink-muted">{option.contrast}</p>
        </div>

        <ul className="grid grid-cols-4 gap-2">
          {option.swatches.map(([label, hex]) => (
            <li key={label} className="text-center">
              <span className="block h-14 rounded-md border border-line" style={{ backgroundColor: hex }} />
              <span className="mt-1 block text-[11px] font-medium text-ink">{label}</span>
              <span className="block font-mono text-[10px] text-ink-muted">{hex}</span>
            </li>
          ))}
        </ul>

        <div className="flex flex-wrap gap-2">
          <Button>Buy now</Button>
          <Button variant="outline" className="border-brand text-brand hover:bg-brand-tint">
            Add to wishlist
          </Button>
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-full border border-brand bg-brand-tint px-3 py-1 font-medium text-brand">92.5 Silver ×</span>
          <span className="rounded-full border border-brand bg-brand-tint px-3 py-1 font-medium text-brand">Under ₹2,000 ×</span>
          <span className="rounded-full border border-line px-3 py-1 text-ink">Wedding</span>
        </div>

        <div className="flex justify-center rounded-md bg-brand-tint p-5">
          <SampleCard />
        </div>
      </div>

      <div className="bg-brand px-5 pt-6 pb-4 text-white">
        <Logo variant="white" className="w-44" />
        <p className="mt-2 font-serif italic text-white/85">Sparkle with Elegance and Style</p>
      </div>
      <div className="bg-brand-deep px-5 py-2 text-[11px] text-white/65">All prices are inclusive of all taxes.</div>

      <div className="p-5">
        <Button size="xl" className="w-full" onClick={onUse} aria-pressed={selected}>
          {selected ? 'Previewing across the site' : 'Preview this green across the site'}
        </Button>
      </div>
    </section>
  )
}

export function SwatchesPage() {
  const [selected, setSelected] = useState<BrandOption>(currentBrandPreview)

  return (
    <div className="container-page py-10 lg:py-14">
      <title>Brand green — House of Gehna</title>
      <meta name="robots" content="noindex, nofollow" />
      <header className="mx-auto max-w-2xl text-center">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-ink-muted">Design decision</p>
        <h1 className="heading-caps mt-2 text-3xl md:text-4xl">Choose the brand green</h1>
        <p className="mt-3 text-sm text-ink-muted">
          Both greens shown with the real logo, buttons, filter chips, a product card and the footer. Tap “Preview” to see
          one across the whole site, then browse normally. The choice is saved only in this browser.
        </p>
      </header>
      <div className="mt-10 grid gap-6 md:grid-cols-2">
        {OPTIONS.map((o) => (
          <OptionPanel
            key={o.id}
            option={o}
            selected={selected === o.id}
            onUse={() => {
              setBrandPreview(o.id)
              setSelected(o.id)
            }}
          />
        ))}
      </div>
    </div>
  )
}
