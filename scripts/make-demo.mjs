// Generates DEMO data: supabase/seed.sql + placeholder images in public/demo/.
// Everything produced here is flagged is_demo and removed before launch
// (supabase/scripts/purge-demo.sql + delete public/demo/).
//
//   npm run demo
//
// Images are original line-art placeholders rendered locally with sharp — no hotlinking.

import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const demoDir = join(root, 'public', 'demo')

// ── Catalogue definition ──────────────────────────────────────────────────────
// price/mrp in rupees here; converted to paise in SQL.
const RING_SIZES = ['6', '8', '10', '12', '14']
const CARE_925 =
  'Store in the zip pouch provided to slow tarnish. Keep away from perfume, water and sanitiser. Wipe gently with a soft cloth after wearing.'
const CARE_OXI =
  'Oxidised finish is part of the design — do not polish it off. Store dry in the pouch provided and keep away from moisture and perfume.'

// Buy-back / exchange terms differ per piece (client, Nov 2026). Demo wording only —
// a few products are left blank to show the "ask us" fallback.
const BUYBACK = [
  'Buy-back at 70% of the prevailing silver rate on net silver weight, any time with the original invoice. Exchange against new jewellery at 90% of the silver value.',
  'Exchange within 15 days of delivery for another piece of equal or higher value (unworn, with tags and invoice). Buy-back at 60% of the prevailing silver rate on net weight.',
  'Gold-polish pieces: exchange within 7 days if unworn. Buy-back at 50% of the silver value; polish and labour are not refunded.',
  '',
]

const products = [
  // Rings
  { cat: 'rings', code: 'RNG', name: 'Aranya Leaf Band Ring', price: 1299, mrp: 1899, purity: '925', occ: ['daily-wear', 'office', 'gifting'], gen: ['women'], w: 2.4, finishVariants: false, sizes: RING_SIZES, motif: 'ring', featured: true,
    desc: 'A slim band wrapped in tiny hand-finished leaves, inspired by the Aravalli hills around Udaipur. Light enough to wear every day and stack with other rings.' },
  { cat: 'rings', code: 'RNG', name: 'Solitaire Halo Ring', price: 1899, mrp: 2799, purity: '925', occ: ['party', 'gifting', 'wedding'], gen: ['women'], w: 3.1, sizes: RING_SIZES, motif: 'ring-stone',
    desc: 'A round zircon solitaire framed by a halo of smaller stones on a polished sterling silver band. The ring that gets noticed across the table.' },
  { cat: 'rings', code: 'RNG', name: 'Oxidised Mandala Statement Ring', price: 1499, mrp: 1999, purity: '925', occ: ['festive', 'party'], gen: ['women'], w: 6.8, sizes: ['8', '10', '12'], care: CARE_OXI, motif: 'ring-wide',
    desc: 'A wide, adjustable-look statement ring with an engraved mandala and an oxidised finish that brings out every line. Pairs beautifully with kurtas and sarees.' },
  { cat: 'rings', code: 'RNG', name: 'Twisted Rope Men’s Band', price: 2299, mrp: 2999, purity: '925', occ: ['daily-wear', 'gifting'], gen: ['men'], w: 7.5, sizes: ['16', '18', '20', '22'], motif: 'ring-wide',
    desc: 'A solid sterling silver band with a twisted rope pattern and a comfortable rounded inner edge. Understated, heavy, made to be worn daily.' },

  // Earrings
  { cat: 'earrings', code: 'EAR', name: 'Meenakari Jhumka Earrings', price: 2499, mrp: 3499, purity: '925', occ: ['festive', 'wedding'], gen: ['women'], w: 9.2, care: CARE_OXI, motif: 'jhumka', featured: true,
    finishes: ['oxidised', 'gold-plated'],
    desc: 'Bell-shaped jhumkas with hand-painted meenakari detail and tiny silver beads that move as you do. A festive classic, in two finishes.' },
  { cat: 'earrings', code: 'EAR', name: 'Pearl Drop Chandbali', price: 2799, mrp: 3599, purity: '925', occ: ['wedding', 'festive', 'party'], gen: ['women'], w: 8.4, motif: 'chandbali',
    desc: 'Crescent chandbalis edged with freshwater-style pearls and a cut-work centre. Statement earrings that still feel light.' },
  { cat: 'earrings', code: 'EAR', name: 'Tiny Star Studs', price: 799, mrp: 1199, purity: '925', occ: ['daily-wear', 'office', 'gifting'], gen: ['women', 'kids'], w: 1.1, motif: 'stud',
    desc: 'Minimal five-point star studs with a single sparkling stone. Screw-back closures make them safe for kids and everyday wear.' },
  { cat: 'earrings', code: 'EAR', name: 'Lotus Hoop Earrings', price: 1599, mrp: 2199, purity: '925', occ: ['daily-wear', 'party'], gen: ['women'], w: 4.6, motif: 'hoop',
    finishes: ['silver', 'rose-gold'],
    desc: 'Medium hoops with a small lotus at the base, a nod to the lakes of Udaipur. Hinged closure, easy to put on.' },

  // Pendants
  { cat: 'pendants', code: 'PND', name: 'Peacock Feather Pendant', price: 1699, mrp: 2399, purity: '925', occ: ['festive', 'gifting'], gen: ['women'], w: 3.8, motif: 'pendant', featured: true,
    desc: 'A peacock feather pendant with blue and green stones set into hand-cut silver. Chain sold separately.' },
  { cat: 'pendants', code: 'PND', name: 'Moonstone Teardrop Pendant', price: 1899, mrp: 2499, purity: '925', occ: ['party', 'gifting'], gen: ['women'], w: 3.2, motif: 'pendant',
    desc: 'A softly glowing teardrop moonstone in a fine sterling silver bezel. Calm, elegant, and easy to layer. Chain sold separately.' },
  { cat: 'pendants', code: 'PND', name: 'Om Pendant', price: 999, mrp: 1399, purity: '925', occ: ['daily-wear', 'gifting'], gen: ['unisex'], w: 2.6, motif: 'pendant-round',
    desc: 'A polished round pendant with a raised Om, finished on both sides. Meaningful, minimal, suitable for everyone. Chain sold separately.' },

  // Chains
  { cat: 'chains', code: 'CHN', name: 'Classic Box Chain', price: 1999, mrp: 2699, purity: '925', occ: ['daily-wear', 'office'], gen: ['unisex'], w: 5.5, lengths: ['16 in', '18 in', '20 in'], lengthPrices: [0, 200, 400], motif: 'chain',
    desc: 'A sturdy box chain with a lobster clasp, strong enough for pendants and smart enough to wear alone.' },
  { cat: 'chains', code: 'CHN', name: 'Rope Chain for Men', price: 3999, mrp: 4999, purity: '925', occ: ['daily-wear', 'party'], gen: ['men'], w: 14.0, lengths: ['20 in', '22 in', '24 in'], lengthPrices: [0, 300, 600], motif: 'chain-bold',
    desc: 'A 3 mm diamond-cut rope chain that catches the light from every angle. Weighty, solid and built to last.' },
  { cat: 'chains', code: 'CHN', name: 'Delicate Cable Chain', price: 899, mrp: 1299, purity: '925', occ: ['daily-wear', 'gifting'], gen: ['women', 'kids'], w: 2.1, lengths: ['14 in', '16 in', '18 in'], lengthPrices: [0, 100, 200], motif: 'chain',
    desc: 'A fine cable chain that sits close to the collarbone. The easiest way to wear your favourite pendant.' },

  // Bracelets
  { cat: 'bracelets', code: 'BRC', name: 'Ghungroo Charm Bracelet', price: 2199, mrp: 2999, purity: '925', occ: ['festive', 'gifting'], gen: ['women'], w: 7.0, lengths: ['6.5 in', '7 in'], motif: 'bracelet',
    desc: 'A link bracelet hung with tiny ghungroo charms that chime softly. Traditional sound, modern shape.' },
  { cat: 'bracelets', code: 'BRC', name: 'Infinity Link Bracelet', price: 1599, mrp: 2199, purity: '925', occ: ['daily-wear', 'gifting'], gen: ['women'], w: 4.2, lengths: ['6.5 in', '7 in'], motif: 'bracelet', finishes: ['silver', 'rose-gold'],
    desc: 'Interlocking infinity links on a fine chain with an adjustable extender. A thoughtful gift for someone who stays.' },
  { cat: 'bracelets', code: 'BRC', name: 'Classic Kada for Men', price: 5499, mrp: 6999, purity: '999', occ: ['daily-wear', 'festive'], gen: ['men'], w: 28.0, sizes: ['2.6', '2.8', '2.10'], motif: 'kada',
    desc: 'A solid fine-silver kada with a polished finish and softly rounded edges. Sized in Indian bangle sizes.' },

  // Anklets
  { cat: 'anklets', code: 'ANK', name: 'Traditional Ghungroo Payal (Pair)', price: 3499, mrp: 4499, purity: '925', occ: ['wedding', 'festive'], gen: ['women'], w: 32.0, lengths: ['10 in', '10.5 in', '11 in'], motif: 'anklet', featured: true,
    desc: 'A pair of payals with rows of ghungroo that announce every step. A Rajasthani wedding favourite. Sold as a pair.' },
  { cat: 'anklets', code: 'ANK', name: 'Minimal Bead Anklet', price: 899, mrp: 1299, purity: '925', occ: ['daily-wear'], gen: ['women'], w: 2.8, lengths: ['9.5 in', '10 in'], motif: 'anklet-fine',
    desc: 'A single fine anklet with tiny polished beads. Light, comfortable and made for daily wear. Sold as a single piece.' },
  { cat: 'anklets', code: 'ANK', name: 'Rajasthani Oxidised Payal (Pair)', price: 2999, mrp: 3999, purity: '925', occ: ['festive', 'wedding'], gen: ['women'], w: 26.0, lengths: ['10 in', '11 in'], care: CARE_OXI, motif: 'anklet',
    desc: 'Broad oxidised payals with a traditional floral jaal pattern, finished by hand. Sold as a pair.' },
  { cat: 'anklets', code: 'ANK', name: 'Butterfly Charm Anklet', price: 1099, mrp: 1599, purity: '925', occ: ['daily-wear', 'gifting'], gen: ['women', 'kids'], w: 3.0, lengths: ['8.5 in', '9.5 in', '10 in'], motif: 'anklet-fine',
    desc: 'A dainty anklet with little butterfly charms and an adjustable chain. Sold as a single piece.' },

  // Sets
  { cat: 'sets', code: 'SET', name: 'Kundan-Style Necklace Set', price: 7999, mrp: 10999, purity: '925', occ: ['wedding', 'festive'], gen: ['women'], w: 42.0, motif: 'set', featured: true, finishes: ['gold-plated'],
    desc: 'A gold-plated sterling silver necklace with kundan-style stones and matching earrings. Wedding-ready, without the weight of gold.' },
  { cat: 'sets', code: 'SET', name: 'Temple Coin Necklace Set', price: 8999, mrp: 11999, purity: '925', occ: ['wedding', 'festive'], gen: ['women'], w: 48.0, care: CARE_OXI, motif: 'set', finishes: ['oxidised'],
    desc: 'An oxidised silver necklace of temple coins with deity motifs, paired with matching jhumkas. Heritage design, crafted for celebrations.' },
  { cat: 'sets', code: 'SET', name: 'Pearl Choker Set', price: 5999, mrp: 7999, purity: '925', occ: ['party', 'wedding', 'gifting'], gen: ['women'], w: 30.0, motif: 'set',
    desc: 'A layered pearl choker with sterling silver spacers and matching drop earrings. Effortless for receptions and evening events.' },
]

const REVIEWERS = ['Priya S.', 'Kavita M.', 'Ananya R.', 'Neha J.', 'Ritu K.', 'Sneha P.', 'Pooja T.', 'Meera G.',
  'Rahul V.', 'Arjun D.', 'Divya L.', 'Shalini B.', 'Ishita C.', 'Manish A.', 'Tanvi N.', 'Komal H.']
const REVIEW_TEXT = [
  [5, 'Beautiful finish', 'Looks even better in person. The silver quality is excellent and the packing was neat.'],
  [5, 'Perfect gift', 'Bought it for my sister and she loved it. Came well packed in a pouch and box.'],
  [4, 'Good quality', 'Nice weight and finish. Delivery took one day longer than shown but worth the wait.'],
  [5, 'Wearing it daily', 'Have worn it every day for three weeks and it still shines. Very comfortable.'],
  [4, 'Lovely design', 'The design is exactly like the photos. Slightly smaller than I imagined, but elegant.'],
  [5, 'Trusted store', 'We have bought from the Udaipur showroom for years. Same quality online. Very happy.'],
  [3, 'Nice but small', 'Quality is good but it is quite small. Check the size details before ordering.'],
]

// ── Helpers ───────────────────────────────────────────────────────────────────
const slugify = (s) => s.toLowerCase().replace(/’/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const q = (s) => (s == null ? 'null' : `'${String(s).replace(/'/g, "''")}'`)
const arr = (a) => `array[${a.map(q).join(', ')}]::text[]`
const FINISH_LABEL = { silver: 'Silver', oxidised: 'Oxidised', 'rose-gold': 'Rose Gold Polish', 'gold-plated': 'Gold Polish' }

// Deterministic pseudo-random so re-running produces identical output.
let seed = 42
const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31)

// ── SQL ───────────────────────────────────────────────────────────────────────
function buildSql() {
  const out = []
  out.push(`-- ═══════════════════════════════════════════════════════════════════════════
-- DEMO DATA — generated by scripts/make-demo.mjs. Do not edit by hand.
-- Every row is flagged is_demo (or note = 'DEMO'); purge with
-- supabase/scripts/purge-demo.sql before launch.
-- ═══════════════════════════════════════════════════════════════════════════

begin;
`)
  out.push(`insert into public.pincodes (pincode, rule, eta_text, note) values
  ('313001', 'allow', 'Delivered in 1–2 working days', 'DEMO'),
  ('313002', 'allow', 'Delivered in 1–2 working days', 'DEMO'),
  ('345001', 'deny', null, 'DEMO')
on conflict (pincode) do nothing;
`)

  products.forEach((p, i) => {
    const slug = slugify(p.name)
    p.slug = slug
    const n = String(i + 1).padStart(3, '0')
    const care = p.care ?? CARE_925
    const daysAgo = 90 - i * 3
    out.push(`-- ${p.name}
with prod as (
  insert into public.products (slug, name, description, category_id, metal, purity, occasions, genders, care_text,
    buyback_policy, weight_g, mrp_paise, price_paise, is_active, is_featured, published_at, is_demo)
  select ${q(slug)}, ${q(p.name)}, ${q(p.desc)}, c.id, 'silver', ${q(p.purity)}, ${arr(p.occ)}, ${arr(p.gen)}, ${q(care)},
    ${q(p.finishes?.includes('gold-plated') ? BUYBACK[2] : BUYBACK[i % 4 === 3 ? 3 : i % 2])}, ${p.w}, ${p.mrp * 100}, ${p.price * 100}, true, ${p.featured ? 'true' : 'false'}, now() - interval '${daysAgo} days', true
  from public.categories c where c.slug = ${q(p.cat)}
  returning id
)`)
    // Variants
    const variants = []
    const base = `HOG-${p.code}-${n}`
    if (p.sizes) {
      p.sizes.forEach((s, k) => variants.push({ sku: `${base}-S${s.replace(/\./g, '')}`, size: s, stock: [3, 6, 0, 4, 2][k % 5] }))
    } else if (p.lengths) {
      p.lengths.forEach((l, k) =>
        variants.push({
          sku: `${base}-L${l.replace(/[^0-9]/g, '')}`,
          length: l,
          stock: [5, 4, 2][k % 3],
          price: p.lengthPrices ? p.price + p.lengthPrices[k] : null,
          mrp: p.lengthPrices ? p.mrp + p.lengthPrices[k] : null,
        }),
      )
    } else if (p.finishes && p.finishes.length > 1) {
      p.finishes.forEach((f, k) => variants.push({ sku: `${base}-${f.toUpperCase().replace(/-/g, '')}`, finish: f, stock: [4, 2][k % 2] }))
    } else {
      variants.push({ sku: base, finish: p.finishes?.[0] ?? null, stock: i === 6 ? 0 : 5 })
    }
    // One fully sold-out product to exercise the in-stock filter.
    if (slug === 'tiny-star-studs') variants.forEach((v) => (v.stock = 0))

    const vRows = variants.map(
      (v, k) =>
        `(${q(v.sku)}, ${q(v.size ?? null)}, ${q(v.length ?? null)}, ${q(v.finish ? FINISH_LABEL[v.finish] : null)}, ${v.mrp ? v.mrp * 100 : 'null::bigint'}, ${v.price ? v.price * 100 : 'null::bigint'}, ${v.stock}, ${k})`,
    )
    out.push(`, vars as (
  insert into public.product_variants (product_id, sku, size, length, finish, mrp_paise, price_paise, stock, sort_order)
  select prod.id, v.* from prod, (values
    ${vRows.join(',\n    ')}
  ) as v(sku, size, length, finish, mrp_paise, price_paise, stock, sort_order)
  returning 1
)
insert into public.product_images (product_id, path, alt, width, height, sort_order)
select prod.id, i.path, i.alt, 800, 1000, i.sort_order from prod, (values
    ('/demo/products/${slug}-1.webp', ${q(p.name)}, 0),
    ('/demo/products/${slug}-2.webp', ${q(p.name + ' — alternate view')}, 1)
) as i(path, alt, sort_order);
`)
  })

  // Reviews: approved on ~2/3 of products, plus two pending for moderation testing.
  out.push(`-- Demo reviews (user_id null, is_demo true)
insert into public.reviews (product_id, rating, title, body, author_name, status, is_demo, created_at)
select p.id, r.rating, r.title, r.body, r.author, r.status, true, now() - (r.days || ' days')::interval
from (values`)
  const rows = []
  products.forEach((p, i) => {
    if (i % 3 === 2) return
    const count = 2 + Math.floor(rand() * 5)
    for (let k = 0; k < count; k++) {
      const [rating, title, body] = REVIEW_TEXT[Math.floor(rand() * REVIEW_TEXT.length)]
      const author = REVIEWERS[Math.floor(rand() * REVIEWERS.length)]
      rows.push(`  (${q(p.slug)}, ${rating}, ${q(title)}, ${q(body)}, ${q(author)}, 'approved', ${1 + Math.floor(rand() * 60)})`)
    }
  })
  rows.push(`  (${q(products[0].slug)}, 5, 'Pending review example', 'This review is waiting for admin approval.', 'Test User', 'pending', 1)`)
  rows.push(`  (${q(products[4].slug)}, 2, 'Pending review example', 'Arrived late. (Demo review to test moderation.)', 'Test User', 'pending', 1)`)
  out.push(rows.join(',\n'))
  out.push(`) as r(slug, rating, title, body, author, status, days)
join public.products p on p.slug = r.slug;

-- Demo popularity so "Popular" sorting has something to show.
update public.products set popularity_score = (abs(hashtext(slug)) % 40) where is_demo;

commit;
`)
  return out.join('\n')
}

// ── Placeholder images ────────────────────────────────────────────────────────
const BG = [
  ['#FAF8F4', '#EFEBE3'],
  ['#F4F5F3', '#E4E7E2'],
  ['#F8F5F2', '#ECE4DE'],
  ['#F3F4F6', '#E2E5EA'],
]

const metalDefs = `
  <defs>
    <linearGradient id="m" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FDFDFD"/>
      <stop offset="0.45" stop-color="#A4AAB3"/>
      <stop offset="0.7" stop-color="#E6E9EC"/>
      <stop offset="1" stop-color="#848B94"/>
    </linearGradient>
    <radialGradient id="g" cx="0.35" cy="0.35" r="0.7">
      <stop offset="0" stop-color="#FFFFFF"/>
      <stop offset="1" stop-color="#C9D3DC"/>
    </radialGradient>
  </defs>`

const S = 'stroke="url(#m)" fill="none" stroke-linecap="round" stroke-linejoin="round"'
const O = 'stroke="#7E858E" stroke-opacity="0.35" fill="none"'

function gem(x, y, r, color = 'url(#g)') {
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="#8A9099" stroke-width="2"/>`
}

const MOTIFS = {
  ring: () => `<ellipse cx="400" cy="560" rx="170" ry="70" ${S} stroke-width="26"/><ellipse cx="400" cy="560" rx="170" ry="70" ${O} stroke-width="2"/>
    ${[...Array(9)].map((_, k) => `<path d="M${270 + k * 32} 505 q12 -22 24 0" ${S} stroke-width="8"/>`).join('')}`,
  'ring-stone': () => `<ellipse cx="400" cy="590" rx="160" ry="66" ${S} stroke-width="22"/>
    ${[...Array(10)].map((_, k) => { const a = (k / 10) * Math.PI * 2; return gem(400 + Math.cos(a) * 62, 470 + Math.sin(a) * 62, 12) }).join('')}
    ${gem(400, 470, 44)}`,
  'ring-wide': () => `<ellipse cx="400" cy="560" rx="175" ry="78" ${S} stroke-width="64"/><ellipse cx="400" cy="560" rx="175" ry="78" ${O} stroke-width="2"/>
    ${[...Array(7)].map((_, k) => `<path d="M${275 + k * 42} 498 l14 24 l14 -24" ${O} stroke-width="3"/>`).join('')}`,
  jhumka: () => [290, 510].map((x) => `
    ${gem(x, 300, 26)}<path d="M${x} 326 v40" ${S} stroke-width="6"/>
    <path d="M${x - 70} 470 Q${x - 60} 370 ${x} 366 Q${x + 60} 370 ${x + 70} 470 Z" fill="url(#m)" stroke="#8A9099" stroke-width="2"/>
    ${[...Array(7)].map((_, k) => gem(x - 60 + k * 20, 488, 7)).join('')}`).join(''),
  chandbali: () => [290, 510].map((x) => `
    ${gem(x, 300, 20)}
    <path d="M${x - 90} 400 A90 90 0 0 0 ${x + 90} 400" ${S} stroke-width="30"/>
    ${[...Array(9)].map((_, k) => { const a = Math.PI * (k / 8); return gem(x - Math.cos(a) * 105, 400 + Math.sin(a) * 105, 11, '#F7F3EC') }).join('')}`).join(''),
  stud: () => [330, 470].map((x) => {
    const pts = [...Array(10)].map((_, k) => { const r = k % 2 ? 26 : 60; const a = -Math.PI / 2 + (k * Math.PI) / 5; return `${x + Math.cos(a) * r},${500 + Math.sin(a) * r}` }).join(' ')
    return `<polygon points="${pts}" fill="url(#m)" stroke="#8A9099" stroke-width="2"/>${gem(x, 500, 14)}`
  }).join(''),
  hoop: () => [320, 480].map((x) => `<circle cx="${x}" cy="480" r="110" ${S} stroke-width="18"/>
    <path d="M${x - 22} 600 q22 -40 44 0 q-22 18 -44 0" fill="url(#m)" stroke="#8A9099" stroke-width="2"/>`).join(''),
  pendant: () => `<path d="M220 180 Q400 470 580 180" ${S} stroke-width="6"/>
    <path d="M400 420 C330 500 330 600 400 640 C470 600 470 500 400 420 Z" fill="url(#m)" stroke="#8A9099" stroke-width="2"/>${gem(400, 560, 34)}`,
  'pendant-round': () => `<path d="M220 180 Q400 440 580 180" ${S} stroke-width="6"/>
    <circle cx="400" cy="520" r="96" fill="url(#m)" stroke="#8A9099" stroke-width="2"/><circle cx="400" cy="520" r="72" ${O} stroke-width="3"/>`,
  chain: () => `${[...Array(23)].map((_, k) => { const t = k / 22; const x = 180 + t * 440; const y = 200 + Math.sin(t * Math.PI) * 420; return `<ellipse cx="${x}" cy="${y}" rx="15" ry="9" transform="rotate(${-60 + t * 120} ${x} ${y})" ${S} stroke-width="5"/>` }).join('')}`,
  'chain-bold': () => `${[...Array(17)].map((_, k) => { const t = k / 16; const x = 190 + t * 420; const y = 210 + Math.sin(t * Math.PI) * 400; return `<ellipse cx="${x}" cy="${y}" rx="24" ry="14" transform="rotate(${-55 + t * 110} ${x} ${y})" ${S} stroke-width="9"/>` }).join('')}`,
  bracelet: () => `<ellipse cx="400" cy="480" rx="200" ry="120" ${S} stroke-width="10"/>
    ${[...Array(7)].map((_, k) => { const a = 0.35 + (k / 6) * (Math.PI - 0.7); const x = 400 + Math.cos(a) * 200; const y = 480 + Math.sin(a) * 120; return `<path d="M${x} ${y} v24" ${S} stroke-width="4"/>${gem(x, y + 38, 14)}` }).join('')}`,
  kada: () => `<ellipse cx="400" cy="500" rx="190" ry="150" ${S} stroke-width="46"/><ellipse cx="400" cy="500" rx="190" ry="150" ${O} stroke-width="2"/>`,
  anklet: () => `<path d="M170 380 Q400 700 630 380" ${S} stroke-width="22"/>
    ${[...Array(11)].map((_, k) => { const t = 0.08 + (k / 10) * 0.84; const x = 170 + t * 460; const y = 380 + 4 * t * (1 - t) * 160 * 1.0 + 12; return `<path d="M${x} ${y} v18" ${S} stroke-width="3"/>${gem(x, y + 30, 11)}` }).join('')}`,
  'anklet-fine': () => `<path d="M170 400 Q400 680 630 400" ${S} stroke-width="5"/>
    ${[...Array(15)].map((_, k) => { const t = k / 14; const x = 170 + t * 460; const y = 400 + 4 * t * (1 - t) * 140; return gem(x, y, 7) }).join('')}`,
  set: () => `<path d="M180 220 Q400 640 620 220" ${S} stroke-width="16"/>
    ${[...Array(9)].map((_, k) => { const t = 0.15 + (k / 8) * 0.7; const x = 180 + t * 440; const y = 220 + 4 * t * (1 - t) * 210; return `<path d="M${x} ${y} v26" ${S} stroke-width="4"/>${gem(x, y + 44, k === 4 ? 26 : 15)}` }).join('')}
    ${[150, 650].map((x) => `${gem(x, 700, 16)}<path d="M${x} 716 v30" ${S} stroke-width="4"/>${gem(x, 770, 22)}`).join('')}`,
}

function productSvg(motif, variant) {
  const [a, b] = BG[(motif.length + variant) % BG.length]
  const transform =
    variant === 2
      ? 'translate(400 500) scale(1.45) rotate(-12) translate(-400 -480)'
      : 'translate(400 480) scale(1.2) translate(-400 -480)'
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000" viewBox="0 0 800 1000">
  ${metalDefs}
  <defs><radialGradient id="bg" cx="0.5" cy="0.42" r="0.75"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></radialGradient></defs>
  <rect width="800" height="1000" fill="url(#bg)"/>
  <ellipse cx="400" cy="860" rx="260" ry="26" fill="#000" opacity="0.04"/>
  <g transform="${transform}">${MOTIFS[motif]()}</g>
  <text x="772" y="972" text-anchor="end" font-family="Helvetica, Arial, sans-serif" font-size="18" letter-spacing="3" fill="#9A9A96">DEMO</text>
</svg>`
}

function bannerSvg(w, h, title) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  ${metalDefs}
  <defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F6F4EF"/><stop offset="1" stop-color="#E6E9E4"/></linearGradient></defs>
  <rect width="${w}" height="${h}" fill="url(#bg)"/>
  <g transform="translate(${w * 0.62} ${h * 0.08}) scale(${(h * 0.84) / 1000})">${MOTIFS.set()}</g>
  <text x="${w - 24}" y="${h - 22}" text-anchor="end" font-family="Helvetica, Arial, sans-serif" font-size="16" letter-spacing="3" fill="#9A9A96">DEMO · ${title}</text>
</svg>`
}

async function writeWebp(svg, file, quality = 78) {
  await mkdir(dirname(file), { recursive: true })
  await sharp(Buffer.from(svg)).webp({ quality, effort: 6 }).toFile(file)
}

async function main() {
  const sql = buildSql()
  await writeFile(join(root, 'supabase', 'seed.sql'), sql)

  for (const p of products) {
    await writeWebp(productSvg(p.motif, 1), join(demoDir, 'products', `${p.slug}-1.webp`))
    await writeWebp(productSvg(p.motif, 2), join(demoDir, 'products', `${p.slug}-2.webp`))
  }
  const catMotif = { rings: 'ring-stone', earrings: 'jhumka', pendants: 'pendant', chains: 'chain', bracelets: 'bracelet', anklets: 'anklet', sets: 'set' }
  for (const [slug, motif] of Object.entries(catMotif)) {
    await writeWebp(productSvg(motif, 1), join(demoDir, 'categories', `${slug}.webp`))
  }
  await writeWebp(bannerSvg(1600, 640, 'HOME BANNER'), join(demoDir, 'banners', 'home-desktop.webp'))
  await writeWebp(bannerSvg(800, 1000, 'HOME BANNER'), join(demoDir, 'banners', 'home-mobile.webp'))
  await writeWebp(bannerSvg(1600, 400, 'SILVER COLLECTION'), join(demoDir, 'banners', 'silver-collection.webp'))

  console.log(`Wrote supabase/seed.sql (${products.length} products) and ${products.length * 2 + 10} images in public/demo/`)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
