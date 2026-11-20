import { useSyncExternalStore } from 'react'
import { createLocalStore } from '@/lib/local-store'

/** Cart lines in localStorage: only ids and quantities. Prices/stock always come from the server. */
export interface CartLine {
  variantId: string
  qty: number
}

export const MAX_QTY_PER_LINE = 10
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function parseCart(raw: unknown): CartLine[] {
  if (!Array.isArray(raw)) return []
  const out: CartLine[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const { variantId, qty } = item as Record<string, unknown>
    if (typeof variantId !== 'string' || !UUID.test(variantId)) continue
    if (typeof qty !== 'number' || !Number.isInteger(qty) || qty < 1) continue
    if (out.some((l) => l.variantId === variantId)) continue
    out.push({ variantId, qty: Math.min(qty, MAX_QTY_PER_LINE) })
  }
  return out.slice(0, 30)
}

const store = createLocalStore<CartLine[]>('hog-cart-v1', [], parseCart)

export const useCartLines = store.useValue

export const cart = {
  /** Adds qty (capped by stock and the per-line limit). */
  add(variantId: string, qty = 1, stock = MAX_QTY_PER_LINE) {
    store.set((lines) => {
      const cap = Math.min(stock, MAX_QTY_PER_LINE)
      const existing = lines.find((l) => l.variantId === variantId)
      if (existing) return lines.map((l) => (l.variantId === variantId ? { ...l, qty: Math.min(l.qty + qty, cap) } : l))
      return [...lines, { variantId, qty: Math.min(qty, cap) }]
    })
  },
  setQty(variantId: string, qty: number) {
    store.set((lines) =>
      qty < 1 ? lines.filter((l) => l.variantId !== variantId) : lines.map((l) => (l.variantId === variantId ? { ...l, qty: Math.min(qty, MAX_QTY_PER_LINE) } : l)),
    )
  },
  remove(variantId: string) {
    store.set((lines) => lines.filter((l) => l.variantId !== variantId))
  },
  clear() {
    store.set([])
  },
  get: store.get,
}

export function useCartCount() {
  return useCartLines().reduce((n, l) => n + l.qty, 0)
}

// Drawer open state (in memory only).
let drawerOpen = false
const drawerListeners = new Set<() => void>()
export const cartDrawer = {
  open() {
    drawerOpen = true
    drawerListeners.forEach((l) => l())
  },
  setOpen(v: boolean) {
    drawerOpen = v
    drawerListeners.forEach((l) => l())
  },
}
export function useCartDrawerOpen() {
  return useSyncExternalStore(
    (l) => {
      drawerListeners.add(l)
      return () => drawerListeners.delete(l)
    },
    () => drawerOpen,
    () => false,
  )
}
