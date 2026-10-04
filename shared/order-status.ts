/**
 * Order lifecycle. Mirrored in SQL by public.admin_update_order_status() — keep in sync.
 * 'placed' → 'paid' happens only through payment verification, never by hand.
 */

export const ORDER_STATUSES = ['placed', 'paid', 'packed', 'shipped', 'delivered', 'cancelled'] as const
export type OrderStatus = (typeof ORDER_STATUSES)[number]

export const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'refunded'] as const
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number]

/** Status changes an admin may make by hand. */
export const ADMIN_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  placed: ['cancelled'],
  paid: ['packed', 'cancelled'],
  packed: ['shipped', 'cancelled'],
  shipped: ['delivered', 'cancelled'],
  delivered: [],
  cancelled: [],
}

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ADMIN_TRANSITIONS[from].includes(to)
}

/** Plain-English labels for the admin panel and customer pages. */
export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  placed: 'Awaiting payment',
  paid: 'Paid — to pack',
  packed: 'Packed — to ship',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
}
