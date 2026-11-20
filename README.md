# House of Gehna — online store

Silver and gold-polish silver jewellery store for House of Gehna, Udaipur. Delivery within Rajasthan only.
Full spec, architecture and decisions: **[CLAUDE.md](CLAUDE.md)**.

## Stack
Vite · React 19 · TypeScript · Tailwind 4 · shadcn/ui · React Router · TanStack Query · Supabase (DB, auth, storage, Edge Functions) · Razorpay · Netlify.

## Getting started

```bash
npm install
cp .env.example .env.local        # fill in VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm run dev                       # http://localhost:5173
```

Shop pages read from Supabase, so set up the database first (below). Without it the shell still renders, with loading/error states.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` / `build` / `preview` | Vite dev server / production build / serve the build |
| `npm test` | Unit tests for shared logic (GST, pincode, money, order status) |
| `npm run test:db` | Runs every migration + demo seed + RLS/behaviour tests in an in-memory Postgres (no Docker) |
| `npm run typecheck` / `lint` | TypeScript / ESLint |
| `npm run logo` | Regenerates `public/logo.svg`, `logo-white.svg`, `favicon.svg` |
| `npm run demo` | Regenerates demo data: `supabase/seed.sql` + `public/demo/` images |

## Database (Supabase)

```bash
supabase link --project-ref <ref>
supabase db push                  # apply supabase/migrations
psql "$DB_URL" -f supabase/seed.sql            # DEMO data (pre-launch only)
psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls.test.sql   # optional: RLS tests (rolled back)
```

Make yourself an admin after signing up in Supabase Auth (email + password):

```sql
insert into public.admin_users (user_id, role)
select id, 'owner' from auth.users where email = 'you@example.com';
```

Secrets: Razorpay and Resend keys go **only** into Supabase Edge Function secrets
(`supabase secrets set ...`), never into Netlify or any `VITE_` variable.

## Deploys (Netlify)
Production deploys from `main` only; preview and branch deploys are off to save credits.
Every non-production build — and production until `SITE_INDEXABLE=true` is set at launch — is noindex.
See `netlify.toml` for the dashboard settings to apply once.

## Before launch
Run `supabase/scripts/purge-demo.sql`, delete `public/demo/`, and follow the go-live checklist in CLAUDE.md §15.
