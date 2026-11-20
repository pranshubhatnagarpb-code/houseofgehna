-- ─────────────────────────────────────────────────────────────────────────────
-- Atomic order creation for the create-order Edge Function (service role only):
-- the order and all its lines are inserted in one transaction, so a failure can
-- never leave an order without items. Prices/GST are computed by the function
-- from live data (shared/order-lines.ts); constraints re-check the arithmetic.
-- ─────────────────────────────────────────────────────────────────────────────

create or replace function public.create_pending_order(p_order jsonb, p_items jsonb)
returns table (id uuid, order_number text, access_token text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.orders;
begin
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'order has no items' using errcode = 'check_violation';
  end if;

  insert into public.orders (
    user_id, email, phone, customer_name, shipping_address, buyer_gstin, buyer_legal_name,
    subtotal_paise, shipping_paise, total_paise, shipping_sac, shipping_gst_rate, gst_rounding, is_test
  ) values (
    nullif(p_order ->> 'user_id', '')::uuid,
    p_order ->> 'email',
    p_order ->> 'phone',
    p_order ->> 'customer_name',
    p_order -> 'shipping_address',
    nullif(p_order ->> 'buyer_gstin', ''),
    nullif(p_order ->> 'buyer_legal_name', ''),
    (p_order ->> 'subtotal_paise')::bigint,
    (p_order ->> 'shipping_paise')::bigint,
    (p_order ->> 'total_paise')::bigint,
    nullif(p_order ->> 'shipping_sac', ''),
    nullif(p_order ->> 'shipping_gst_rate', '')::numeric,
    coalesce(p_order ->> 'gst_rounding', 'line'),
    coalesce((p_order ->> 'is_test')::boolean, false)
  ) returning * into o;

  insert into public.order_items (
    order_id, product_id, variant_id, product_name, variant_label, sku, buyback_policy, qty,
    unit_price_paise, unit_mrp_paise, line_total_paise, hsn_code, gst_rate, taxable_paise, cgst_paise, sgst_paise
  )
  select o.id, (i ->> 'product_id')::uuid, (i ->> 'variant_id')::uuid, i ->> 'product_name', nullif(i ->> 'variant_label', ''),
         i ->> 'sku', nullif(i ->> 'buyback_policy', ''), (i ->> 'qty')::int,
         (i ->> 'unit_price_paise')::bigint, (i ->> 'unit_mrp_paise')::bigint, (i ->> 'line_total_paise')::bigint,
         i ->> 'hsn_code', (i ->> 'gst_rate')::numeric,
         (i ->> 'taxable_paise')::bigint, (i ->> 'cgst_paise')::bigint, (i ->> 'sgst_paise')::bigint
  from jsonb_array_elements(p_items) i;

  if (select sum(line_total_paise) from public.order_items where order_id = o.id) <> o.subtotal_paise then
    raise exception 'order lines do not add up to the subtotal' using errcode = 'check_violation';
  end if;

  insert into public.order_status_events (order_id, from_status, to_status, note)
  values (o.id, null, 'placed', 'Order created, awaiting payment');

  return query select o.id, o.order_number, o.access_token;
end;
$$;

revoke execute on function public.create_pending_order(jsonb, jsonb) from public, anon, authenticated;

-- Attach the Razorpay order id after it is created (service role only).
create or replace function public.set_razorpay_order(p_order_id uuid, p_razorpay_order_id text)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.orders set razorpay_order_id = p_razorpay_order_id
  where id = p_order_id and razorpay_order_id is null
$$;

revoke execute on function public.set_razorpay_order(uuid, text) from public, anon, authenticated;
