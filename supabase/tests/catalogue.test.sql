-- ─────────────────────────────────────────────────────────────────────────────
-- list_products() behaviour tests (filters, search, sort, RLS). Rolled back.
--   Local (no Docker):  npm run test:db
--   Real database:      psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/catalogue.test.sql
-- Requires the demo seed.
-- ─────────────────────────────────────────────────────────────────────────────

begin;

create function public._assert(ok boolean, msg text) returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception 'ASSERTION FAILED: %', msg; end if;
end;
$$;
grant execute on function public._assert(boolean, text) to anon, authenticated, service_role;

-- A draft product must never be listed.
update public.products set is_active = false where slug = 'om-pendant';

set local role anon;

do $$
declare
  n bigint;
  prev bigint;
  r record;
begin
  select total_count into n from public.list_products() limit 1;
  perform public._assert(n = 23, format('all active products listed (got %s)', n));
  perform public._assert(not exists (select 1 from public.list_products(p_limit => 60) where slug = 'om-pendant'),
    'inactive product hidden');

  select total_count into n from public.list_products('rings') limit 1;
  perform public._assert(n = 4, format('rings collection (got %s)', n));

  select total_count into n from public.list_products('silver') limit 1;
  perform public._assert(n = 23, 'silver resolves as a metal collection');

  perform public._assert(not exists (select 1 from public.list_products('no-such-thing')),
    'unknown collection is empty');

  perform public._assert(
    (select count(*) from public.list_products(p_categories => array['rings', 'earrings'], p_limit => 60)) = 8,
    'category multi-select ORs');

  perform public._assert(
    (select bool_and(price_paise < 100000) and count(*) > 0
       from public.list_products(p_price_buckets => array['under-1000'], p_limit => 60)),
    'under ₹1,000 bucket');
  perform public._assert(
    (select bool_and(price_paise < 100000 or price_paise >= 500000) and count(*) > 0
       from public.list_products(p_price_buckets => array['under-1000', '5000-plus'], p_limit => 60)),
    'price buckets OR together');

  perform public._assert(
    (select bool_and(discount_percent >= 30) and count(*) > 0
       from public.list_products(p_min_discount => 30, p_limit => 60)),
    'min discount');

  perform public._assert(
    not exists (select 1 from public.list_products(p_in_stock => true, p_limit => 60) where slug = 'tiny-star-studs'),
    'in-stock filter hides sold-out products');
  perform public._assert(
    exists (select 1 from public.list_products(p_limit => 60) where slug = 'tiny-star-studs' and not in_stock),
    'sold-out products still listed without the filter');

  perform public._assert(
    (select bool_and('wedding' = any (p.occasions)) and count(*) > 0
       from public.list_products(p_occasions => array['wedding'], p_limit => 60) l
       join public.products p on p.id = l.id),
    'occasion filter');

  perform public._assert(
    exists (select 1 from public.list_products(p_query => 'jhumka') where slug = 'meenakari-jhumka-earrings'),
    'full-word search');
  perform public._assert(
    exists (select 1 from public.list_products(p_query => 'jhum') where slug = 'meenakari-jhumka-earrings'),
    'partial-word search');
  perform public._assert(
    (select count(*) from public.list_products(p_query => 'anklets', p_limit => 60)) >= 4,
    'search matches category name');
  perform public._assert(
    not exists (select 1 from public.list_products(p_query => '%_\')),
    'LIKE wildcards in the query are literal');

  prev := -1;
  for r in select price_paise from public.list_products(p_sort => 'price-asc', p_limit => 60) loop
    perform public._assert(r.price_paise >= prev, 'price-asc is ascending');
    prev := r.price_paise;
  end loop;

  select total_count into n from public.list_products(p_limit => 5, p_offset => 20) limit 1;
  perform public._assert(n = 23, 'total_count ignores paging');
  perform public._assert((select count(*) from public.list_products(p_limit => 5, p_offset => 20)) = 3, 'last page');
  perform public._assert((select count(*) from public.list_products(p_limit => 1000)) <= 60, 'limit capped at 60');

  perform public._assert(
    (select bool_and(is_featured) and count(*) > 0 from public.list_products(p_featured_only => true)),
    'featured only');
end;
$$;

reset role;
rollback;
