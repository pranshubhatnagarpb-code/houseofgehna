import { Fragment, type ReactNode } from 'react'
import { Link } from 'react-router'

/**
 * Tiny, safe markdown for owner-edited policy text: ## / ### headings, paragraphs,
 * "- " lists, **bold**, [links](url). No raw HTML is ever rendered.
 * "[TO CONFIRM…]" markers are highlighted so unconfirmed facts stand out pre-launch.
 */

const INLINE = /(\*\*(?:[^*]|\*(?!\*))+?\*\*|\[TO CONFIRM[^\]]*\]|\[[^\]]+\]\([^)\s]+\))/g

function safeHref(href: string): string | null {
  if (href.startsWith('/') && !href.startsWith('//')) return href
  if (/^(https?:|mailto:|tel:)/i.test(href)) return href
  return null
}

function inline(text: string): ReactNode[] {
  return text.split(INLINE).map((part, i) => {
    if (!part) return null
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={i}>{inline(part.slice(2, -2))}</strong>
    if (part.startsWith('[TO CONFIRM')) {
      return (
        <mark key={i} className="rounded bg-amber-100 px-1 text-amber-900">
          {part}
        </mark>
      )
    }
    const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part)
    if (link) {
      const [, label = '', rawHref = ''] = link
      const href = safeHref(rawHref)
      if (!href) return <Fragment key={i}>{label}</Fragment>
      return href.startsWith('/') ? (
        <Link key={i} to={href} className="text-brand underline underline-offset-4">
          {label}
        </Link>
      ) : (
        <a key={i} href={href} className="text-brand underline underline-offset-4" rel="noreferrer">
          {label}
        </a>
      )
    }
    return <Fragment key={i}>{part}</Fragment>
  })
}

type Block = { kind: 'h2' | 'h3' | 'p'; text: string } | { kind: 'ul'; items: string[] }

function parse(md: string): Block[] {
  const blocks: Block[] = []
  let para: string[] = []
  const flush = () => {
    if (para.length) blocks.push({ kind: 'p', text: para.join(' ') })
    para = []
  }
  for (const raw of md.replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trim()
    if (!line) {
      flush()
    } else if (line.startsWith('### ')) {
      flush()
      blocks.push({ kind: 'h3', text: line.slice(4) })
    } else if (line.startsWith('## ') || line.startsWith('# ')) {
      flush()
      blocks.push({ kind: 'h2', text: line.replace(/^#+\s/, '') })
    } else if (/^[-*]\s/.test(line)) {
      flush()
      const last = blocks[blocks.length - 1]
      if (last?.kind === 'ul') last.items.push(line.slice(2))
      else blocks.push({ kind: 'ul', items: [line.slice(2)] })
    } else {
      para.push(line)
    }
  }
  flush()
  return blocks
}

export function Markdown({ source }: { source: string }) {
  return (
    <div className="space-y-4 text-[15px] leading-relaxed text-ink/90">
      {parse(source).map((b, i) => {
        switch (b.kind) {
          case 'h2':
            return (
              <h2 key={i} className="pt-4 font-serif text-2xl text-ink">
                {inline(b.text)}
              </h2>
            )
          case 'h3':
            return (
              <h3 key={i} className="pt-2 font-serif text-xl text-ink">
                {inline(b.text)}
              </h3>
            )
          case 'ul':
            return (
              <ul key={i} className="list-disc space-y-1.5 pl-5 marker:text-brand">
                {b.items.map((item, k) => (
                  <li key={k}>{inline(item)}</li>
                ))}
              </ul>
            )
          default:
            return <p key={i}>{inline(b.text)}</p>
        }
      })}
    </div>
  )
}
