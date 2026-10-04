import { Link } from 'react-router'
import { Button } from '@/components/ui/button'

export function NotFoundPage() {
  return (
    <section className="container-page flex flex-col items-center py-24 text-center">
      <p className="text-xs font-medium uppercase tracking-[0.2em] text-ink-muted">Page not found</p>
      <h1 className="mt-3 text-4xl md:text-5xl">This page is still being crafted</h1>
      <p className="mt-4 max-w-md text-ink-muted">
        The page you are looking for does not exist yet, or has moved. Our collections are just a click away.
      </p>
      <Button asChild size="xl" className="mt-8">
        <Link to="/">Back to home</Link>
      </Button>
    </section>
  )
}
