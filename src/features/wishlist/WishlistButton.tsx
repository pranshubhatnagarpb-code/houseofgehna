import { Heart } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useWishlist, wishlist } from './wishlist-store'

export function WishlistButton({ productId, name, className, variant = 'icon' }: { productId: string; name: string; className?: string; variant?: 'icon' | 'button' }) {
  const saved = useWishlist().includes(productId)
  const label = saved ? `Remove ${name} from wishlist` : `Save ${name} to wishlist`
  if (variant === 'button') {
    return (
      <button
        type="button"
        aria-pressed={saved}
        aria-label={label}
        onClick={() => wishlist.toggle(productId)}
        className={cn('flex h-12 items-center justify-center rounded-md border border-line px-4 text-brand hover:border-brand', className)}
      >
        <Heart className={cn('size-5', saved && 'fill-current')} />
      </button>
    )
  }
  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={label}
      onClick={(e) => {
        e.preventDefault()
        wishlist.toggle(productId)
      }}
      className={cn('flex size-9 items-center justify-center rounded-full bg-paper/90 text-ink shadow-sm hover:text-logo-red', saved && 'text-logo-red', className)}
    >
      <Heart className={cn('size-4', saved && 'fill-current')} />
    </button>
  )
}
