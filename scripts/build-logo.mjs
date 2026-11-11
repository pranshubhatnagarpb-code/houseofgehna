// Builds the House of Gehna wordmark as outlined SVG paths (no fonts needed to render).
//
//   npm run logo
//
// Output: public/logo.svg (colour, for white backgrounds), public/logo-white.svg
// (for the green footer), public/favicon.svg.
//
// This is a recreation of the shop signboard for launch. When a properly
// vectorised logo arrives, replace public/logo.svg and public/logo-white.svg
// (keep the same file names) and delete this script.

import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import opentype from 'opentype.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const fontDir = join(root, 'node_modules/@fontsource/cormorant-garamond/files')

const LOGO_RED = '#A3262A'
const SUBLINE = '#2B2B2B'
const FAVICON_GREEN = process.env.BRAND_GREEN ?? '#33412B'

function loadFont(file) {
  const buf = readFileSync(join(fontDir, file))
  return opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength))
}

const serif = loadFont('cormorant-garamond-latin-700-normal.woff')
const serifMedium = loadFont('cormorant-garamond-latin-600-normal.woff')
const swash = loadFont('cormorant-garamond-latin-700-italic.woff')

// opentype.js 2.0's toPathData() occasionally emits "NaN" coordinates, so serialise
// the path commands ourselves.
const n = (v) => {
  if (!Number.isFinite(v)) throw new Error('non-finite coordinate in glyph path')
  return String(Math.round(v * 100) / 100)
}
function pathData(path) {
  return path.commands
    .map((c) => {
      switch (c.type) {
        case 'M': case 'L': return `${c.type}${n(c.x)} ${n(c.y)}`
        case 'Q': return `Q${n(c.x1)} ${n(c.y1)} ${n(c.x)} ${n(c.y)}`
        case 'C': return `C${n(c.x1)} ${n(c.y1)} ${n(c.x2)} ${n(c.y2)} ${n(c.x)} ${n(c.y)}`
        case 'Z': return 'Z'
        default: throw new Error(`unknown path command ${c.type}`)
      }
    })
    .join('')
}

/** Lay out text glyph by glyph with tracking (em) and kerning. Returns path data + advance. */
function setText(font, text, x, baseline, size, trackingEm = 0) {
  const scale = size / font.unitsPerEm
  let cursor = x
  let d = ''
  const glyphs = font.stringToGlyphs(text)
  glyphs.forEach((g, i) => {
    d += pathData(g.getPath(cursor, baseline, size))
    cursor += g.advanceWidth * scale
    const next = glyphs[i + 1]
    if (next) cursor += (Number(font.getKerningValue(g.index, next.index)) || 0) * scale + trackingEm * size
  })
  return { d, width: cursor - x }
}

function glyphBox(font, ch, size) {
  const g = font.charToGlyph(ch)
  const b = g.getBoundingBox()
  const s = size / font.unitsPerEm
  return { x1: b.x1 * s, x2: b.x2 * s, y1: b.y1 * s, y2: b.y2 * s, adv: g.advanceWidth * s }
}

// ── Layout ────────────────────────────────────────────────────────────────────
const CAP = 64 // font size for the main line
const TRACK = 0.06 // em
const BASE = 100 // baseline of the main line
const G_SIZE = CAP * 1.62 // decorative G is taller than the caps
const PAD = 6

const part1 = setText(serif, 'HOUSE OF', PAD, BASE, CAP, TRACK)
const gap = CAP * 0.42
const gX = PAD + part1.width + gap
const gBox = glyphBox(swash, 'G', G_SIZE)
const gBaseline = BASE + G_SIZE * 0.07 // sit the swash G slightly below the baseline
const gPath = pathData(swash.charToGlyph('G').getPath(gX - gBox.x1, gBaseline, G_SIZE))
const afterG = gX - gBox.x1 + gBox.x2 + CAP * 0.04
const part2 = setText(serif, 'EHNA', afterG, BASE, CAP, TRACK)
const lineEnd = afterG + part2.width

// Flourish: a tapered swash leaving the foot of the G and running under "EHNA".
const fx0 = gX + gBox.x2 * 0.18
const fy0 = gBaseline + 4
const fx1 = lineEnd + 2
const fy1 = BASE + 12
const flourish = [
  `M${fx0.toFixed(2)} ${fy0.toFixed(2)}`,
  `C${(fx0 + 40).toFixed(2)} ${(fy0 + 16).toFixed(2)} ${(fx1 - 120).toFixed(2)} ${(fy1 + 10).toFixed(2)} ${fx1.toFixed(2)} ${fy1.toFixed(2)}`,
  `C${(fx1 - 118).toFixed(2)} ${(fy1 + 6.5).toFixed(2)} ${(fx0 + 44).toFixed(2)} ${(fy0 + 11).toFixed(2)} ${fx0.toFixed(2)} ${fy0.toFixed(2)}`,
  'Z',
].join(' ')

// Sub-line, tracked wide and centred under the main line. The client asked for the
// signboard's "GOLD SILVER GEMS" to read silver-only (Nov 2026). Tracking shrinks
// so the text always leaves room for a short hairline rule on each side.
const SUBLINE_TEXT = process.env.LOGO_SUBLINE ?? 'SILVER & GOLD POLISH JEWELLERY'
const SUB = 15
const mainWidth = lineEnd - PAD
const MIN_RULE = 34
const ruleGap = 12
const maxSubWidth = mainWidth - 2 * (MIN_RULE + ruleGap)
let subTrack = 0.42
while (subTrack > 0.05 && setText(serifMedium, SUBLINE_TEXT, 0, 0, SUB, subTrack).width > maxSubWidth) subTrack -= 0.01
const subProbe = setText(serifMedium, SUBLINE_TEXT, 0, 0, SUB, subTrack)
const subX = PAD + (mainWidth - subProbe.width) / 2
const SUB_BASE = BASE + 44
const sub = setText(serifMedium, SUBLINE_TEXT, subX, SUB_BASE, SUB, subTrack)

// Hairlines either side of the sub-line, echoing the banner's rule.
const ruleY = SUB_BASE - SUB * 0.33
const rules = [
  `M${PAD} ${ruleY.toFixed(2)} H${(subX - ruleGap).toFixed(2)}`,
  `M${(subX + sub.width + ruleGap).toFixed(2)} ${ruleY.toFixed(2)} H${lineEnd.toFixed(2)}`,
].join(' ')

const W = Math.ceil(lineEnd + PAD)
const H = Math.ceil(SUB_BASE + 10)

function logoSvg({ main, subColor, title }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="t">
  <title id="t">${title.replace(/&/g, "&amp;")}</title>
  <g fill="${main}">
    <path d="${part1.d}"/>
    <path d="${gPath}"/>
    <path d="${part2.d}"/>
    <path d="${flourish}"/>
  </g>
  <path d="${sub.d}" fill="${subColor}"/>
  <path d="${rules}" stroke="${subColor}" stroke-width="1" fill="none" opacity="0.7"/>
</svg>
`
}

const TITLE = 'House of Gehna — Silver & Gold Polish Jewellery'
writeFileSync(join(root, 'public/logo.svg'), logoSvg({ main: LOGO_RED, subColor: SUBLINE, title: TITLE }))
writeFileSync(join(root, 'public/logo-white.svg'), logoSvg({ main: '#FFFFFF', subColor: '#FFFFFF', title: TITLE }))

// Favicon: the swash G, white on brand green.
const FG = 46
const fb = glyphBox(swash, 'G', FG)
const fgX = 32 - (fb.x1 + fb.x2) / 2
const fgY = 32 + (fb.y2 + fb.y1) / 2
const favG = pathData(swash.charToGlyph('G').getPath(fgX, fgY, FG))
writeFileSync(
  join(root, 'public/favicon.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${FAVICON_GREEN}"/><path d="${favG}" fill="#FFFFFF"/></svg>\n`,
)

// Dimensions for <Logo /> (keeps aspect ratio without layout shift).
writeFileSync(
  join(root, 'src/components/logo-dimensions.ts'),
  `// Generated by scripts/build-logo.mjs — update if the logo files are replaced.\nexport const LOGO_WIDTH = ${W}\nexport const LOGO_HEIGHT = ${H}\n`,
)

console.log(`logo ${W}×${H} written to public/logo.svg, public/logo-white.svg, public/favicon.svg`)
