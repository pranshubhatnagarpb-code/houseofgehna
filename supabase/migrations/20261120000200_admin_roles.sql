-- ─────────────────────────────────────────────────────────────────────────────
-- Admin roles (Nov 2026).
--   developer — SynioAI. Full catalogue control: adds/removes/publishes products,
--               variants and product photos (uploads are billed per slot).
--   owner     — the client. Runs the shop: orders, stock, prices, featured,
--               product text, reviews, pincodes, settings, categories, staff.
--   staff     — day-to-day operations (same catalogue limits as owner).
-- Enforced in the database (RLS + column guard), not only in the admin UI.
-- ─────────────────────────────────────────────────────────────────────────────

alter table public.admin_users drop constraint admin_users_role_check;
alter table public.admin_users
  add constraint admin_users_role_check check (role in ('developer', 'owner', 'staff'));

create or replace function public.is_developer()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_users where user_id = (select auth.uid()) and role = 'developer'
  )
$$;

-- Owner-level access (settings, admin list) includes the developer.
create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_users where user_id = (select auth.uid()) and role in ('owner', 'developer')
  )
$$;

-- The owner manages owner/staff rows but can never create, change or remove a developer.
drop policy "owner manages admins" on public.admin_users;
create policy "owner manages owner and staff" on public.admin_users
  for all to authenticated
  using ((select public.is_developer()) or ((select public.is_owner()) and role <> 'developer'))
  with check ((select public.is_developer()) or ((select public.is_owner()) and role <> 'developer'));

-- Products: insert/delete developer only; admins may update, limited by the guard below.
drop policy "admins write products" on public.products;
create policy "developer adds products" on public.products
  for insert to authenticated with check ((select public.is_developer()));
create policy "developer deletes products" on public.products
  for delete to authenticated using ((select public.is_developer()));
create policy "admins update products" on public.products
  for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy "admins write variants" on public.product_variants;
create policy "developer adds variants" on public.product_variants
  for insert to authenticated with check ((select public.is_developer()));
create policy "developer deletes variants" on public.product_variants
  for delete to authenticated using ((select public.is_developer()));
create policy "admins update variants" on public.product_variants
  for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

drop policy "admins write images" on public.product_images;
create policy "developer manages product images" on public.product_images
  for all to authenticated
  using ((select public.is_developer())) with check ((select public.is_developer()));

-- Column guard: a non-developer admin may only change these columns.
-- (Ratings/popularity are written by triggers that may run as the owner, e.g.
-- when approving a review.)
create or replace function public.guard_catalogue_update()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  allowed text[] := tg_argv::text[];
begin
  if public.is_admin() and not public.is_developer() then
    if (to_jsonb(new) - allowed - 'search_vector' - 'updated_at')
       is distinct from (to_jsonb(old) - allowed - 'search_vector' - 'updated_at') then
      raise exception 'Only stock, prices and product text can be changed here. Adding, removing or publishing products is done by SynioAI.'
        using errcode = 'insufficient_privilege';
    end if;
  end if;
  return new;
end;
$$;

create trigger products_guard_owner_edits
  before update on public.products
  for each row execute function public.guard_catalogue_update(
    'price_paise', 'mrp_paise', 'is_featured', 'description', 'care_text', 'buyback_policy',
    'rating_avg', 'rating_count', 'popularity_score');

create trigger product_variants_guard_owner_edits
  before update on public.product_variants
  for each row execute function public.guard_catalogue_update('stock', 'price_paise', 'mrp_paise');

-- Storage: product photos are developer-only; site images (banners) stay with all admins.
drop policy "admins upload catalogue and site images" on storage.objects;
drop policy "admins update catalogue and site images" on storage.objects;
drop policy "admins delete catalogue and site images" on storage.objects;

create policy "admins write site images; developer writes product images" on storage.objects
  for insert to authenticated
  with check (
    (bucket_id = 'site' and (select public.is_admin()))
    or (bucket_id = 'product-images' and (select public.is_developer()))
  );
create policy "admins update site images; developer updates product images" on storage.objects
  for update to authenticated
  using (
    (bucket_id = 'site' and (select public.is_admin()))
    or (bucket_id = 'product-images' and (select public.is_developer()))
  );
create policy "admins delete site images; developer deletes product images" on storage.objects
  for delete to authenticated
  using (
    (bucket_id = 'site' and (select public.is_admin()))
    or (bucket_id = 'product-images' and (select public.is_developer()))
  );

-- Store email (client, 20 Nov 2026): shown on the site and receives new-order alerts.
update public.store_settings set contact_email = 'hgehnajewellers@gmail.com'
  where id = 1 and contact_email is null;
update public.private_settings set owner_notification_email = 'hgehnajewellers@gmail.com'
  where id = 1 and owner_notification_email is null;
