import { formatINR } from '@shared/money'
import { cn } from '@/lib/utils'

interface PriceProps {
  pricePaise: number
  mrpPaise: number
  discountPercent?: number
  size?: 'sm' | 'lg'
  className?: string
}

/** Selling price, struck MRP and % off. The only way prices are shown on the storefront. */
export function Price({ pricePaise, mrpPaise, discountPercent, size = 'sm', className }: PriceProps) {
  const off = discountPercent ?? (mrpPaise > pricePaise ? Math.round(((mrpPaise - pricePaise) / mrpPaise) * 100) : 0)
  return (
    <p className={cn('flex flex-wrap items-baseline gap-x-2 gap-y-0.5', className)}>
      <span className={cn('font-semibold text-ink', size === 'lg' ? 'text-2xl' : 'text-sm sm:text-base')}>
        <span className="sr-only">Price </span>
        {formatINR(pricePaise)}
      </span>
      {off > 0 && (
        <>
          <span className={cn('text-ink-muted line-through', size === 'lg' ? 'text-base' : 'text-xs sm:text-sm')}>
            <span className="sr-only">MRP </span>
            {formatINR(mrpPaise)}
          </span>
          <span className={cn('font-semibold text-logo-red', size === 'lg' ? 'text-base' : 'text-xs sm:text-sm')}>
            {off}% off
          </span>
        </>
      )}
    </p>
  )
}
