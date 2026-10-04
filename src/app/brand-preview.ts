/**
 * Lets the owner preview brand-green Option A or B across the whole site while
 * deciding (set from /design/swatches). Remove once the green is locked in.
 */
const KEY = 'hog-brand-preview'
export type BrandOption = 'a' | 'b'

export function applyStoredBrandPreview() {
  try {
    const v = localStorage.getItem(KEY)
    if (v === 'a' || v === 'b') document.documentElement.dataset.brand = v
  } catch {
    // Storage unavailable (private mode): default tokens apply.
  }
}

export function setBrandPreview(option: BrandOption) {
  document.documentElement.dataset.brand = option
  try {
    localStorage.setItem(KEY, option)
  } catch {
    // Preview still applies for this page view.
  }
}

export function currentBrandPreview(): BrandOption {
  return document.documentElement.dataset.brand === 'b' ? 'b' : 'a'
}
