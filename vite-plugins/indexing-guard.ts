import type { Plugin } from 'vite'

/**
 * Keeps demo / preview builds out of search engines.
 *
 * Indexable only when Netlify builds the production context AND SITE_INDEXABLE=true
 * (set at launch). Everything else — local builds, deploy previews, branch deploys,
 * pre-launch production — gets robots.txt `Disallow: /`, an `X-Robots-Tag: noindex`
 * header via `_headers`, and a meta robots noindex tag.
 */
export function indexingGuard(): Plugin {
  const context = process.env.CONTEXT ?? 'local'
  const indexable = context === 'production' && process.env.SITE_INDEXABLE === 'true'
  const siteUrl = (process.env.SITE_URL ?? '').replace(/\/$/, '')

  const robots = indexable
    ? [
        'User-agent: *',
        'Disallow: /admin',
        'Disallow: /checkout',
        'Disallow: /account',
        'Disallow: /order/',
        'Disallow: /design/',
        '',
        `Sitemap: ${siteUrl}/sitemap.xml`,
        '',
      ].join('\n')
    : 'User-agent: *\nDisallow: /\n'

  const privatePaths = ['/admin/*', '/checkout', '/account/*', '/order/*', '/design/*']
  const headers = indexable
    ? privatePaths.map((p) => `${p}\n  X-Robots-Tag: noindex, nofollow\n`).join('\n')
    : '/*\n  X-Robots-Tag: noindex, nofollow\n'

  return {
    name: 'hog-indexing-guard',
    apply: 'build',
    transformIndexHtml(html) {
      const content = indexable ? 'index, follow' : 'noindex, nofollow'
      return html.replace('</title>', `</title>\n    <meta name="robots" content="${content}" />`)
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots })
      this.emitFile({ type: 'asset', fileName: '_headers', source: headers })
      this.info(`indexing guard: context=${context} indexable=${indexable}`)
    },
  }
}
