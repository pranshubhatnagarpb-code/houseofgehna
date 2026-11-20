import { Heart, Menu, Search, ShoppingBag, User } from 'lucide-react'
import { Link, NavLink, useNavigate } from 'react-router'
import { Logo } from '@/components/Logo'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { useCategories } from '@/features/catalog/api'
import { cartDrawer, useCartCount } from '@/features/cart/cart-store'
import { useWishlist } from '@/features/wishlist/wishlist-store'
import { CATEGORY_NAV, SITE, type NavItem } from '@/lib/site'
import { cn } from '@/lib/utils'

function CountBadge({ count }: { count: number }) {
  if (count <= 0) return null
  return (
    <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-semibold text-white">
      {count > 9 ? '9+' : count}
    </span>
  )
}

function IconLink({ to, label, children, count = 0 }: { to: string; label: string; children: React.ReactNode; count?: number }) {
  return (
    <Link
      to={to}
      aria-label={count > 0 ? `${label} (${count})` : label}
      className="relative inline-flex size-10 items-center justify-center rounded-full text-ink transition-colors hover:bg-brand-tint"
    >
      {children}
      <CountBadge count={count} />
    </Link>
  )
}

/** Silver collection + active categories from the database (static list until loaded). */
function useCategoryNav(): NavItem[] {
  const { data } = useCategories()
  if (!data?.length) return CATEGORY_NAV
  return [CATEGORY_NAV[0]!, ...data.map((c) => ({ label: c.name, to: `/collections/${c.slug}` }))]
}

function MobileMenu() {
  const nav = useCategoryNav()
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon-lg" className="lg:hidden" aria-label="Open menu">
          <Menu className="size-5" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-[86vw] max-w-sm gap-0 p-0">
        <SheetHeader className="border-b border-line px-5 py-4">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <Logo className="w-40" />
        </SheetHeader>
        <nav aria-label="Categories" className="flex-1 overflow-y-auto px-2 py-3">
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  'flex items-center rounded-md px-3 py-3 font-serif text-lg tracking-wide text-ink hover:bg-brand-tint',
                  isActive && 'bg-brand-tint text-brand',
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-line px-5 py-4 text-sm text-ink-muted">
          <p className="font-medium text-ink">Need help choosing?</p>
          <a href={SITE.phoneHref} className="text-brand underline-offset-4 hover:underline">
            Call {SITE.phoneDisplay}
          </a>
        </div>
      </SheetContent>
    </Sheet>
  )
}

export function SiteHeader() {
  const cartCount = useCartCount()
  const wishlistCount = useWishlist().length
  const nav = useCategoryNav()
  const navigate = useNavigate()

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/95 backdrop-blur supports-[backdrop-filter]:bg-paper/85">
      <div className="container-page grid h-16 grid-cols-[1fr_auto_1fr] items-center gap-2 lg:h-20 lg:grid-cols-[auto_1fr_auto] lg:gap-8">
        <div className="flex items-center lg:hidden">
          <MobileMenu />
        </div>

        <Link to="/" aria-label="House of Gehna — home" className="justify-self-center lg:justify-self-start">
          <Logo className="w-36 sm:w-44 lg:w-52" />
        </Link>

        <form
          role="search"
          action="/search"
          onSubmit={(e) => {
            e.preventDefault()
            const q = new FormData(e.currentTarget).get('q')?.toString().trim() ?? ''
            navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/search')
          }}
          className="relative hidden w-full max-w-xl justify-self-center lg:block">
          <label htmlFor="site-search" className="sr-only">
            Search jewellery
          </label>
          <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-muted" />
          <input
            id="site-search"
            name="q"
            type="search"
            placeholder="Search rings, jhumkas, payals…"
            className="h-11 w-full rounded-full border border-line bg-ivory pr-4 pl-10 text-sm text-ink outline-none placeholder:text-ink-muted focus:border-brand focus:bg-paper"
          />
        </form>

        <div className="flex items-center justify-self-end">
          <span className="contents lg:hidden">
            <IconLink to="/search" label="Search">
              <Search className="size-5" />
            </IconLink>
          </span>
          <span className="hidden sm:contents">
            <IconLink to="/account/orders" label="My orders">
              <User className="size-5" />
            </IconLink>
          </span>
          <IconLink to="/wishlist" label="Wishlist" count={wishlistCount}>
            <Heart className="size-5" />
          </IconLink>
          <button
            type="button"
            onClick={cartDrawer.open}
            aria-label={cartCount > 0 ? `Bag (${cartCount} items)` : 'Bag'}
            className="relative inline-flex size-10 items-center justify-center rounded-full text-ink transition-colors hover:bg-brand-tint"
          >
            <ShoppingBag className="size-5" />
            <CountBadge count={cartCount} />
          </button>
        </div>
      </div>

      <nav aria-label="Categories" className="hidden border-t border-line lg:block">
        <ul className="container-page flex h-11 items-center justify-center gap-9">
          {nav.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'relative py-3 text-xs font-medium uppercase tracking-[0.16em] text-ink transition-colors hover:text-brand',
                    'after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:scale-x-0 after:bg-brand after:transition-transform hover:after:scale-x-100',
                    isActive && 'text-brand after:scale-x-100',
                  )
                }
              >
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  )
}
