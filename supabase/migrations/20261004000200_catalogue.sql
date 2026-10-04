-- ─────────────────────────────────────────────────────────────────────────────
-- Catalogue: categories, filter options, products, variants, images.
-- Pricing is fixed: MRP + selling price per product, optionally overridden per
-- variant (null = inherit). Prices are GST-inclusive.
-- ─────────────────────────────────────────────────────────────────────────────

create table public.categories (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (public.is_valid_slug(slug)),
  name        text not null check (length(name) between 2 and 60),
  description text not null default '',
  banner_path text,
  sort_order  int not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Admin-editable values behind the storefront filters.
-- 'metal' values double as metal collections: /collections/silver, later /collections/gold.
create table public.filter_options (
  id           uuid primary key default gen_random_uuid(),
  option_group text not null check (option_group in ('metal', 'purity', 'occasion', 'gender', 'finish')),
  value        text not null check (public.is_valid_slug(value)),
  label        text not null,
  sort_order   int not null default 0,
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (option_group, value)
);

create table public.products (
  id                uuid primary key default gen_random_uuid(),
  slug              text not null unique check (public.is_valid_slug(slug)),
  name              text not null check (length(name) between 2 and 160),
  description       text not null default '',
  category_id       uuid not null references public.categories (id) on delete restrict,
  metal             text not null default 'silver',          -- filter_options(metal).value
  purity            text,                                     -- filter_options(purity).value
  occasions         text[] not null default '{}',             -- filter_options(occasion).value[]
  genders           text[] not null default '{}',             -- filter_options(gender).value[]
  care_text         text not null default '',
  weight_g          numeric(8, 3) check (weight_g > 0),       -- display only, not used for pricing
  mrp_paise         bigint not null check (mrp_paise > 0),
  price_paise       bigint not null check (price_paise > 0),
  hsn_code          text not null default '7113' check (hsn_code ~ '^[0-9]{4,8}$'),
  gst_rate          numeric(5, 2) not null default 3.00 check (gst_rate between 0 and 28),
  country_of_origin text not null default 'India',
  is_active         boolean not null default false,           -- new products start as drafts
  is_featured       boolean not null default false,
  popularity_score  int not null default 0,                   -- units sold (trigger) — see mark_order_paid
  rating_avg        numeric(2, 1) not null default 0,         -- approved reviews only (trigger)
  rating_count      int not null default 0,
  published_at      timestamptz not null default now(),
  is_demo           boolean not null default false,
  search_vector     tsvector generated always as (
    setweight(to_tsvector('english'::regconfig, coalesce(name, '')), 'A') ||
    setweight(to_tsvector('english'::regconfig, coalesce(description, '')), 'C')
  ) stored,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint products_price_le_mrp check (price_paise <= mrp_paise)
);

create index products_category_idx on public.products (category_id) where is_active;
create index products_search_idx on public.products using gin (search_vector);
create index products_name_trgm_idx on public.products using gin (name extensions.gin_trgm_ops);
create index products_occasions_idx on public.products using gin (occasions);
create index products_genders_idx on public.products using gin (genders);

-- Every product has at least one variant (a 'default' one when it has no options).
-- Cart lines and order items always point at a variant.
create table public.product_variants (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.products (id) on delete cascade,
  sku         text not null unique check (sku ~ '^[A-Z0-9][A-Z0-9-]{1,39}$'),
  size        text,
  length      text,
  finish      text,
  mrp_paise   bigint check (mrp_paise > 0),
  price_paise bigint check (price_paise > 0),
  stock       int not null default 0 check (stock >= 0),
  weight_g    numeric(8, 3) check (weight_g > 0),
  sort_order  int not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index product_variants_product_idx on public.product_variants (product_id);

-- Effective variant price must not exceed effective MRP.
create or replace function public.check_variant_price()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  p public.products;
begin
  select * into p from public.products where id = new.product_id;
  if coalesce(new.price_paise, p.price_paise) > coalesce(new.mrp_paise, p.mrp_paise) then
    raise exception 'Selling price cannot be more than MRP (SKU %)', new.sku
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger product_variants_price_check
  before insert or update of price_paise, mrp_paise, product_id on public.product_variants
  for each row execute function public.check_variant_price();

-- `path` is an object path in the product-images bucket, or a site-relative
-- '/demo/...' path for seeded demo images.
create table public.product_images (
  id         uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  variant_id uuid references public.product_variants (id) on delete set null,
  path       text not null,
  alt        text not null default '',
  width      int check (width > 0),
  height     int check (height > 0),
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create index product_images_product_idx on public.product_images (product_id, sort_order);

create trigger categories_updated_at before update on public.categories
  for each row execute function public.set_updated_at();
create trigger filter_options_updated_at before update on public.filter_options
  for each row execute function public.set_updated_at();
create trigger products_updated_at before update on public.products
  for each row execute function public.set_updated_at();
create trigger product_variants_updated_at before update on public.product_variants
  for each row execute function public.set_updated_at();

-- Storefront listing: one row per active product with its "from" price (cheapest
-- in-stock variant, else cheapest variant), discount, stock flag and the first two
-- images (primary + hover). Filter/sort via PostgREST on this view.
create view public.product_listing
with (security_invoker = true)
as
select
  p.id,
  p.slug,
  p.name,
  p.category_id,
  c.slug                  as category_slug,
  c.name                  as category_name,
  p.metal,
  p.purity,
  p.occasions,
  p.genders,
  p.is_featured,
  p.popularity_score + case when p.is_featured then 1000 else 0 end as popularity,
  p.rating_avg,
  p.rating_count,
  p.published_at,
  p.search_vector,
  cheapest.price_paise,
  cheapest.mrp_paise,
  case
    when cheapest.mrp_paise > cheapest.price_paise
      then round((cheapest.mrp_paise - cheapest.price_paise) * 100.0 / cheapest.mrp_paise)::int
    else 0
  end                     as discount_percent,
  agg.in_stock,
  agg.variant_count,
  coalesce(imgs.paths, '{}') as image_paths,
  coalesce(imgs.alts, '{}')  as image_alts
from public.products p
join public.categories c on c.id = p.category_id and c.is_active
cross join lateral (
  select count(*)::int as variant_count, coalesce(bool_or(v.stock > 0), false) as in_stock
  from public.product_variants v
  where v.product_id = p.id and v.is_active
) agg
join lateral (
  select
    coalesce(v.price_paise, p.price_paise) as price_paise,
    greatest(coalesce(v.mrp_paise, p.mrp_paise), coalesce(v.price_paise, p.price_paise)) as mrp_paise
  from public.product_variants v
  where v.product_id = p.id and v.is_active
  order by (v.stock > 0) desc, coalesce(v.price_paise, p.price_paise), v.sort_order
  limit 1
) cheapest on true
left join lateral (
  select array_agg(i.path order by i.sort_order, i.id) as paths,
         array_agg(i.alt order by i.sort_order, i.id)  as alts
  from (
    select path, alt, sort_order, id
    from public.product_images
    where product_id = p.id and variant_id is null
    order by sort_order, id
    limit 2
  ) i
) imgs on true
where p.is_active;

-- RLS ----------------------------------------------------------------------------
alter table public.categories enable row level security;
alter table public.filter_options enable row level security;
alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.product_images enable row level security;

create policy "public reads active categories" on public.categories
  for select to anon, authenticated
  using (is_active or (select public.is_admin()));
create policy "admins write categories" on public.categories
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "public reads active filter options" on public.filter_options
  for select to anon, authenticated
  using (is_active or (select public.is_admin()));
create policy "admins write filter options" on public.filter_options
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "public reads active products" on public.products
  for select to anon, authenticated
  using (is_active or (select public.is_admin()));
create policy "admins write products" on public.products
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "public reads variants of active products" on public.product_variants
  for select to anon, authenticated
  using (
    (is_active and exists (select 1 from public.products p where p.id = product_id and p.is_active))
    or (select public.is_admin())
  );
create policy "admins write variants" on public.product_variants
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "public reads images of active products" on public.product_images
  for select to anon, authenticated
  using (
    exists (select 1 from public.products p where p.id = product_id and p.is_active)
    or (select public.is_admin())
  );
create policy "admins write images" on public.product_images
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
