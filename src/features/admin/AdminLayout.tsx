import { ClipboardList, Gem, Home, LayoutGrid, LogOut, MapPin, Menu, Settings, Star, X } from 'lucide-react'
import { createContext, useContext, useState } from 'react'
import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router'
import { Logo } from '@/components/Logo'
import { getSupabase } from '@/lib/supabase'
import { cn } from '@/lib/utils'
import { useAdminRole, useSession, type AdminRole } from './session'
import { Spinner } from './ui'

interface AdminContext {
  role: AdminRole
  userId: string
  email: string
  isDeveloper: boolean
}
const Ctx = createContext<AdminContext | null>(null)

// eslint-disable-next-line react-refresh/only-export-components
export function useAdmin(): AdminContext {
  const v = useContext(Ctx)
  if (!v) throw new Error('useAdmin outside AdminLayout')
  return v
}

const NAV = [
  { to: '/admin', label: 'Home', icon: Home, end: true },
  { to: '/admin/orders', label: 'Orders', icon: ClipboardList },
  { to: '/admin/products', label: 'Products & stock', icon: Gem },
  { to: '/admin/reviews', label: 'Reviews', icon: Star },
  { to: '/admin/categories', label: 'Categories', icon: LayoutGrid },
  { to: '/admin/pincodes', label: 'Delivery pincodes', icon: MapPin },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
]

function Nav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Admin" className="space-y-1">
      {NAV.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn('flex h-12 items-center gap-3 rounded-md px-3 text-[15px] text-ink hover:bg-brand-tint', isActive && 'bg-brand-tint font-semibold text-brand')
          }
        >
          <Icon className="size-5" aria-hidden />
          {label}
        </NavLink>
      ))}
    </nav>
  )
}

export function AdminLayout() {
  const session = useSession()
  const role = useAdminRole(session?.user.id)
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)

  if (session === undefined || (session && role.isPending)) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <Spinner />
      </div>
    )
  }
  if (!session) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />
  if (!role.data) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-ink">This account ({session.user.email}) does not have admin access.</p>
        <button type="button" onClick={() => getSupabase().auth.signOut()} className="text-brand underline underline-offset-4">
          Sign out
        </button>
      </div>
    )
  }

  const ctx: AdminContext = { role: role.data, userId: session.user.id, email: session.user.email ?? '', isDeveloper: role.data === 'developer' }
  const signOut = () => getSupabase().auth.signOut()

  return (
    <Ctx.Provider value={ctx}>
      <div className="min-h-dvh bg-[#f6f6f4] lg:grid lg:grid-cols-[250px_1fr]">
        <aside className="hidden border-r border-line bg-paper p-4 lg:flex lg:flex-col">
          <Link to="/admin" className="mb-6 block px-2">
            <Logo className="w-40" />
          </Link>
          <Nav />
          <div className="mt-auto space-y-2 border-t border-line pt-4 text-xs text-ink-muted">
            <p className="truncate px-2">{ctx.email}</p>
            <p className="px-2 capitalize">{ctx.role}</p>
            <button type="button" onClick={signOut} className="flex h-10 w-full items-center gap-2 rounded-md px-2 text-sm text-ink hover:bg-brand-tint">
              <LogOut className="size-4" /> Sign out
            </button>
            <a href="/" target="_blank" rel="noreferrer" className="block px-2 text-brand underline underline-offset-4">
              View shop
            </a>
          </div>
        </aside>

        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-paper px-4 lg:hidden">
          <button type="button" onClick={() => setMenuOpen(true)} aria-label="Open menu" className="-ml-2 p-2">
            <Menu className="size-6" />
          </button>
          <Logo className="w-32" />
          <button type="button" onClick={signOut} aria-label="Sign out" className="-mr-2 p-2">
            <LogOut className="size-5" />
          </button>
        </header>
        {menuOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <button type="button" aria-label="Close menu" className="absolute inset-0 bg-black/40" onClick={() => setMenuOpen(false)} />
            <div className="absolute inset-y-0 left-0 w-72 bg-paper p-4 shadow-xl">
              <button type="button" onClick={() => setMenuOpen(false)} aria-label="Close menu" className="mb-4 p-2">
                <X className="size-6" />
              </button>
              <Nav onNavigate={() => setMenuOpen(false)} />
              <p className="mt-6 truncate px-3 text-xs text-ink-muted">{ctx.email}</p>
            </div>
          </div>
        )}

        <main className="min-w-0 p-4 md:p-8">
          <div className="mx-auto max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>
    </Ctx.Provider>
  )
}
