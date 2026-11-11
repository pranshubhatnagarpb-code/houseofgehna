-- ─────────────────────────────────────────────────────────────────────────────
-- Storefront listing RPC: one call for collection pages, search, home rails and
-- related products. Filters mirror shared/catalog.ts (keep the two in sync).
-- security invoker → product_listing's RLS still applies (active products only).
-- ─────────────────────────────────────────────────────────────────────────────

create or replace function public.list_products(
  p_collection    text    default 'all',   -- category slug, metal value, or 'all'
  p_categories    text[]  default null,    -- category slugs (OR)
  p_purities      text[]  default null,    -- OR
  p_occasions     text[]  default null,    -- overlaps
  p_genders       text[]  default null,    -- overlaps
  p_price_buckets text[]  default null,    -- shared/catalog.ts PRICE_BUCKETS (OR)
  p_min_discount  int     default null,    -- 10 | 20 | 30 | 50
  p_in_stock      boolean default false,
  p_query         text    default null,
  p_sort          text    default 'popular',
  p_featured_only boolean default false,
  p_exclude       uuid    default null,
  p_limit         int     default 24,
  p_offset        int     default 0
)
returns table (
  id               uuid,
  slug             text,
  name             text,
  category_slug    text,
  category_name    text,
  metal            text,
  purity           text,
  price_paise      bigint,
  mrp_paise        bigint,
  discount_percent int,
  in_stock         boolean,
  variant_count    int,
  rating_avg       numeric,
  rating_count     int,
  image_paths      text[],
  image_alts       text[],
  is_featured      boolean,
  total_count      bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  with params as (
    select
      nullif(btrim(regexp_replace(coalesce(p_query, ''), '\s+', ' ', 'g')), '') as q,
      nullif(p_collection, 'all') as coll
  ),
  filtered as (
    select l.*
    from public.product_listing l, params
    where (params.coll is null or l.category_slug = params.coll or l.metal = params.coll)
      and (coalesce(cardinality(p_categories), 0) = 0 or l.category_slug = any (p_categories))
      and (coalesce(cardinality(p_purities), 0) = 0 or l.purity = any (p_purities))
      and (coalesce(cardinality(p_occasions), 0) = 0 or l.occasions && p_occasions)
      and (coalesce(cardinality(p_genders), 0) = 0 or l.genders && p_genders)
      and (
        coalesce(cardinality(p_price_buckets), 0) = 0
        or exists (
          select 1 from unnest(p_price_buckets) b
          where case b
            when 'under-1000' then l.price_paise < 100000
            when '1000-2000'  then l.price_paise >= 100000 and l.price_paise < 200000
            when '2000-5000'  then l.price_paise >= 200000 and l.price_paise < 500000
            when '5000-plus'  then l.price_paise >= 500000
            else false
          end
        )
      )
      and (p_min_discount is null or l.discount_percent >= p_min_discount)
      and (not coalesce(p_in_stock, false) or l.in_stock)
      and (not coalesce(p_featured_only, false) or l.is_featured)
      and (p_exclude is null or l.id <> p_exclude)
      and (
        params.q is null
        or l.search_vector @@ websearch_to_tsquery('english', params.q)
        or l.name ilike '%' || replace(replace(replace(params.q, '\', '\\'), '%', '\%'), '_', '\_') || '%'
        or l.category_name ilike '%' || replace(replace(replace(params.q, '\', '\\'), '%', '\%'), '_', '\_') || '%'
      )
  )
  select
    f.id, f.slug, f.name, f.category_slug, f.category_name, f.metal, f.purity,
    f.price_paise, f.mrp_paise, f.discount_percent, f.in_stock, f.variant_count,
    f.rating_avg, f.rating_count, f.image_paths, f.image_alts, f.is_featured,
    count(*) over () as total_count
  from filtered f
  order by
    case when p_sort = 'price-asc'  then f.price_paise end asc,
    case when p_sort = 'price-desc' then f.price_paise end desc,
    case when p_sort = 'newest'     then f.published_at end desc,
    case when p_sort = 'discount'   then f.discount_percent end desc,
    case when p_sort not in ('price-asc', 'price-desc') then f.in_stock end desc,
    f.popularity desc,
    f.published_at desc,
    f.id
  limit least(greatest(coalesce(p_limit, 24), 1), 60)
  offset greatest(coalesce(p_offset, 0), 0);
$$;

grant execute on function public.list_products(text, text[], text[], text[], text[], text[], int, boolean, text, text, boolean, uuid, int, int)
  to anon, authenticated;
