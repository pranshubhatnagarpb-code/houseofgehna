import { useEffect } from 'react'
import { SITE } from './site'

const DEFAULT_DESCRIPTION =
  'Silver and gold polish jewellery from House of Gehna, Udaipur. Rings, earrings, payals, chains and wedding sets, delivered free across Rajasthan.'

function setMeta(name: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[name="${name}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.name = name
    document.head.appendChild(el)
  }
  el.content = content
}

/**
 * Client-side title + description for people browsing the SPA. Crawlers and link
 * previews get server-rendered tags from the Netlify edge function (Phase 6).
 */
export function usePageMeta(title: string | undefined, description?: string) {
  useEffect(() => {
    if (title === undefined) return
    document.title = title ? `${title} | ${SITE.name}` : `${SITE.name} — ${SITE.signboardLine}, Udaipur`
    setMeta('description', description?.slice(0, 160) || DEFAULT_DESCRIPTION)
  }, [title, description])
}
