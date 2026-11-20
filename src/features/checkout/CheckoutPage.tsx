import { Phone } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { usePageMeta } from '@/lib/seo'
import { telHref, useStoreSettings } from '@/lib/store-settings'

/** Placeholder until online payment (Phase 4) is switched on. */
export function CheckoutPage() {
  const { settings } = useStoreSettings()
  usePageMeta('Checkout')
  return (
    <section className="container-page flex flex-col items-center py-24 text-center">
      <h1 className="heading-caps text-3xl md:text-4xl">Online payment opens soon</h1>
      <p className="mt-4 max-w-md text-ink-muted">Your bag is saved on this device. To order today, call us and we will help you right away.</p>
      <Button asChild size="xl" className="mt-8">
        <a href={telHref(settings.phone)}>
          <Phone className="size-4" /> Call {settings.phone}
        </a>
      </Button>
    </section>
  )
}
