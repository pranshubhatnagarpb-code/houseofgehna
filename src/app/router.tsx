import { createBrowserRouter } from 'react-router'
import { RootLayout } from './RootLayout'
import { HomePage } from '@/pages/HomePage'
import { NotFoundPage } from '@/pages/NotFoundPage'

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    children: [
      { index: true, element: <HomePage /> },
      {
        path: 'design/swatches',
        lazy: async () => ({ Component: (await import('@/pages/SwatchesPage')).SwatchesPage }),
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
