import { createBrowserRouter, Navigate } from 'react-router'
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
        path: 'order/:orderNumber',
        lazy: async () => ({ Component: (await import('@/features/checkout/OrderPage')).OrderPage }),
      },
      // Customer sign-in comes later; until then the account area is "My orders".
      { path: 'account', element: <Navigate to="/account/orders" replace /> },
      {
        path: 'account/orders',
        lazy: async () => ({ Component: (await import('@/features/checkout/MyOrdersPage')).MyOrdersPage }),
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
  // Admin: separate lazy bundle, never loaded by shoppers.
  {
    path: 'admin/login',
    HydrateFallback: () => null,
    lazy: async () => ({ Component: (await import('@/features/admin/LoginPage')).LoginPage }),
  },
  {
    path: 'admin/reset-password',
    lazy: async () => ({ Component: (await import('@/features/admin/LoginPage')).ResetPasswordPage }),
  },
  {
    path: 'admin',
    HydrateFallback: () => null,
    lazy: async () => ({ Component: (await import('@/features/admin/AdminLayout')).AdminLayout }),
    children: [
      { index: true, lazy: async () => ({ Component: (await import('@/features/admin/DashboardPage')).DashboardPage }) },
      { path: 'orders', lazy: async () => ({ Component: (await import('@/features/admin/OrdersPage')).OrdersPage }) },
      { path: 'orders/:id', lazy: async () => ({ Component: (await import('@/features/admin/OrderDetailPage')).OrderDetailPage }) },
      { path: 'products', lazy: async () => ({ Component: (await import('@/features/admin/ProductsPage')).ProductsPage }) },
      { path: 'products/:id', lazy: async () => ({ Component: (await import('@/features/admin/ProductEditPage')).ProductEditPage }) },
      { path: 'reviews', lazy: async () => ({ Component: (await import('@/features/admin/ReviewsPage')).ReviewsPage }) },
      { path: 'categories', lazy: async () => ({ Component: (await import('@/features/admin/CategoriesPage')).CategoriesPage }) },
      { path: 'pincodes', lazy: async () => ({ Component: (await import('@/features/admin/PincodesPage')).PincodesPage }) },
      { path: 'settings', lazy: async () => ({ Component: (await import('@/features/admin/SettingsPage')).SettingsPage }) },
    ],
  },
])
