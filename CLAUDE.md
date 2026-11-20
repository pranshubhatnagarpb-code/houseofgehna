# House of Gehna — E-commerce Website

Custom online store for **House of Gehna**, a gold & silver jewellery showroom in Udaipur, Rajasthan.
Built by a freelance developer for a non-technical jeweller. **The admin panel must stay extremely simple.**

This file is the source of truth for scope, architecture and conventions. Update it when a decision changes.
Open items are tracked in §16 "Pending from client / CA". Until they are answered, everything they touch must be **configurable**, not hard-coded.

---

## 1. Business facts (use verbatim)

| Field | Value |
|---|---|
| Name | House of Gehna |
| Address | 431 B, Bhopalpura Main Rd, Near Lotus Showroom, Ashok Nagar, Udaipur, Rajasthan 313001 |
| Phone | 99509 16244 (display `+91 99509 16244`, link `tel:+919950916244`) |
| Tagline | Sparkle with Elegance and Style |
| Showroom line | Exclusive Showroom for Silver & Gold Polish Jewellery |
| Logo subline | Silver & Gold Polish Jewellery (client, Nov 2026 — replaces the signboard's "Gold Silver Gems") |
| Google rating | 4.9 ★ from 83 reviews — trust badge on Home and About (values editable in settings) |
| Instagram | https://www.instagram.com/house_of_gehna_udaipur/ (81.4k followers, 1,615 posts — editable setting) |
| State / GST state code | Rajasthan / 08 |
| GSTIN | 08AVLPJ7937R1ZH (checksum valid; proprietorship) |
| Legal name (proprietor) | Pawan Jain — invoices/terms show "Pawan Jain, trading as House of Gehna" |
| Showroom hours | Monday to Saturday, 12 pm – 8 pm · Sunday closed (setting `showroom_hours`) |
| Grievance officer | Pawan Jain, +91 99291 22529 (email not given) |
| Store email | hgehnajewellers@gmail.com — shown on site, receives new-order alerts; also the owner's admin login |
| Established | 2021, family-run, founded by the owner's father (About copy supplied by client) |

**Goal:** sell online, delivery restricted to Rajasthan. The shop sells **silver and gold-polish silver** jewellery only (client, Nov 2026). Other metals stay possible via admin `metal` values, but no copy should promise gold or gems.

---

## 2. Scope

### In scope (complete list — do not add features beyond this)

**Storefront**
- Home, collection pages (Rings, Earrings, Pendants, Chains, Bracelets, Anklets, Sets, plus a Silver collection), product page, search, wishlist, cart drawer, checkout, order confirmation, My Orders, About, Contact, policy pages (Shipping, Returns, Privacy, Terms).
- Filters: category, price range, purity, occasion, gender, discount, in-stock. Multi-select, active chips, clear-all. Desktop sidebar / mobile bottom sheet. Filter state lives in the URL query string.
- Sort: popularity, price low→high, price high→low, newest, discount.
- Variants (size, length, colour/finish), each with its own stock and optional price override.
- Product page: gallery, rating summary, reviews list, accordions (Description, Purity, Weight, Care, **Buy-back**).
- **Buy-back only — no returns, no exchanges** (client, Nov 2026). Buy-back terms are **per product** (every piece differs). `products.buyback_policy` is shown on the product page (empty → "call us" fallback) and snapshotted onto `order_items` at order time. The Returns & Buy-back page covers buy-back, no returns/exchanges, and the **damaged product correction policy: report within 6 hours of delivery with a continuous, uninterrupted unboxing video**.
- Wishlist: guests via localStorage; merged into the account on login.
- Ratings on cards + product page; verified-buyer reviews, published only after admin approval.
- Pincode checker on product page and cart (Rajasthan only) with estimated delivery text.
- Auth: guest checkout; optional account via email magic link or Google.
- Guest order access via a private token link (confirmation page + invoice).

**Payments:** Razorpay (test mode first). No COD. Refunds are done manually in the Razorpay dashboard; admin then marks the order **refunded**.

**Emails (Phase 4, small module):** via Resend from a Supabase Edge Function — order confirmation to the customer and new-order alert to the owner, sent once when an order becomes paid.

**GST invoice:** auto-generated PDF per paid order, downloadable by customer and admin.

**Admin panel:** login-protected (email + password); dashboard; products CRUD with variants, multi-image upload and **inline stock editing in the products table**; categories & filter options; review moderation; orders with status, courier & tracking, refunded flag; invoice download; pincode list; store settings.

**SEO:** titles, meta descriptions, Open Graph / link previews (Netlify Edge Function), sitemap, robots, Product structured data. Non-production deploys and pre-launch production are **noindex**.

**Operational:** 24-hour auto-cancellation of unpaid orders; legal footer (grievance officer etc.); demo-data flag + purge script.

### Out of scope (quoted separately if requested)
Coupons, multi-state shipping, Shiprocket/courier APIs, COD, blog, multi-language, mobile app, weight-based / live silver-rate pricing, automated refunds via API, a separate bulk stock screen.
**Deferred:** guest-to-account order merging (guest orders stay accessible via their token link; do not build `claim_guest_orders` yet).

---

## 3. Tech stack

- **Frontend:** Vite 8 + React 19 + TypeScript 6 (`strict`, `noUncheckedIndexedAccess`) + Tailwind CSS 4 + shadcn/ui (`radix-ui`), React Router 8 (`react-router`, lazy routes), TanStack Query 5, Zod 4.
- **Forms/validation:** react-hook-form + zod. Zod schemas in `shared/` are reused by Edge Functions.
- **Backend:** Supabase (Postgres, Auth, Storage, RLS), region `ap-south-1` (Mumbai). Supabase handles **all** data and auth.
- **Server code with secrets:** Supabase Edge Functions (Deno) — Razorpay, webhook, invoice, emails.
- **Hosting:** **Netlify** (paid plan with limited monthly credits — keep builds, deploys and function invocations lean). Static SPA + one Netlify Edge Function for link previews/SEO meta and the sitemap. **No Netlify Forms, Identity, Blobs or database.**
- **PDF:** `pdf-lib` in an Edge Function with an embedded Unicode font (standard PDF fonts have no ₹ glyph).
- **Email:** Resend (API key only in Supabase secrets).
- **Tests:** Vitest for pure logic (`npm test`); RLS + behaviour SQL tests (`npm run test:db` runs all migrations + seed + `supabase/tests/*.test.sql` in PGlite with `supabase/tests/supabase-shim.sql` — no Docker needed; the same test file runs against a real database with psql).
- **Package manager:** npm (lockfile committed). Node 22 on Netlify.

---

## 4. Repository layout

```
/
├── CLAUDE.md, README.md, netlify.toml, .env.example
├── reference/                 # brand reference images (not shipped)
├── public/
│   ├── logo.svg, logo-white.svg, favicon.svg
│   └── demo/                  # generated placeholder product images (DEMO ONLY, deleted before launch)
├── scripts/                   # build helpers: write-robots, logo generation, placeholder images
├── shared/                    # pure TS used by BOTH frontend and Edge Functions — no DOM/Node APIs
│   ├── gst.ts, pincode.ts, money.ts, order-status.ts, schemas.ts
├── src/
│   ├── app/                   # router, providers, layouts
│   ├── components/ui/         # shadcn components
│   ├── components/            # Logo, AnnouncementBar, Header, Footer, ProductCard, Price…
│   ├── features/{catalog,cart,wishlist,checkout,account,reviews,admin}/
│   ├── lib/                   # supabase client, env, query keys, image helpers, seo
│   └── styles/tokens.css
├── supabase/
│   ├── config.toml
│   ├── migrations/            # schema, RLS, functions, triggers, cron
│   ├── seed.sql               # demo data (is_demo = true)
│   ├── scripts/purge-demo.sql
│   ├── tests/                 # RLS assertions
│   └── functions/{create-order,verify-payment,razorpay-webhook,generate-invoice,get-invoice,send-order-emails}/
└── netlify/edge-functions/    # link-preview meta injection, sitemap.xml (public anon key only)
```

---

## 5. Design system

**Feel:** clean, premium, mobile-first, restrained. GIVA's silver collection is a *structural* reference only — never reuse GIVA images, copy, icons or branding.

### Colour tokens
**Brand green chosen by the owner (Nov 2026): the banner-matched green** (former Option A). Values live in `:root` in `src/styles/tokens.css`; the swatch page and preview switch were removed.

| Token | Value |
|---|---|
| `--brand` | `#33412B` |
| `--brand-deep` | `#212D17` |
| `--brand-hover` | `#3B4A36` |
| `--brand-tint` | `#EFF0EE` |
| `--brand-tint-2` | `#E0E2DF` |

Fixed tokens: `--logo-red #A3262A` (provisional, **logo and sale badges only**; signboard photo is sepia-filtered, raw sample `#823628`), `--ink #1A1A1A`, `--ink-muted #6B6B6B`, `--line #E7E7E4`, `--paper #FFFFFF`, `--ivory #FAF8F4`. Tokens live in `src/styles/tokens.css`; shadcn semantic tokens map onto them. Rating chips use brand green with a white star. Tokens are CSS variables mapped into Tailwind/shadcn; **no raw hex in components**.

**Surfaces:** white header; **green announcement bar**; **green footer** (white logo); white page backgrounds; green for buttons and accents.

### Typography
- Headings: **Cormorant Garamond** (300–600), uppercase headings spaced `tracking-[0.18em]`.
- Body/UI: **Inter** (400/500/600). Accent italic: Cormorant Garamond italic.
- Self-hosted via `@fontsource`, `font-display: swap`, Latin subset.

### Logo
- Recreation of the signboard wordmark: "HOUSE OF GEHNA" in a high-contrast serif with a **decorative swash G**, "SILVER & GOLD POLISH JEWELLERY" spaced beneath (`LOGO_SUBLINE` env overrides the text for `npm run logo`). Outlined SVG paths (no `<text>`), generated by `scripts/build-logo.mjs` (`npm run logo`) from Cormorant Garamond outlines (swash G = 700 italic) plus a drawn flourish.
- `/public/logo.svg` (red on white) and `/public/logo-white.svg` (white on green).
- Rendered only via `src/components/Logo.tsx`. Replacing with a vectorised logo = replace the two SVG files.

### Layout and components
- Product grid 2 cols mobile, 3 md, 4 lg+. Container max 1320px; 16px gutter on mobile.
- **Announcement bar:** green, rotating messages (setting).
- **Header (white, sticky):** logo, category nav (desktop inline, mobile slide-out), search, wishlist (count), account, cart (count).
- **Collection page:** banner, breadcrumb, count, sort, filters (sidebar / bottom sheet with sticky "Show N results"), active chips + clear-all, grid, "Load more".
- **Product card:** 4:5 image, hover swap (desktop), sale badge (logo red), rating chip, wishlist heart, 2-line name, price + struck MRP + % off, quick add (variant picker if >1 variant).
- **Product page:** gallery (swipe mobile, thumbs desktop), title, rating, price block, variant selectors (OOS disabled), pincode checker, add to cart + wishlist, sticky mobile CTA bar, accordions, reviews, related products.
- **Cart drawer:** right sheet; qty steppers capped at stock; pincode checker; subtotal; checkout CTA.
- **Footer (green):** white logo, address, phone, map link, Instagram, policies, grievance officer.
- Motion 150–250ms; respects `prefers-reduced-motion`. Icons: lucide-react (lucide dropped brand icons, so `src/components/icons/InstagramIcon.tsx` is hand-drawn in lucide style).

---

## 6. Data model (Supabase / Postgres)

Conventions: `uuid` PKs, `created_at`/`updated_at`, **money in integer paise (`bigint`)**, lowercase unique slugs, `is_active` instead of deleting rows referenced by orders, `is_demo boolean` on seeded catalogue/review rows.

### Pricing
Fixed prices only: each product has **MRP** and **selling price**; a variant may override either (null = inherit). No weight/rate-based pricing. Prices are GST-inclusive. Shipping is free (built into price); a flat fee setting exists with default 0.

### Catalogue
- **categories** — `slug, name, description, banner_path, sort_order, is_active`.
- **filter_options** — `group ('metal'|'purity'|'occasion'|'gender'|'finish'), value, label, sort_order, is_active`.
- **products** — `slug, name, description, category_id, metal, purity, occasions text[], genders text[], care_text, buyback_policy, weight_g, mrp_paise, price_paise (≤ mrp), hsn_code default '7113', gst_rate default 3.00, country_of_origin default 'India', is_active, is_featured, popularity_score, rating_avg, rating_count, search_vector (generated), published_at, is_demo`.
- **product_variants** — `product_id, sku unique, size, length, finish, mrp_paise null, price_paise null, stock ≥ 0, weight_g null, sort_order, is_active`. Every product has ≥1 variant.
- **product_images** — `product_id, path, alt, sort_order, variant_id null`. `path` is a storage object path in `product-images`, or a site-relative `/demo/...` path for seed data.
- View **product_listing** — effective min price/MRP across active variants, discount %, in-stock flag, primary + hover image; used by the filter RPC.
- `/collections/:slug` resolves to a category slug or a metal value (`silver`); `/collections/all`.
- **`list_products()` RPC** (security invoker, so RLS applies) serves collections, search, home rails and related products: filters/sort/paging + `total_count`. Price buckets and sort keys are mirrored in `shared/catalog.ts` (URL ↔ filter state); keep both in sync. Tested in `supabase/tests/catalogue.test.sql`.
- Policy page text lives in `store_settings.policy_*` (markdown, drafts seeded by migration with `[TO CONFIRM]`), rendered by `src/components/Markdown.tsx` (no raw HTML).
- Discount % = `round((mrp − price) / mrp × 100)`; filter buckets 10/20/30/50%+.
- Popularity = units sold in paid orders (trigger) + featured boost.

### Customers
- **profiles** — `id = auth.users.id, full_name, phone`.
- **wishlist_items** — PK `(user_id, product_id)`.
- **reviews** — `product_id, user_id, rating 1–5, title, body, status ('pending'|'approved'|'rejected'), author_name, is_demo`. Unique `(user_id, product_id)`. Trigger syncs product rating from **approved** reviews. Insert allowed only for verified buyers (delivered order item for that product); status forced to `pending`.

### Orders and payments
- **orders** — `order_number (HOG-YYNNNNN), user_id null, email, phone, customer_name, shipping_address jsonb (state='Rajasthan'), buyer_gstin null, buyer_legal_name null, status ('placed'|'paid'|'packed'|'shipped'|'delivered'|'cancelled'), payment_status ('pending'|'paid'|'failed'|'refunded'), subtotal_paise, shipping_paise, total_paise, razorpay_order_id unique, razorpay_payment_id unique, paid_at, refunded_at, refund_note, courier_name, tracking_number, tracking_url, admin_note, access_token, stock_issue, emails_sent_at`.
- **order_items** — snapshot: `product_id, variant_id, product_name, variant_label, sku, buyback_policy, qty, unit_price_paise, unit_mrp_paise, line_total_paise, hsn_code, gst_rate, taxable_paise, cgst_paise, sgst_paise`.
- **order_status_events** — audit trail.
- **payment_events** — webhook idempotency (`event_id` unique).
- **tax_documents** — `document_type ('invoice'|'credit_note'), order_id, document_number unique, financial_year, reference_document_id null (credit note → invoice), issued_at, pdf_path, totals jsonb`. Unique `(order_id) where document_type = 'invoice'`. **Credit notes are not built yet**; the schema supports them.
- **document_counters** — `(document_type, financial_year) pk, last_number`; allocation via `next_document_number()` (row lock, gap-free).

### Operations
- **pincodes** — `pincode pk, rule ('allow'|'deny'), eta_text, note`; check constraint keeps allow entries within 301001–345999.
- **settings** — single row (`id = 1`): store & legal name, GSTIN, address, state code, invoice prefix, credit-note prefix, `gst_rounding ('line'|'invoice')`, `collect_buyer_gstin`, shipping flat fee (default 0) + shipping HSN/SAC + shipping GST rate, default ETA text, announcement messages, Google rating/count/URL, Instagram URL/followers text, contact email, owner notification email, grievance officer name/email/phone, policy markdown. Public fields exposed via view **public_settings**.
- **admin_users** — `user_id pk, role ('developer'|'owner'|'staff')`. `is_admin()` / `is_owner()` (owner or developer) / `is_developer()` security definer helpers.
- **Catalogue upload is developer-only (commercial: product uploads are billed to the client at ₹1,000 per slot of 10).** Only `developer` (SynioAI) can insert/delete/publish products and variants, and write `product_images` / the `product-images` bucket. Owner/staff may update only: products `price_paise, mrp_paise, is_featured, description, care_text, buyback_policy`; variants `stock, price_paise, mrp_paise` (trigger `guard_catalogue_update`). Owner manages owner/staff admins but can never create, change or remove a developer. Tested in `supabase/tests/roles.test.sql`. The admin UI must hide add/delete/publish/photo controls for non-developers.

### Storage buckets
`product-images` (public read, admin write) · `site` (public read, admin write) · `invoices` (private; access only via `get-invoice` signed URLs, 5-minute expiry).

---

## 7. Row-level security (enabled on every table, deny by default)

| Table | anon | customer | admin |
|---|---|---|---|
| categories, filter_options, products, variants, images | read active | read active | full |
| reviews | read approved | read approved + own; insert own if verified buyer | full |
| wishlist_items | — | CRUD own | read |
| profiles | — | read/update own | read |
| orders, order_items, order_status_events | — (token RPC) | **read own only** | read; updates only via `admin_*` RPCs |
| pincodes | read | read | full |
| settings | via `public_settings` view | same | full (owner) |
| payment_events, tax_documents, document_counters | — | — | read; writes via service role / definer functions |
| admin_users | — | read own row | owner manages |

- Orders are created **only by Edge Functions** (service role).
- Guests: `get_order_by_token(order_number, token)` (security definer).
- Admin order changes: `admin_update_order_status()`, `admin_set_tracking()`, `admin_mark_refunded()` — validate, audit, never touch money columns.

---

## 8. Core flows

### Pincode (`shared/pincode.ts`, mirrored by SQL `is_serviceable()`)
6 digits → must be 301001–345999 (allow entries cannot override) → deny list blocks → otherwise serviceable. ETA = pincode `eta_text` ?? settings default. Checkout state is locked to Rajasthan; `create-order` re-checks pincode + state server-side.

### Cart, wishlist, pincode (Phase 3)
localStorage `hog-cart-v1` `{variantId, qty}[]` (max 10/line, capped at stock); prices/stock re-fetched from the DB every time the drawer opens, missing/hidden variants dropped, quantities clamped to live stock. Wishlist `hog-wishlist-v1` (product ids). Last pincode `hog-pincode-v1`, reused by checkout. Pincode checker reads the `pincodes` row and applies `shared/pincode.ts` (same rules as the server). Stores built on `src/lib/local-store.ts` (cross-tab, survives blocked storage).

### Checkout (single page)
Contact → address (pincode first) → review & pay. Optional buyer GSTIN field shown only when `collect_buyer_gstin` is on.

### Razorpay
1. `create-order`: validate → pincode/state → prices & stock from DB → GST snapshot → insert order (`placed`/`pending`) → Razorpay order (`receipt = order_number`) → return `{orderNumber, razorpayOrderId, amount, keyId, accessToken}`.
2. Frontend opens Razorpay Checkout (script lazy-loaded on checkout only).
3. `verify-payment`: HMAC-SHA256(`order_id|payment_id`, KEY_SECRET), constant-time compare → `mark_order_paid()`.
4. `razorpay-webhook`: verify signature over raw body → insert `payment_events` (duplicate `event_id` = no-op, 200) → `payment.captured`/`order.paid` → `mark_order_paid()`; `payment.failed` → `payment_status='failed'`.
5. `mark_order_paid()` is idempotent and transactional: paid fields → decrement stock (`stock_issue` if short) → popularity → allocate invoice number. Then invoice PDF + emails (both retryable from admin).
6. Unpaid `placed` orders older than 24h → `cancelled` by `pg_cron` (`cancel_stale_orders()`). Stock is only decremented on payment.
7. Refunds: manual in Razorpay dashboard → admin "Mark as refunded" (`payment_status='refunded'`, status `cancelled`, `refunded_at`, note).
8. Confirmation page polls until `paid`; the frontend never decides payment state.

### Implementation notes (Phases 4–6, Nov 2026)
- Edge Functions import `shared/*.ts` directly (relative paths, `.ts` extensions). `supabase/functions/deno.json` is the import map (`zod`, `@supabase/supabase-js`, `pdf-lib`, `@pdf-lib/fontkit` pinned) with `nodeModulesDir: none`; type-check with `npx -y deno@2 check --config supabase/functions/deno.json supabase/functions/*/index.ts`.
- All functions have `verify_jwt = false` (guests call with the publishable key, which is not a JWT); each function authorises the caller itself: order token, own signed-in order, or `admin_users` role.
- `create_pending_order(order jsonb, items jsonb)` (service role only) inserts order + lines atomically and re-checks that lines sum to the subtotal; `set_razorpay_order()` attaches the Razorpay id. Tested in `supabase/tests/orders.test.sql`.
- Order lines/GST are built by `shared/order-lines.ts` from live DB rows (unit-tested); Razorpay HMAC checks in `shared/razorpay.ts` (Web Crypto, RFC 4231 vector tested).
- After payment (`verify-payment` or webhook, whichever first): `mark_order_paid()` → `afterPaid()` = invoice PDF then emails, each independent and retryable from admin.
- Invoice PDF: `shared/invoice-pdf.ts` (pdf-lib) with subset Noto Sans (OFL, Latin + ₹) embedded as base64 in `shared/invoice-fonts.ts`; prints each item's buy-back terms snapshot. Stored as `invoices/<number>.pdf`; `get-invoice` returns 5-minute signed URLs.
- Guest order history: `hog-orders-v1` in localStorage lists orders placed on that device (`/account/orders`); every order is reachable via `/order/<number>?t=<token>` from the email.
- Extra function secrets: `EMAIL_FROM` (verified Resend sender), `SITE_URL` (links in emails). Service key read from `SERVICE_KEY` → `SUPABASE_SECRET_KEYS` → `SUPABASE_SERVICE_ROLE_KEY`.

### Order statuses
`placed → paid → packed → shipped → delivered`; `cancelled` from any state before `delivered`. `shipped` requires courier + tracking number.

---

## 9. GST invoice

- GST-inclusive prices; intra-state only → **CGST + SGST** (rate/2 each), never IGST. Place of supply Rajasthan (08).
- Per-product `hsn_code` (default 7113) and `gst_rate` (default 3%).
- `shared/gst.ts` (unit-tested, paise): `taxable = round(gross × 100 / (100 + rate))`, `tax = gross − taxable`, `cgst = floor(tax/2)`, `sgst = tax − cgst`. Rounding mode configurable: per line (default) or per invoice (grouped by rate).
- **Shipping line:** when `shipping_paise > 0`, it appears as a separate taxed line using the settings' shipping HSN/SAC and GST rate (default 3% — treated as composite supply; CA to confirm). Free shipping = no line.
- Contents: "Tax Invoice", seller legal name/address/GSTIN/state code, invoice no. & date, order no., buyer name/address (+ GSTIN if provided), place of supply, lines (HSN, qty, rate, taxable, CGST, SGST, total), totals, amount in words (lakh/crore), declaration, "computer-generated".
- Numbering: `HOG/26-27/0001` — prefix configurable, consecutive per financial year, ≤16 chars.

---

## 10. Admin panel

Big touch targets, plain words, one task per screen, mobile-first, confirm destructive actions. `/admin`, lazy-loaded, guarded by `is_admin()`. Login: **email + password**; staff added via `admin_users`. **Owner sees no add/delete/publish/photo-upload controls for products** (see §6 admin_users); those screens appear only for the developer role.

1. **Dashboard:** today's orders & revenue, orders to pack/ship, low stock, pending reviews.
2. **Orders:** status tabs, search; detail with items, address (copy), status buttons, courier/tracking, mark refunded, invoice download, resend emails, note.
3. **Products:** table with **inline stock editing per variant**; add/edit form (name, category, MRP & price, purity, occasion, gender, weight, description, care, tax details collapsed, images with reorder + in-browser WebP resize at 400/800/1200w, variants, active toggle).
4. **Categories & filter options.** 5. **Reviews** (approve/reject). 6. **Pincodes** (allow/deny, ETA, tester). 7. **Settings.**

---

## 11. SEO, indexing, compliance

- **Link previews:** Netlify Edge Function on `/`, `/products/*`, `/collections/*` (and nothing else). Fetches public data with the anon key, injects title, description, canonical, OG/Twitter tags and Product JSON-LD into `index.html`. `config.cache = "manual"` with `Netlify-CDN-Cache-Control: public, durable, s-maxage=600, stale-while-revalidate=86400` and `Cache-Control: public, max-age=0, must-revalidate`, so repeat requests are served from Netlify's cache. Fails open (returns untouched `index.html`) on any error.
- **Sitemap** (`/sitemap.xml`) via edge function, cached 1h at CDN.
- Implemented in `netlify/edge-functions/link-preview.ts` and `sitemap.ts`; pure tag/JSON-LD/sitemap builders in `netlify/edge-functions/lib/meta.ts` (Vitest). Edge functions read `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SITE_URL` from Netlify env (scope them to Functions too).
- **Indexing guard (demo data must never be indexed):**
  - `vite-plugins/indexing-guard.ts` reads Netlify's `CONTEXT` at build and emits `robots.txt`, a `_headers` file (`X-Robots-Tag: noindex, nofollow` on `/*`) and a meta robots tag. Everything is noindex unless `CONTEXT=production` **and** `SITE_INDEXABLE=true`. (Netlify cannot scope `[[headers]]` per context in `netlify.toml`, so the toml instead forces `SITE_INDEXABLE=false` for `deploy-preview` and `branch-deploy`.)
  - `SITE_INDEXABLE` is unset until launch, so pre-launch production is also noindex (meta robots + robots.txt). Flip it in the go-live checklist.
- JSON-LD `aggregateRating` only from real approved reviews. The Google 4.9★ badge is display-only.
- Consumer Protection (E-Commerce) Rules 2020: legal name, address, contact, GSTIN, grievance officer, policies, country of origin, "inclusive of all taxes".

---

## 12. Netlify (credit-conscious)

- Production deploys **only from `main`**. Branch deploys and deploy previews are **off** (Netlify UI: Branches and deploy contexts → "Deploy only the production branch"; Deploy Previews → "Don't deploy pull requests").
- `netlify.toml` `[build] ignore` → `scripts/netlify-ignore.sh` skips builds that are not production, or whose changes touch only docs/`reference/`/`supabase/` (no frontend effect).
- Build: `npm run build` → `dist`; SPA fallback `/* → /index.html 200`; long-lived immutable cache for hashed `/assets/*`.
- Env vars in Netlify: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SITE_URL`, `SITE_INDEXABLE` (launch only). **Never** Razorpay or Resend secrets.
- Batch commits; push to `main` only when a phase or fix is ready to deploy.

---

## 13. Performance and accessibility

Route-level code splitting (admin and Razorpay never on storefront), WebP + `srcset` + lazy loading + explicit dimensions, preloaded LCP image, TanStack Query caching (staleTime ~5 min), skeletons. Targets: Lighthouse mobile ≥90 perf, ≥95 a11y/SEO. WCAG 2.1 AA.

---

## 14. Conventions and rules

- Money: `formatINR(paise)` from `shared/money.ts` (`Intl.NumberFormat('en-IN', {style:'currency', currency:'INR'})`, no decimals for whole rupees). Never format money elsewhere.
- Secrets never committed. `.env.example`: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (Netlify + local); `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `RESEND_API_KEY` (Supabase Edge Function secrets only). `src/` reads only `VITE_` vars.
- Server is the authority for prices, stock, serviceability, totals, payment state.
- TypeScript strict; DB types from `supabase gen types`; no `any`.
- Copy: original, warm, concise, Indian English. Unconfirmed policy facts are marked **`[TO CONFIRM]`** in the text.
- Demo data: generated by `scripts/make-demo.mjs` (`npm run demo`) → `supabase/seed.sql` + `public/demo/`. Flagged `is_demo = true` (pincodes: `note = 'DEMO'`; Razorpay test orders: `orders.is_test`). Purge with `supabase/scripts/purge-demo.sql` (also resets invoice numbering if only test invoices exist) and delete `public/demo/` before launch.
- Commit after each working phase; conventional commit messages.
- End of each phase: report what to test and what decisions are needed.

---

## 15. Build phases

| # | Phase | Deliverables |
|---|---|---|
| 1 | Setup, design system, logo, schema | repo, Vite/TS/Tailwind/shadcn, tokens & fonts, logo SVGs + component, shell (announcement bar, header, footer), migrations + RLS + SQL functions, seed + placeholder images, purge script, `.env.example`, `netlify.toml`, robots guard, Vitest for `shared/` |
| 2 | Catalogue | Home, collections, filters/chips/sort (URL-synced), product page, search, About/Contact/policies (with `[TO CONFIRM]`) |
| 3 | Cart, wishlist, pincode | Cart drawer, localStorage cart & wishlist, pincode checker |
| 4 | Auth, checkout, Razorpay, emails | Magic link + Google, wishlist merge, checkout, `create-order`, `verify-payment`, `razorpay-webhook`, confirmation (token link), My Orders, reviews, `send-order-emails` (Resend) |
| 5 | Admin panel | Screens in §10, status workflow, refunds flag, image pipeline, admin email/password login |
| 6 | Invoice, SEO, perf, deploy | `generate-invoice`/`get-invoice`, Netlify edge functions (previews + sitemap), JSON-LD, perf & a11y pass, Netlify deploy, Razorpay webhook registration, go-live checklist |

### Go-live checklist (Phase 6)
- [ ] CA confirmations applied to settings; real GSTIN/legal name entered.
- [ ] Real catalogue uploaded; `purge-demo.sql` run; `public/demo/` deleted.
- [ ] Razorpay live keys in Supabase secrets; live webhook registered with secret; one real low-value payment + manual refund tested.
- [ ] Resend domain verified (SPF/DKIM); test emails received.
- [ ] Supabase Auth: site URL + redirect URLs set to the live domain; Google OAuth client set to the live domain; SMTP for auth emails.
- [ ] Domain DNS (client's registrar) pointed to Netlify (apex A/ALIAS + `www` CNAME per Netlify instructions); primary domain + redirect set.
- [ ] HTTPS: Netlify certificate issued, HTTP→HTTPS redirect works, no mixed content.
- [ ] `SITE_INDEXABLE=true` set in Netlify production; robots.txt and meta robots verified; sitemap submitted in Search Console.
- [ ] Link previews checked on WhatsApp and Facebook Sharing Debugger.
- [ ] **Netlify credits:** review usage (Team → Usage & billing) daily in launch week, then weekly; set a usage alert; check edge-function invocations and bandwidth; confirm cache hits on preview responses.

---

## 16. Pending from client / CA (build configurable until answered)

- ~~GSTIN, legal name (Pawan Jain), returns, hours, grievance officer, About copy~~ answered. Still open: grievance officer **email** (optional); invoice format (`HOG/26-27/0001` approved); rounding mode; shipping tax treatment; credit notes (schema ready); optional buyer GSTIN field; confirm 3% and HSN 7113.
- Logo: owner approved the generated wordmark (no separate logo files coming). **Instagram photos: permission granted** — use them for banners/category tiles/products once the image files are supplied (downloaded by the developer/owner, not hot-linked).

### Pending from developer (setup, not code)
- **Razorpay**: client's test Key ID + Secret → `supabase secrets set`; confirm account KYC/activation; then deploy functions (`supabase functions deploy`), register webhook (`/functions/v1/razorpay-webhook`, events `payment.captured`, `order.paid`, `payment.failed`) and set `RAZORPAY_WEBHOOK_SECRET`; run one end-to-end test payment.
- **Resend**: account + `RESEND_API_KEY`; `EMAIL_FROM` once the client's domain is verified (until then Resend's test sender only reaches the account owner).
- **GitHub**: private repo + remote; push `main`.
- **Netlify**: site from the repo; env `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SITE_URL` (scope Builds **and** Functions); disable branch deploys/previews (§12).
- Done 20 Nov 2026: admin logins created in Supabase Auth — owner (store email) and developer (SynioAI); roles granted in `admin_users`.

## 17. Accounts

Razorpay: client's account (settles to his ICICI account). Supabase + Netlify: developer's accounts.
Supabase project: **House of Gehna**, ref `hovvkigyxttmcbkqnivy`, region **ap-south-1 (Mumbai)**, org SynioAI; linked with the CLI (`supabase db push` applies migrations; `supabase db query --linked -f <file>` runs seed/tests). All migrations + demo seed applied 20 Nov 2026; RLS/catalogue/settings tests pass on it. Local env: `.env.local` (gitignored) holds the URL + publishable key. Domain: client's registrar. GitHub: private repo.
