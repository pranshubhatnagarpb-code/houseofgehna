import { createBrowserRouter } from 'react-router'
import { RootLayout } from './RootLayout'
import { HomePage } from '@/pages/HomePage'
import { NotFoundPage } from '@/pages/NotFoundPage'

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    HydrateFallback: () => null,
    children: [
      { index: true, element: <HomePage /> },
      {
        path: 'collections/:slug',
        lazy: async () => ({ Component: (await import('@/features/catalog/CollectionPage')).CollectionPage }),
      },
      {
        path: 'products/:slug',
        lazy: async () => ({ Component: (await import('@/features/catalog/ProductPage')).ProductPage }),
      },
      {
        path: 'search',
        lazy: async () => ({ Component: (await import('@/features/catalog/SearchPage')).SearchPage }),
      },
      {
        path: 'wishlist',
        lazy: async () => ({ Component: (await import('@/features/wishlist/WishlistPage')).WishlistPage }),
      },
      {
        path: 'checkout',
        lazy: async () => ({ Component: (await import('@/features/checkout/CheckoutPage')).CheckoutPage }),
      },
      {
        path: 'about',
        lazy: async () => ({ Component: (await import('@/features/content/AboutPage')).AboutPage }),
      },
      {
        path: 'contact',
        lazy: async () => ({ Component: (await import('@/features/content/ContactPage')).ContactPage }),
      },
      {
        path: 'policies/:slug',
        lazy: async () => ({ Component: (await import('@/features/content/PolicyPage')).PolicyPage }),
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
