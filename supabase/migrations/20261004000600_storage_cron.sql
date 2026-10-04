-- ─────────────────────────────────────────────────────────────────────────────
-- Storage buckets and scheduled jobs.
-- ─────────────────────────────────────────────────────────────────────────────

-- product-images, site: public read (served by public URL), admin write.
-- invoices: private; only the service role writes, and customers/admins download
-- through the get-invoice Edge Function (short-lived signed URLs).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('product-images', 'product-images', true, 5242880, array['image/webp', 'image/jpeg', 'image/png']),
  ('site', 'site', true, 5242880, array['image/webp', 'image/jpeg', 'image/png', 'image/svg+xml']),
  ('invoices', 'invoices', false, 2097152, array['application/pdf'])
on conflict (id) do nothing;

create policy "admins upload catalogue and site images" on storage.objects
  for insert to authenticated
  with check (bucket_id in ('product-images', 'site') and (select public.is_admin()));

create policy "admins update catalogue and site images" on storage.objects
  for update to authenticated
  using (bucket_id in ('product-images', 'site') and (select public.is_admin()));

create policy "admins delete catalogue and site images" on storage.objects
  for delete to authenticated
  using (bucket_id in ('product-images', 'site') and (select public.is_admin()));

-- Hourly: cancel orders left unpaid for 24 hours. pg_cron exists on Supabase;
-- the guard keeps plain local Postgres (without pg_cron) working.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('cancel-stale-orders', '7 * * * *', 'select public.cancel_stale_orders()');
  else
    raise notice 'pg_cron not available — skipping cancel-stale-orders schedule';
  end if;
end;
$$;
