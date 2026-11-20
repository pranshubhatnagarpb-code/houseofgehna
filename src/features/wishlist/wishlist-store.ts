import { createLocalStore } from '@/lib/local-store'

/** Guest wishlist: product ids in localStorage. Merged into the account on sign-in (Phase 4). */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function parseWishlist(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  return [...new Set(raw.filter((x): x is string => typeof x === 'string' && UUID.test(x)))].slice(0, 100)
}

const store = createLocalStore<string[]>('hog-wishlist-v1', [], parseWishlist)

export const useWishlist = store.useValue

export const wishlist = {
  toggle(productId: string) {
    store.set((ids) => (ids.includes(productId) ? ids.filter((id) => id !== productId) : [productId, ...ids]))
  },
  remove(productId: string) {
    store.set((ids) => ids.filter((id) => id !== productId))
  },
  replace(ids: string[]) {
    store.set(parseWishlist(ids))
  },
  get: store.get,
}
