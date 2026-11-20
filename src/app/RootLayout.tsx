import { Outlet, ScrollRestoration } from 'react-router'
import { AnnouncementBar } from '@/components/layout/AnnouncementBar'
import { SiteFooter } from '@/components/layout/SiteFooter'
import { SiteHeader } from '@/components/layout/SiteHeader'
import { CartDrawer } from '@/features/cart/CartDrawer'
import { useStoreSettings } from '@/lib/store-settings'

export function RootLayout() {
  const { settings } = useStoreSettings()
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded bg-brand px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        Skip to content
      </a>
      <AnnouncementBar messages={settings.announcement_messages} />
      <SiteHeader />
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <SiteFooter />
      <CartDrawer />
      <ScrollRestoration />
    </div>
  )
}
