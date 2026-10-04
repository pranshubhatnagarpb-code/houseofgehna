// Runs every migration, the demo seed and supabase/tests/*.test.sql against an
// in-memory Postgres (PGlite) with a small Supabase shim. No Docker needed.
//
//   npm run test:db

import { readdir, readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const sb = join(root, 'supabase')

const db = await PGlite.create({ extensions: { pgcrypto, pg_trgm } })
const run = async (label, sql) => {
  try {
    await db.exec(sql)
    console.log(`  ✓ ${label}`)
  } catch (e) {
    console.error(`  ✗ ${label}\n    ${e.message}${e.where ? `\n    where: ${e.where}` : ''}`)
    process.exit(1)
  }
}

console.log('Supabase shim')
await run('supabase-shim.sql', await readFile(join(sb, 'tests', 'supabase-shim.sql'), 'utf8'))

console.log('Migrations')
for (const f of (await readdir(join(sb, 'migrations'))).filter((f) => f.endsWith('.sql')).sort()) {
  await run(f, await readFile(join(sb, 'migrations', f), 'utf8'))
}

console.log('Seed')
await run('seed.sql', await readFile(join(sb, 'seed.sql'), 'utf8'))

console.log('Tests')
for (const f of (await readdir(join(sb, 'tests'))).filter((f) => f.endsWith('.test.sql')).sort()) {
  await run(f, await readFile(join(sb, 'tests', f), 'utf8'))
}

const { rows } = await db.query(`
  select (select count(*) from products)::int as products,
         (select count(*) from product_variants)::int as variants,
         (select count(*) from product_images)::int as images,
         (select count(*) from reviews where status = 'approved')::int as approved_reviews,
         (select count(*) from product_listing)::int as listing_rows`)
console.log('Counts', rows[0])
await db.close()
