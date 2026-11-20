-- create_pending_order(): atomic, service-role only, arithmetic re-checked. Rolled back.
begin;

do $$
declare
  v record;
  r record;
  failed boolean := false;
begin
  select pv.id as variant_id, p.id as product_id, p.name, pv.sku into v
  from public.product_variants pv join public.products p on p.id = pv.product_id where pv.sku = 'HOG-RNG-001-S8';

  select * into r from public.create_pending_order(
    jsonb_build_object('email', 'a@b.in', 'phone', '9876543210', 'customer_name', 'Test Buyer',
      'shipping_address', jsonb_build_object('line1', '1 Lake Rd', 'city', 'Udaipur', 'pincode', '313001', 'state', 'Rajasthan'),
      'subtotal_paise', 259800, 'shipping_paise', 0, 'total_paise', 259800, 'is_test', true),
    jsonb_build_array(jsonb_build_object('product_id', v.product_id, 'variant_id', v.variant_id, 'product_name', v.name,
      'variant_label', 'Size 8', 'sku', v.sku, 'buyback_policy', 'Terms', 'qty', 2, 'unit_price_paise', 129900,
      'unit_mrp_paise', 189900, 'line_total_paise', 259800, 'hsn_code', '7113', 'gst_rate', 3,
      'taxable_paise', 252233, 'cgst_paise', 3783, 'sgst_paise', 3784)));
  if r.order_number !~ '^HOG-\d{7}$' or length(r.access_token) <> 48 then raise exception 'ASSERTION FAILED: order created'; end if;
  if (select buyback_policy from public.order_items where order_id = r.id) <> 'Terms' then raise exception 'ASSERTION FAILED: buy-back snapshot'; end if;

  begin
    perform public.create_pending_order(
      jsonb_build_object('email', 'a@b.in', 'phone', '9876543210', 'customer_name', 'Test Buyer',
        'shipping_address', jsonb_build_object('line1', '1', 'city', 'U', 'pincode', '313001', 'state', 'Rajasthan'),
        'subtotal_paise', 999, 'shipping_paise', 0, 'total_paise', 999),
      jsonb_build_array(jsonb_build_object('product_id', v.product_id, 'variant_id', v.variant_id, 'product_name', 'x', 'sku', v.sku,
        'qty', 1, 'unit_price_paise', 129900, 'unit_mrp_paise', 189900, 'line_total_paise', 129900, 'hsn_code', '7113',
        'gst_rate', 3, 'taxable_paise', 126117, 'cgst_paise', 1891, 'sgst_paise', 1892)));
  exception when check_violation then failed := true;
  end;
  if not failed then raise exception 'ASSERTION FAILED: mismatched subtotal must be rejected'; end if;
  if exists (select 1 from public.orders where subtotal_paise = 999) then raise exception 'ASSERTION FAILED: no partial order left'; end if;
end $$;

set local role anon;
do $$
begin
  perform public.create_pending_order('{}'::jsonb, '[]'::jsonb);
  raise exception 'ASSERTION FAILED: anon must not create orders';
exception when insufficient_privilege then null;
end $$;
reset role;

rollback;
