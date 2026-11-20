import { useRef, useState } from 'react'
import { imageSrcSet, imageUrl } from '@/lib/images'
import { cn } from '@/lib/utils'
import type { ProductImage } from './api'

/** Swipeable on mobile (scroll-snap + dots), main image + thumbnails on desktop. */
export function ProductGallery({ images, name }: { images: ProductImage[]; name: string }) {
  const [index, setIndex] = useState(0)
  const scroller = useRef<HTMLDivElement>(null)
  const current = Math.min(index, Math.max(images.length - 1, 0))

  if (images.length === 0) {
    return <div className="flex aspect-[4/5] items-center justify-center rounded-md bg-ivory text-sm text-ink-muted">Photo coming soon</div>
  }

  const goTo = (i: number) => {
    setIndex(i)
    const el = scroller.current
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' })
  }

  return (
    <div className="md:grid md:grid-cols-[72px_1fr] md:gap-4">
      {/* Thumbnails (desktop) */}
      <ul className="hidden max-h-[640px] flex-col gap-3 overflow-y-auto md:flex" aria-label="Product photos">
        {images.map((img, i) => (
          <li key={img.id}>
            <button
              type="button"
              onClick={() => goTo(i)}
              aria-label={`Show photo ${i + 1}`}
              aria-current={i === current}
              className={cn('block overflow-hidden rounded border-2 bg-ivory', i === current ? 'border-brand' : 'border-transparent hover:border-line')}
            >
              <img src={imageUrl(img.path)} alt="" width={72} height={90} loading="lazy" className="aspect-[4/5] w-full object-cover" />
            </button>
          </li>
        ))}
      </ul>

      {/* Main: horizontal snap scroller (works for swipe on mobile, click-to-change on desktop) */}
      <div className="relative">
        <div
          ref={scroller}
          className="flex snap-x snap-mandatory overflow-x-auto rounded-md bg-ivory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          onScroll={(e) => {
            const el = e.currentTarget
            const i = Math.round(el.scrollLeft / el.clientWidth)
            if (i !== current) setIndex(i)
          }}
        >
          {images.map((img, i) => (
            <img
              key={img.id}
              src={imageUrl(img.path)}
              srcSet={imageSrcSet(img.path)}
              sizes="(min-width: 768px) 50vw, 100vw"
              alt={img.alt || `${name}, photo ${i + 1}`}
              width={img.width ?? 800}
              height={img.height ?? 1000}
              loading={i === 0 ? 'eager' : 'lazy'}
              fetchPriority={i === 0 ? 'high' : undefined}
              decoding="async"
              className="aspect-[4/5] w-full shrink-0 snap-center object-cover"
            />
          ))}
        </div>
        {images.length > 1 && (
          <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5 md:hidden" aria-hidden>
            {images.map((img, i) => (
              <span key={img.id} className={cn('h-1.5 rounded-full bg-ink/30 transition-all', i === current ? 'w-5 bg-brand' : 'w-1.5')} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
