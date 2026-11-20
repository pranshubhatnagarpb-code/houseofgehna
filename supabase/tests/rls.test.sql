-- ─────────────────────────────────────────────────────────────────────────────
-- RLS + behaviour tests. Runs inside a transaction that is rolled back.
--   Local (no Docker):  npm run test:db
--   Real database:      psql "$DB_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls.test.sql
-- Each block raises an exception on failure.
-- Requires the demo seed (uses its products).
-- ─────────────────────────────────────────────────────────────────────────────

begin;

create function public._assert(ok boolean, msg text) returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception 'ASSERTION FAILED: %', msg; end if;
end;
$$;
grant execute on function public._assert(boolean, text) to anon, authenticated, service_role;

-- Fixtures (as superuser, i.e. what the service role / Edge Functions do) -------
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'owner@test.local'),
  ('00000000-0000-0000-0000-0000000000c1', 'c1@test.local'),
  ('00000000-0000-0000-0000-0000000000c2', 'c2@test.local');
insert into public.admin_users (user_id, role) values ('00000000-0000-0000-0000-00000000000a', 'owner');

insert into public.orders (id, user_id, email, phone, customer_name, shipping_address,
                           subtotal_paise, total_paise, razorpay_order_id, access_token)
values
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000c1',
   'c1@test.local', '9876543210', 'Customer One',
   '{"line1":"12 Lake Road","city":"Udaipur","pincode":"313001","state":"Rajasthan"}',
   259800, 259800, 'order_TEST1', repeat('a', 48)),
  ('10000000-0000-0000-0000-000000000002', null,
   'guest@test.local', '9876500000', 'Guest Buyer',
   '{"line1":"5 Station Rd","city":"Jaipur","pincode":"302001","state":"Rajasthan"}',
   129900, 129900, 'order_TEST2', repeat('b', 48));

insert into public.order_items (order_id, product_id, variant_id, product_name, variant_label, sku, qty,
  unit_price_paise, unit_mrp_paise, line_total_paise, hsn_code, gst_rate, taxable_paise, cgst_paise, sgst_paise)
select '10000000-0000-0000-0000-000000000001', p.id, v.id, p.name, 'Size 8', v.sku, 2,
       129900, 189900, 259800, '7113', 3, 252233, 3783, 3784
from public.products p join public.product_variants v on v.product_id = p.id
where v.sku = 'HOG-RNG-001-S8';

-- ── 1. Database-level guards ───────────────────────────────────────────────────
do $$
declare failed boolean := false;
begin
  begin
    insert into public.orders (email, phone, customer_name, shipping_address, subtotal_paise, total_paise)
    values ('x@y.in', '9876543210', 'Delhi Buyer',
            '{"line1":"x","city":"Delhi","pincode":"110001","state":"Delhi"}', 1000, 1000);
  exception when check_violation then failed := true;
  end;
  perform public._assert(failed, 'non-Rajasthan order must be rejected by the database');

  failed := false;
  begin
    update public.product_variants set price_paise = 999999 where sku = 'HOG-RNG-001-S8';
  exception when check_violation then failed := true;
  end;
  perform public._assert(failed, 'variant price above MRP must be rejected');
end $$;

-- ── 2. Pincode serviceability ─────────────────────────────────────────────────
do $$
begin
  perform public._assert((select serviceable from public.check_pincode('313001')), 'Udaipur serviceable');
  perform public._assert((select eta_text from public.check_pincode('313001')) = 'Delivered in 1–2 working days', 'Udaipur ETA override');
  perform public._assert((select eta_text from public.check_pincode('342001')) = 'Delivered in 3–5 working days', 'default ETA');
  perform public._assert((select reason from public.check_pincode('110001')) = 'outside_rajasthan', 'Delhi rejected');
  perform public._assert((select reason from public.check_pincode('345001')) = 'blocked', 'deny list');
  perform public._assert((select reason from public.check_pincode('12345')) = 'invalid', 'invalid pincode');
end $$;

-- ── 3. Anonymous visitor ──────────────────────────────────────────────────────
update public.products set is_active = false where slug = 'om-pendant';

set local role anon;
select set_config('request.jwt.claims', '', true);
do $$
declare failed boolean := false;
begin
  perform public._assert((select count(*) from public.products) = 23, 'anon sees only active products');
  perform public._assert((select count(*) from public.product_listing) = 23, 'listing hides inactive');
  perform public._assert((select count(*) from public.orders) = 0, 'anon sees no orders');
  perform public._assert((select count(*) from public.reviews where status <> 'approved') = 0, 'anon sees only approved reviews');
  perform public._assert((select count(*) from public.store_settings) = 1, 'anon reads store settings');
  perform public._assert((select count(*) from public.private_settings) = 0, 'anon cannot read private settings');
  perform public._assert((select count(*) from public.payment_events) = 0, 'anon cannot read payment events');

  begin
    insert into public.products (slug, name, category_id, mrp_paise, price_paise)
    select 'hack', 'Hack', id, 100, 100 from public.categories limit 1;
  exception when insufficient_privilege then failed := true;
  end;
  perform public._assert(failed, 'anon cannot insert products');

  -- Guest token access
  perform public._assert(public.get_order_by_token((select order_number from public.orders limit 1), 'wrong') is null,
    'wrong token returns nothing');
end $$;
reset role;

do $$
declare n text;
begin
  select order_number into n from public.orders where id = '10000000-0000-0000-0000-000000000002';
  execute 'set local role anon';
  perform public._assert(public.get_order_by_token(n, repeat('b', 48)) ->> 'customer_name' = 'Guest Buyer',
    'guest reads own order with token');
  perform public._assert(public.get_order_by_token(n, repeat('a', 48)) is null, 'other token rejected');
  execute 'reset role';
end $$;

-- ── 4. Customers only see their own data ──────────────────────────────────────
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}', true);
do $$
declare failed boolean := false;
begin
  perform public._assert((select count(*) from public.orders) = 1, 'C1 sees exactly own order');
  perform public._assert((select count(*) from public.order_items) = 1, 'C1 sees own order items');

  update public.orders set total_paise = 1, subtotal_paise = 1 where id = '10000000-0000-0000-0000-000000000001';
  perform public._assert((select total_paise from public.orders where id = '10000000-0000-0000-0000-000000000001') = 259800,
    'C1 cannot modify own order');

  begin
    perform public.mark_order_paid('10000000-0000-0000-0000-000000000001', 'pay_fake');
  exception when insufficient_privilege then failed := true;
  end;
  perform public._assert(failed, 'customer cannot mark an order paid');

  failed := false;
  begin
    perform public.admin_update_order_status('10000000-0000-0000-0000-000000000001', 'cancelled');
  exception when insufficient_privilege then failed := true;
  end;
  perform public._assert(failed, 'customer cannot use admin order functions');

  insert into public.wishlist_items (user_id, product_id)
  select '00000000-0000-0000-0000-0000000000c1', id from public.products where slug = 'pearl-choker-set';
  perform public._assert((select count(*) from public.wishlist_items) = 1, 'C1 adds to own wishlist');

  failed := false;
  begin
    insert into public.wishlist_items (user_id, product_id)
    select '00000000-0000-0000-0000-0000000000c2', id from public.products where slug = 'pearl-choker-set';
  exception when insufficient_privilege then failed := true;
  end;
  perform public._assert(failed, 'C1 cannot write C2 wishlist');

  -- Not yet a verified buyer (order not delivered)
  failed := false;
  begin
    insert into public.reviews (product_id, user_id, rating, author_name)
    select id, '00000000-0000-0000-0000-0000000000c1', 5, 'C1' from public.products where slug = 'aranya-leaf-band-ring';
  exception when insufficient_privilege then failed := true;
  end;
  perform public._assert(failed, 'review blocked until the order is delivered');

  update public.store_settings set store_name = 'Hacked';
  perform public._assert((select store_name from public.store_settings) = 'House of Gehna', 'customer cannot edit settings');

  failed := false;
  begin
    insert into storage.objects (bucket_id, name) values ('product-images', 'x.webp');
  exception when insufficient_privilege then failed := true;
  end;
  perform public._assert(failed, 'customer cannot upload product images');
end $$;
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c2","role":"authenticated"}', true);
do $$
begin
  perform public._assert((select count(*) from public.orders) = 0, 'C2 cannot see C1 orders');
  perform public._assert((select count(*) from public.order_items) = 0, 'C2 cannot see C1 order items');
  perform public._assert((select count(*) from public.wishlist_items) = 0, 'C2 cannot see C1 wishlist');
end $$;
reset role;

-- ── 5. Payment: idempotent mark-paid, stock, invoice numbering ────────────────
do $$
declare
  r1 jsonb; r2 jsonb;
  stock_before int; stock_after int;
begin
  select stock into stock_before from public.product_variants where sku = 'HOG-RNG-001-S8';
  r1 := public.mark_order_paid('10000000-0000-0000-0000-000000000001', 'pay_TEST1');
  r2 := public.mark_order_paid('10000000-0000-0000-0000-000000000001', 'pay_TEST1');
  select stock into stock_after from public.product_variants where sku = 'HOG-RNG-001-S8';

  perform public._assert((r1 ->> 'already_paid')::boolean = false, 'first mark-paid processes');
  perform public._assert((r2 ->> 'already_paid')::boolean = true, 'second mark-paid is a no-op');
  perform public._assert(stock_after = stock_before - 2, 'stock decremented exactly once');
  perform public._assert(r1 ->> 'invoice_number' = 'HOG/' || public.financial_year(now()) || '/0001',
    'first invoice number is HOG/<fy>/0001, got ' || (r1 ->> 'invoice_number'));
  perform public._assert((select count(*) from public.tax_documents) = 1, 'exactly one invoice');
  perform public._assert(public.next_document_number('invoice', now()) = 'HOG/' || public.financial_year(now()) || '/0002',
    'numbering is sequential');
  perform public._assert(public.financial_year('2027-03-31 20:00+05:30') = '26-27', 'FY end');
  perform public._assert(public.financial_year('2027-04-01 00:30+05:30') = '27-28', 'FY start (IST)');
end $$;

-- ── 6. Admin workflow ─────────────────────────────────────────────────────────
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
do $$
declare failed boolean := false;
begin
  perform public._assert((select count(*) from public.orders) = 2, 'admin sees all orders');
  perform public._assert((select count(*) from public.products) = 24, 'admin sees inactive products too');
  perform public._assert((select count(*) from public.private_settings) = 1, 'admin reads private settings');

  begin
    perform public.admin_update_order_status('10000000-0000-0000-0000-000000000001', 'shipped');
  exception when check_violation then failed := true;
  end;
  perform public._assert(failed, 'cannot skip from paid to shipped');

  perform public.admin_update_order_status('10000000-0000-0000-0000-000000000001', 'packed');

  failed := false;
  begin
    perform public.admin_update_order_status('10000000-0000-0000-0000-000000000001', 'shipped');
  exception when check_violation then failed := true;
  end;
  perform public._assert(failed, 'shipping requires courier + tracking');

  perform public.admin_set_tracking('10000000-0000-0000-0000-000000000001', 'DTDC', 'D12345678');
  perform public.admin_update_order_status('10000000-0000-0000-0000-000000000001', 'shipped');
  perform public.admin_update_order_status('10000000-0000-0000-0000-000000000001', 'delivered');
  perform public._assert((select status from public.orders where id = '10000000-0000-0000-0000-000000000001') = 'delivered',
    'order delivered');
  perform public._assert((select count(*) from public.order_status_events
                          where order_id = '10000000-0000-0000-0000-000000000001') = 4, 'status changes audited');

  insert into storage.objects (bucket_id, name) values ('site', 'banner.webp');  -- product photos are developer-only (roles.test.sql)
end $$;
reset role;

-- ── 7. Verified-buyer review → moderation → rating ────────────────────────────
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000c1","role":"authenticated"}', true);
do $$
declare failed boolean := false;
begin
  begin
    insert into public.reviews (product_id, user_id, rating, author_name, status)
    select id, '00000000-0000-0000-0000-0000000000c1', 5, 'C1', 'approved' from public.products where slug = 'aranya-leaf-band-ring';
  exception when insufficient_privilege then failed := true;
  end;
  perform public._assert(failed, 'customer cannot self-approve a review');

  insert into public.reviews (product_id, user_id, rating, title, author_name)
  select id, '00000000-0000-0000-0000-0000000000c1', 1, 'Verified', 'C1' from public.products where slug = 'aranya-leaf-band-ring';
end $$;
reset role;

do $$
declare before_count int; after_count int;
begin
  select rating_count into before_count from public.products where slug = 'aranya-leaf-band-ring';
  update public.reviews set status = 'approved' where title = 'Verified';
  select rating_count into after_count from public.products where slug = 'aranya-leaf-band-ring';
  perform public._assert(after_count = before_count + 1, 'approved review updates product rating');
end $$;

-- ── 8. Refund + 24h auto-cancel ───────────────────────────────────────────────
do $$
declare n int;
begin
  update public.orders set created_at = now() - interval '25 hours' where id = '10000000-0000-0000-0000-000000000002';
  n := public.cancel_stale_orders();
  perform public._assert(n = 1, 'one stale order cancelled');
  perform public._assert((select status from public.orders where id = '10000000-0000-0000-0000-000000000002') = 'cancelled',
    'stale guest order cancelled');
  perform public._assert(public.cancel_stale_orders() = 0, 'auto-cancel is idempotent');

  -- Late payment after auto-cancel reopens the order.
  perform public.mark_order_paid('10000000-0000-0000-0000-000000000002', 'pay_LATE');
  perform public._assert((select status from public.orders where id = '10000000-0000-0000-0000-000000000002') = 'paid',
    'late payment reopens the order');
end $$;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}', true);
do $$
begin
  perform public.admin_mark_refunded('10000000-0000-0000-0000-000000000002', 'Refunded in Razorpay dashboard');
  perform public._assert((select payment_status from public.orders where id = '10000000-0000-0000-0000-000000000002') = 'refunded',
    'refund recorded');
  perform public._assert((select status from public.orders where id = '10000000-0000-0000-0000-000000000002') = 'cancelled',
    'refunded undelivered order is cancelled');
end $$;
reset role;

rollback;
