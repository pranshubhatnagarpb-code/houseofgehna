-- ─────────────────────────────────────────────────────────────────────────────
-- PURGE DEMO + TEST DATA — run once, just before launch, in the Supabase SQL editor.
-- Also delete the public/demo/ folder from the repo and redeploy.
--
-- Removes: demo products (+ variants, images, wishlist rows), demo reviews,
-- Razorpay TEST-mode orders and their invoices, and resets invoice numbering so
-- the first real invoice is HOG/<fy>/0001. Keeps categories, filter options,
-- settings, pincodes and admin users.
-- ─────────────────────────────────────────────────────────────────────────────

begin;

-- Safety: refuse to run if any LIVE (non-test) paid order exists with demo products,
-- because that would mean real customers bought demo items.
do $$
begin
  if exists (
    select 1 from public.order_items oi
    join public.orders o on o.id = oi.order_id
    join public.products p on p.id = oi.product_id
    where p.is_demo and not o.is_test and o.payment_status in ('paid', 'refunded')
  ) then
    raise exception 'Live paid orders reference demo products — resolve these before purging.';
  end if;
end;
$$;

delete from public.tax_documents
  where order_id in (select id from public.orders where is_test);
delete from public.orders where is_test;   -- cascades to order_items and status events

-- Restart invoice / credit-note numbering only if no real documents exist yet.
delete from public.document_counters dc
  where not exists (
    select 1 from public.tax_documents d
    where d.document_type = dc.document_type and d.financial_year = dc.financial_year
  );

delete from public.payment_events
  where razorpay_order_id is null
     or razorpay_order_id not in (select razorpay_order_id from public.orders where razorpay_order_id is not null);

delete from public.reviews where is_demo;
delete from public.products where is_demo;  -- cascades to variants, images, wishlist rows

-- Demo pincode rules (seeded with a 'DEMO' note).
delete from public.pincodes where note = 'DEMO';

-- Report what is left.
select
  (select count(*) from public.products)       as products_left,
  (select count(*) from public.reviews)        as reviews_left,
  (select count(*) from public.orders)         as orders_left,
  (select count(*) from public.tax_documents)  as tax_documents_left;

commit;
