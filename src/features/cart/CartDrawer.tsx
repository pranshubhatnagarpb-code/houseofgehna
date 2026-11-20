import { Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react'
import { useEffect, useMemo } from 'react'
import { Link } from 'react-router'
import { formatINR } from '@shared/money'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { PincodeChecker } from '@/features/pincode/PincodeChecker'
import { imageUrl } from '@/lib/images'
import { cartTotals, useCartItems, type CartItem } from './api'
import { cart, cartDrawer, MAX_QTY_PER_LINE, useCartDrawerOpen, useCartLines } from './cart-store'

function Line({ item }: { item: CartItem }) {
  const cap = Math.min(item.stock, MAX_QTY_PER_LINE)
  const short = item.stock < item.qty
  return (
    <li className="flex gap-3 py-4">
      <Link to={`/products/${item.slug}`} onClick={() => cartDrawer.setOpen(false)} className="shrink-0 overflow-hidden rounded bg-ivory">
        {item.imagePath ? (
          <img src={imageUrl(item.imagePath)} alt={item.imageAlt} width={80} height={100} className="aspect-[4/5] w-20 object-cover" />
        ) : (
          <span className="block aspect-[4/5] w-20" />
        )}
      </Link>
      <div className="flex min-w-0 flex-1 flex-col">
        <Link to={`/products/${item.slug}`} onClick={() => cartDrawer.setOpen(false)} className="line-clamp-2 text-sm text-ink hover:text-brand">
          {item.name}
        </Link>
        {item.label && <p className="mt-0.5 text-xs text-ink-muted">{item.label}</p>}
        <p className="mt-1 text-sm font-semibold text-ink">
          {formatINR(item.pricePaise)}
          {item.mrpPaise > item.pricePaise && <span className="ml-2 text-xs font-normal text-ink-muted line-through">{formatINR(item.mrpPaise)}</span>}
        </p>
        {item.stock === 0 ? (
          <p className="mt-1 text-xs font-medium text-logo-red">Sold out — please remove</p>
        ) : short ? (
          <p className="mt-1 text-xs font-medium text-logo-red">Only {item.stock} left — quantity reduced</p>
        ) : null}
        <div className="mt-auto flex items-center justify-between pt-2">
          <div className="flex items-center rounded-md border border-line">
            <button
              type="button"
              aria-label={`Decrease quantity of ${item.name}`}
              onClick={() => cart.setQty(item.variantId, Math.min(item.qty, cap) - 1)}
              className="flex size-9 items-center justify-center text-ink hover:text-brand disabled:opacity-40"
              disabled={item.stock === 0}
            >
              <Minus className="size-3.5" />
            </button>
            <span className="w-8 text-center text-sm" aria-label="Quantity">
              {Math.min(item.qty, item.stock)}
            </span>
            <button
              type="button"
              aria-label={`Increase quantity of ${item.name}`}
              onClick={() => cart.setQty(item.variantId, Math.min(item.qty + 1, cap))}
              disabled={item.qty >= cap}
              className="flex size-9 items-center justify-center text-ink hover:text-brand disabled:opacity-40"
            >
              <Plus className="size-3.5" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => cart.remove(item.variantId)}
            className="inline-flex items-center gap-1 text-xs text-ink-muted hover:text-logo-red"
          >
            <Trash2 className="size-3.5" aria-hidden /> Remove
          </button>
        </div>
      </div>
    </li>
  )
}

export function CartDrawer() {
  const open = useCartDrawerOpen()
  const lines = useCartLines()
  const query = useCartItems(lines, open)
  const items = useMemo(() => query.data?.items ?? [], [query.data])
  const missing = query.data?.missing

  // Drop lines whose product was removed or hidden; clamp quantities to live stock.
  useEffect(() => {
    missing?.forEach((id) => cart.remove(id))
  }, [missing])
  useEffect(() => {
    items.forEach((i) => {
      if (i.stock > 0 && i.qty > i.stock) cart.setQty(i.variantId, i.stock)
    })
  }, [items])

  const { subtotal, savings } = cartTotals(items)
  const blocked = items.some((i) => i.stock === 0)

  return (
    <Sheet open={open} onOpenChange={cartDrawer.setOpen}>
      <SheetContent side="right" className="w-full gap-0 p-0 sm:max-w-md">
        <SheetHeader className="border-b border-line px-5 py-4">
          <SheetTitle className="font-serif text-2xl">Your bag</SheetTitle>
          <SheetDescription className="sr-only">Items in your bag, delivery check and checkout.</SheetDescription>
        </SheetHeader>

        {lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
            <ShoppingBag className="size-10 text-brand" aria-hidden />
            <p className="text-ink">Your bag is empty.</p>
            <Button asChild size="xl" onClick={() => cartDrawer.setOpen(false)}>
              <Link to="/collections/all">Start shopping</Link>
            </Button>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-5">
              {query.isPending ? (
                <div className="space-y-4 py-4" aria-busy>
                  {lines.map((l) => (
                    <div key={l.variantId} className="flex animate-pulse gap-3">
                      <div className="aspect-[4/5] w-20 rounded bg-ivory" />
                      <div className="flex-1 space-y-2 pt-1">
                        <div className="h-3 w-3/4 rounded bg-ivory" />
                        <div className="h-3 w-1/3 rounded bg-ivory" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : query.isError ? (
                <p className="py-8 text-center text-sm text-ink-muted">We could not load your bag. Please check your connection.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {items.map((i) => (
                    <Line key={i.variantId} item={i} />
                  ))}
                </ul>
              )}
              <PincodeChecker compact className="my-4" />
            </div>

            <SheetFooter className="gap-3 border-t border-line bg-paper px-5 py-4">
              <div className="flex items-baseline justify-between">
                <span className="text-sm text-ink-muted">Subtotal</span>
                <span className="text-lg font-semibold text-ink">{formatINR(subtotal)}</span>
              </div>
              {savings > 0 && <p className="-mt-2 text-right text-xs text-brand">You save {formatINR(savings)}</p>}
              <p className="text-xs text-ink-muted">Inclusive of all taxes. Free delivery across Rajasthan.</p>
              <Button asChild size="xl" className="w-full" aria-disabled={blocked || items.length === 0}>
                <Link
                  to="/checkout"
                  onClick={(e) => {
                    if (blocked || items.length === 0) e.preventDefault()
                    else cartDrawer.setOpen(false)
                  }}
                  className={blocked ? 'pointer-events-none opacity-50' : undefined}
                >
                  Checkout
                </Link>
              </Button>
              {blocked && <p className="text-center text-xs text-logo-red">Remove sold-out items to continue.</p>}
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}
