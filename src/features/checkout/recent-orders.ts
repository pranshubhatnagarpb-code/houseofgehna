import { createLocalStore } from '@/lib/local-store'

/** Orders placed on this device (number + private token), for "My orders" without an account. */
export interface RecentOrder {
  orderNumber: string
  token: string
  placedAt: string
}

export const recentOrders = createLocalStore<RecentOrder[]>('hog-orders-v1', [], (raw) =>
  Array.isArray(raw)
    ? raw
        .filter(
          (o): o is RecentOrder =>
            !!o && typeof o === 'object' && /^HOG-\d{7}$/.test((o as RecentOrder).orderNumber) && /^[0-9a-f]{48}$/.test((o as RecentOrder).token),
        )
        .slice(0, 50)
    : [],
)

export function rememberOrder(orderNumber: string, token: string) {
  recentOrders.set((list) => [{ orderNumber, token, placedAt: new Date().toISOString() }, ...list.filter((o) => o.orderNumber !== orderNumber)])
}
