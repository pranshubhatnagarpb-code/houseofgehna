-- ─────────────────────────────────────────────────────────────────────────────
-- Admin roles: the owner runs the shop but cannot add/remove/publish products,
-- variants or product photos (developer only). Rolled back.
--   npm run test:db   |   supabase db query --linked -f supabase/tests/roles.test.sql
-- ─────────────────────────────────────────────────────────────────────────────

begin;

create function public._assert(ok boolean, msg text) returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception 'ASSERTION FAILED: %', msg; end if;
end;
$$;
grant execute on function public._assert(boolean, text) to anon, authenticated, service_role;

-- Expects an error when running `sql`; returns true if it was blocked.
create function public._blocked(sql text) returns boolean language plpgsql as $$
declare n int;
begin
  execute sql;
  get diagnostics n = row_count;
  return n = 0;  -- RLS filters silently (0 rows) for update/delete
exception when insufficient_privilege or check_violation then
  return true;
end;
$$;
grant execute on function public._blocked(text) to authenticated;

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000d1', 'dev@test.local'),
  ('00000000-0000-0000-0000-0000000000a1', 'owner@test.local'),
  ('00000000-0000-0000-0000-0000000000b1', 'buyer@test.local');
insert into public.admin_users (user_id, role) values
  ('00000000-0000-0000-0000-0000000000d1', 'developer'),
  ('00000000-0000-0000-0000-0000000000a1', 'owner');

-- ── Owner ───────────────────────────────────────────────────────────────────────
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
do $$
declare cat uuid; pid uuid;
begin
  select id into cat from public.categories where slug = 'rings';
  select id into pid from public.products where slug = 'aranya-leaf-band-ring';

  perform public._assert(public._blocked(format(
    $q$insert into public.products (slug, name, category_id, mrp_paise, price_paise) values ('owner-new', 'Owner New', %L, 1000, 900)$q$, cat)),
    'owner cannot add a product');
  perform public._assert(public._blocked(format($q$delete from public.products where id = %L$q$, pid)),
    'owner cannot delete a product');
  perform public._assert(public._blocked(format($q$update public.products set name = 'Renamed' where id = %L$q$, pid)),
    'owner cannot rename a product');
  perform public._assert(public._blocked(format($q$update public.products set is_active = false where id = %L$q$, pid)),
    'owner cannot publish/unpublish a product');
  perform public._assert(public._blocked(format(
    $q$insert into public.product_variants (product_id, sku, stock) values (%L, 'HOG-OWNER-1', 5)$q$, pid)),
    'owner cannot add a variant');
  perform public._assert(public._blocked(format(
    $q$insert into public.product_images (product_id, path) values (%L, 'x.webp')$q$, pid)),
    'owner cannot add a product photo');
  perform public._assert(public._blocked(
    $q$insert into storage.objects (bucket_id, name) values ('product-images', 'x.webp')$q$),
    'owner cannot upload to product-images');

  update public.products set price_paise = 119900, is_featured = false, buyback_policy = 'Updated terms' where id = pid;
  perform public._assert((select price_paise from public.products where id = pid) = 119900, 'owner can change price and text');
  update public.product_variants set stock = 9 where sku = 'HOG-RNG-001-S8';
  perform public._assert((select stock from public.product_variants where sku = 'HOG-RNG-001-S8') = 9, 'owner can edit stock');
  perform public._assert(public._blocked($q$update public.product_variants set sku = 'HOG-X' where sku = 'HOG-RNG-001-S6'$q$),
    'owner cannot change a SKU');

  -- Approving a review updates product ratings through a trigger; must still work.
  update public.reviews set status = 'approved' where status = 'pending' and title = 'Pending review example'
    and product_id = pid;
  perform public._assert((select rating_count from public.products where id = pid) >= 1, 'review approval updates rating');

  perform public._assert(public._blocked(
    $q$insert into public.admin_users (user_id, role) values ('00000000-0000-0000-0000-0000000000b1', 'developer')$q$),
    'owner cannot create a developer');
  perform public._assert(public._blocked(
    $q$update public.admin_users set role = 'developer' where user_id = '00000000-0000-0000-0000-0000000000a1'$q$),
    'owner cannot promote self to developer');
  perform public._assert(public._blocked(
    $q$delete from public.admin_users where user_id = '00000000-0000-0000-0000-0000000000d1'$q$),
    'owner cannot remove the developer');
  insert into public.admin_users (user_id, role) values ('00000000-0000-0000-0000-0000000000b1', 'staff');
  perform public._assert(exists (select 1 from public.admin_users where user_id = '00000000-0000-0000-0000-0000000000b1'),
    'owner can add staff');
end $$;
reset role;

-- ── Developer ──────────────────────────────────────────────────────────────────
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000d1","role":"authenticated"}', true);
do $$
declare cat uuid; pid uuid;
begin
  select id into cat from public.categories where slug = 'rings';
  insert into public.products (slug, name, category_id, mrp_paise, price_paise)
    values ('dev-new', 'Dev New', cat, 1000, 900) returning id into pid;
  insert into public.product_variants (product_id, sku, stock) values (pid, 'HOG-DEV-1', 3);
  insert into public.product_images (product_id, path) values (pid, 'dev.webp');
  update public.products set name = 'Dev Renamed', is_active = true where id = pid;
  perform public._assert((select name from public.products where id = pid) = 'Dev Renamed', 'developer edits everything');
  delete from public.products where id = pid;
  perform public._assert(not exists (select 1 from public.products where id = pid), 'developer deletes products');
end $$;
reset role;

-- Service-role paths (payment → stock decrement) are not affected by the guard.
update public.product_variants set stock = stock - 1 where sku = 'HOG-RNG-001-S12';

rollback;
