import { useSyncExternalStore } from 'react'

/**
 * A tiny localStorage-backed store shared across components and browser tabs.
 * Storage can be unavailable (private mode, blocked cookies); the store then
 * simply lives in memory for the session.
 */
export function createLocalStore<T>(key: string, fallback: T, parse: (raw: unknown) => T) {
  let state: T = fallback
  let loaded = false
  const listeners = new Set<() => void>()

  const load = () => {
    if (loaded) return
    loaded = true
    try {
      const raw = window.localStorage.getItem(key)
      if (raw) state = parse(JSON.parse(raw))
    } catch {
      state = fallback
    }
  }

  const emit = () => listeners.forEach((l) => l())

  const set = (next: T | ((prev: T) => T)) => {
    load()
    state = typeof next === 'function' ? (next as (p: T) => T)(state) : next
    try {
      window.localStorage.setItem(key, JSON.stringify(state))
    } catch {
      /* storage unavailable — keep in memory */
    }
    emit()
  }

  const get = () => {
    load()
    return state
  }

  const subscribe = (listener: () => void) => {
    listeners.add(listener)
    const onStorage = (e: StorageEvent) => {
      if (e.key !== key) return
      try {
        state = e.newValue ? parse(JSON.parse(e.newValue)) : fallback
      } catch {
        state = fallback
      }
      listener()
    }
    window.addEventListener('storage', onStorage)
    return () => {
      listeners.delete(listener)
      window.removeEventListener('storage', onStorage)
    }
  }

  const useValue = () => useSyncExternalStore(subscribe, get, () => fallback)

  return { get, set, subscribe, useValue }
}
