-- ─────────────────────────────────────────────────────────────────────────────
-- Orders, payments, tax documents.
-- Orders are created ONLY by Edge Functions (service role). Customers read their
-- own orders; guests read theirs through get_order_by_token(). Admins change
-- orders only through the admin_* functions below (validated + audited).
-- ─────────────────────────────────────────────────────────────────────────────

create sequence public.order_number_seq start 1;

-- HOG-2600001: year of creation (IST) + global running number.
create or replace function public.next_order_number()
returns text
language sql
volatile
security definer
set search_path = ''
as $$
  select 'HOG-' || to_char(now() at time zone 'Asia/Kolkata', 'YY')
         || lpad(nextval('public.order_number_seq')::text, 5, '0')
$$;

create table public.orders (
  id                   uuid primary key default gen_random_uuid(),
  order_number         text not null unique default public.next_order_number(),
  user_id              uuid references auth.users (id) on delete set null,

  -- Customer snapshot
  email                text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone                text not null check (phone ~ '^[6-9][0-9]{9}$'),
  customer_name        text not null check (length(customer_name) between 2 and 120),
  shipping_address     jsonb not null,
  buyer_gstin          text check (buyer_gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$'),
  buyer_legal_name     text,

  -- Status
  status               text not null default 'placed'
                       check (status in ('placed', 'paid', 'packed', 'shipped', 'delivered', 'cancelled')),
  payment_status       text not null default 'pending'
                       check (payment_status in ('pending', 'paid', 'failed', 'refunded')),

  -- Money (paise, GST-inclusive). Tax settings are snapshotted for reproducible invoices.
  subtotal_paise       bigint not null check (subtotal_paise >= 0),
  shipping_paise       bigint not null default 0 check (shipping_paise >= 0),
  total_paise          bigint not null check (total_paise > 0),
  shipping_sac         text,
  shipping_gst_rate    numeric(5, 2),
  gst_rounding         text not null default 'line' check (gst_rounding in ('line', 'invoice')),

  -- Razorpay
  razorpay_order_id    text unique,
  razorpay_payment_id  text unique,
  is_test              boolean not null default false,   -- created with rzp_test_ keys; purged before launch
  paid_at              timestamptz,

  -- Fulfilment (manual shipping)
  courier_name         text,
  tracking_number      text,
  tracking_url         text,
  packed_at            timestamptz,
  shipped_at           timestamptz,
  delivered_at         timestamptz,
  cancelled_at         timestamptz,
  cancel_reason        text,

  -- Refunds are made in the Razorpay dashboard; admin records them here.
  refunded_at          timestamptz,
  refund_note          text,

  admin_note           text,
  stock_issue          boolean not null default false,   -- paid but stock was short; admin must act
  emails_sent_at       timestamptz,
  access_token         text not null default encode(extensions.gen_random_bytes(24), 'hex'),

  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),

  constraint orders_total_check check (total_paise = subtotal_paise + shipping_paise),
  constraint orders_rajasthan_only check (
    shipping_address ->> 'state' = 'Rajasthan'
    and public.is_rajasthan_pincode(shipping_address ->> 'pincode')
  ),
  constraint orders_shipping_tax check (shipping_paise = 0 or (shipping_sac is not null and shipping_gst_rate is not null)),
  constraint orders_shipped_has_tracking check (
    status not in ('shipped', 'delivered') or (courier_name is not null and tracking_number is not null)
  )
);

create index orders_user_idx on public.orders (user_id, created_at desc);
create index orders_status_idx on public.orders (status, created_at desc);
create index orders_created_idx on public.orders (created_at desc);
create index orders_phone_idx on public.orders (phone);

create trigger orders_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

-- Line snapshot at purchase time; GST split computed by create-order (shared/gst.ts).
create table public.order_items (
  id               uuid primary key default gen_random_uuid(),
  order_id         uuid not null references public.orders (id) on delete cascade,
  product_id       uuid references public.products (id) on delete set null,
  variant_id       uuid references public.product_variants (id) on delete set null,
  product_name     text not null,
  variant_label    text,
  sku              text not null,
  qty              int not null check (qty between 1 and 20),
  unit_price_paise bigint not null check (unit_price_paise > 0),
  unit_mrp_paise   bigint not null check (unit_mrp_paise >= unit_price_paise),
  line_total_paise bigint not null,
  hsn_code         text not null,
  gst_rate         numeric(5, 2) not null,
  taxable_paise    bigint not null,
  cgst_paise       bigint not null,
  sgst_paise       bigint not null,
  constraint order_items_line_total check (line_total_paise = unit_price_paise * qty),
  constraint order_items_tax_reconciles check (taxable_paise + cgst_paise + sgst_paise = line_total_paise)
);

create index order_items_order_idx on public.order_items (order_id);
create index order_items_product_idx on public.order_items (product_id);

create table public.order_status_events (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null references public.orders (id) on delete cascade,
  from_status text,
  to_status   text not null,
  note        text,
  actor_id    uuid references auth.users (id) on delete set null,  -- null = system
  created_at  timestamptz not null default now()
);

create index order_status_events_order_idx on public.order_status_events (order_id, created_at);

-- Webhook idempotency log: one row per Razorpay event id.
create table public.payment_events (
  id                  uuid primary key default gen_random_uuid(),
  event_id            text not null unique,
  event_type          text not null,
  razorpay_order_id   text,
  razorpay_payment_id text,
  payload             jsonb not null,
  received_at         timestamptz not null default now(),
  processed_at        timestamptz,
  error               text
);

-- Tax documents. Invoices now; credit notes later (schema ready, not built).
create table public.tax_documents (
  id                    uuid primary key default gen_random_uuid(),
  document_type         text not null check (document_type in ('invoice', 'credit_note')),
  order_id              uuid not null references public.orders (id) on delete restrict,
  document_number       text not null unique check (length(document_number) <= 16),
  financial_year        text not null check (financial_year ~ '^[0-9]{2}-[0-9]{2}$'),
  reference_document_id uuid references public.tax_documents (id),   -- credit note → its invoice
  issued_at             timestamptz not null default now(),
  pdf_path              text,                                         -- invoices bucket
  totals                jsonb not null default '{}',
  created_at            timestamptz not null default now(),
  constraint tax_documents_credit_note_ref check (
    (document_type = 'credit_note') = (reference_document_id is not null)
  )
);

create unique index tax_documents_one_invoice_per_order
  on public.tax_documents (order_id) where document_type = 'invoice';

-- Gap-free numbering per (type, financial year). Row lock via ON CONFLICT UPDATE;
-- rolls back with the surrounding transaction (unlike a sequence).
create table public.document_counters (
  document_type  text not null check (document_type in ('invoice', 'credit_note')),
  financial_year text not null,
  last_number    int not null,
  primary key (document_type, financial_year)
);

create or replace function public.next_document_number(p_type text, p_at timestamptz)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  fy     text := public.financial_year(p_at);
  n      int;
  prefix text;
begin
  insert into public.document_counters (document_type, financial_year, last_number)
  values (p_type, fy, 1)
  on conflict (document_type, financial_year)
    do update set last_number = public.document_counters.last_number + 1
  returning last_number into n;

  select case p_type when 'invoice' then invoice_prefix else credit_note_prefix end
    into prefix from public.store_settings where id = 1;

  return prefix || '/' || fy || '/' || lpad(n::text, 4, '0');
end;
$$;

-- Verified buyer: the signed-in user has a delivered order containing the product.
create or replace function public.has_purchased(p_product_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.order_items oi
    join public.orders o on o.id = oi.order_id
    where oi.product_id = p_product_id
      and o.user_id = (select auth.uid())
      and o.status = 'delivered'
  )
$$;

create policy "verified buyers submit reviews" on public.reviews
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and status = 'pending'
    and not is_demo
    and public.has_purchased(product_id)
  );

-- ── Payment: mark paid (service role only; called by verify-payment AND webhook) ──
-- Idempotent: a second call for the same order is a no-op.
create or replace function public.mark_order_paid(p_order_id uuid, p_payment_id text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  o       public.orders;
  item    record;
  short   boolean := false;
  inv_no  text;
begin
  select * into o from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'order % not found', p_order_id;
  end if;

  if o.payment_status in ('paid', 'refunded') then
    return jsonb_build_object('order_id', o.id, 'already_paid', true);
  end if;

  -- Decrement stock only now. If stock ran out meanwhile, still accept the payment
  -- and flag the order so the admin can resolve it (restock or refund).
  for item in select variant_id, qty from public.order_items where order_id = o.id loop
    update public.product_variants
      set stock = stock - item.qty
      where id = item.variant_id and stock >= item.qty;
    if not found then
      short := true;
    end if;
  end loop;

  update public.products p
    set popularity_score = p.popularity_score + s.qty
    from (
      select product_id, sum(qty)::int as qty
      from public.order_items where order_id = o.id and product_id is not null
      group by product_id
    ) s
    where p.id = s.product_id;

  update public.orders
    set payment_status      = 'paid',
        status              = 'paid',
        paid_at             = now(),
        razorpay_payment_id = p_payment_id,
        stock_issue         = short,
        cancelled_at        = null,
        cancel_reason       = null,
        admin_note          = case when o.status = 'cancelled'
                                then concat_ws(E'\n', o.admin_note, 'Payment arrived after the order was auto-cancelled; order reopened.')
                                else o.admin_note end
    where id = o.id;

  insert into public.order_status_events (order_id, from_status, to_status, note)
  values (o.id, o.status, 'paid', 'Payment ' || p_payment_id || case when short then ' — STOCK SHORT' else '' end);

  inv_no := public.next_document_number('invoice', now());
  insert into public.tax_documents (document_type, order_id, document_number, financial_year, totals)
  values ('invoice', o.id, inv_no, public.financial_year(now()),
          jsonb_build_object('subtotal_paise', o.subtotal_paise,
                             'shipping_paise', o.shipping_paise,
                             'total_paise', o.total_paise));

  return jsonb_build_object('order_id', o.id, 'already_paid', false,
                            'invoice_number', inv_no, 'stock_issue', short);
end;
$$;

create or replace function public.mark_order_payment_failed(p_order_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.orders set payment_status = 'failed'
  where id = p_order_id and payment_status = 'pending'
$$;

-- Unpaid orders older than 24h → cancelled. Scheduled hourly by pg_cron.
create or replace function public.cancel_stale_orders()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int;
begin
  with stale as (
    update public.orders
      set status = 'cancelled', cancelled_at = now(), cancel_reason = 'Unpaid for 24 hours'
      where status = 'placed'
        and payment_status in ('pending', 'failed')
        and created_at < now() - interval '24 hours'
      returning id
  ), ev as (
    insert into public.order_status_events (order_id, from_status, to_status, note)
    select id, 'placed', 'cancelled', 'Auto-cancelled: unpaid for 24 hours' from stale
    returning 1
  )
  select count(*) into n from ev;
  return n;
end;
$$;

-- ── Guest access via private token link ──────────────────────────────────────────
create or replace function public.get_order_by_token(p_order_number text, p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'order_number', o.order_number,
    'status', o.status,
    'payment_status', o.payment_status,
    'customer_name', o.customer_name,
    'email', o.email,
    'phone', o.phone,
    'shipping_address', o.shipping_address,
    'subtotal_paise', o.subtotal_paise,
    'shipping_paise', o.shipping_paise,
    'total_paise', o.total_paise,
    'courier_name', o.courier_name,
    'tracking_number', o.tracking_number,
    'tracking_url', o.tracking_url,
    'created_at', o.created_at,
    'paid_at', o.paid_at,
    'has_invoice', exists (select 1 from public.tax_documents d
                           where d.order_id = o.id and d.document_type = 'invoice'),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'product_name', i.product_name, 'variant_label', i.variant_label, 'sku', i.sku,
        'qty', i.qty, 'unit_price_paise', i.unit_price_paise, 'line_total_paise', i.line_total_paise,
        'product_id', i.product_id) order by i.product_name)
      from public.order_items i where i.order_id = o.id), '[]'::jsonb)
  )
  from public.orders o
  where o.order_number = p_order_number
    and length(p_token) = 48
    and o.access_token = p_token
$$;

-- ── Admin order operations (validated + audited; money columns untouchable) ──────
-- Transitions mirror shared/order-status.ts ADMIN_TRANSITIONS.
create or replace function public.admin_update_order_status(p_order_id uuid, p_to text, p_note text default null)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  o       public.orders;
  prev    text;
  allowed text[];
begin
  if not public.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order not found'; end if;
  prev := o.status;

  allowed := case o.status
    when 'placed'  then array['cancelled']
    when 'paid'    then array['packed', 'cancelled']
    when 'packed'  then array['shipped', 'cancelled']
    when 'shipped' then array['delivered', 'cancelled']
    else array[]::text[]
  end;

  if not (p_to = any (allowed)) then
    raise exception 'Cannot change order from % to %', o.status, p_to using errcode = 'check_violation';
  end if;

  if p_to = 'shipped' and (o.courier_name is null or o.tracking_number is null) then
    raise exception 'Add the courier name and tracking number before marking as shipped'
      using errcode = 'check_violation';
  end if;

  update public.orders set
    status       = p_to,
    packed_at    = case when p_to = 'packed' then now() else packed_at end,
    shipped_at   = case when p_to = 'shipped' then now() else shipped_at end,
    delivered_at = case when p_to = 'delivered' then now() else delivered_at end,
    cancelled_at = case when p_to = 'cancelled' then now() else cancelled_at end,
    cancel_reason = case when p_to = 'cancelled' then coalesce(p_note, cancel_reason) else cancel_reason end
  where id = o.id
  returning * into o;

  insert into public.order_status_events (order_id, from_status, to_status, note, actor_id)
  values (o.id, prev, p_to, p_note, auth.uid());

  return o;
end;
$$;

create or replace function public.admin_set_tracking(
  p_order_id uuid, p_courier text, p_tracking_number text, p_tracking_url text default null
)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.orders;
begin
  if not public.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.orders set
    courier_name    = nullif(trim(p_courier), ''),
    tracking_number = nullif(trim(p_tracking_number), ''),
    tracking_url    = nullif(trim(p_tracking_url), '')
  where id = p_order_id
  returning * into o;
  if not found then raise exception 'Order not found'; end if;
  return o;
end;
$$;

create or replace function public.admin_set_order_note(p_order_id uuid, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.orders set admin_note = p_note where id = p_order_id;
end;
$$;

-- Refund already made in the Razorpay dashboard → record it here.
create or replace function public.admin_mark_refunded(p_order_id uuid, p_note text)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  o public.orders;
  prev text;
begin
  if not public.is_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order not found'; end if;
  if o.payment_status <> 'paid' then
    raise exception 'Only paid orders can be marked as refunded' using errcode = 'check_violation';
  end if;
  prev := o.status;

  update public.orders set
    payment_status = 'refunded',
    refunded_at    = now(),
    refund_note    = p_note,
    -- A delivered order that was returned keeps 'delivered'; anything else is cancelled.
    status         = case when status = 'delivered' then status else 'cancelled' end,
    cancelled_at   = case when status = 'delivered' then cancelled_at else now() end,
    cancel_reason  = case when status = 'delivered' then cancel_reason else 'Refunded' end
  where id = o.id
  returning * into o;

  insert into public.order_status_events (order_id, from_status, to_status, note, actor_id)
  values (o.id, prev, o.status, 'Marked as refunded' || coalesce(': ' || p_note, ''), auth.uid());
  return o;
end;
$$;

-- ── RLS ──────────────────────────────────────────────────────────────────────────
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_events enable row level security;
alter table public.payment_events enable row level security;
alter table public.tax_documents enable row level security;
alter table public.document_counters enable row level security;

-- No insert/update/delete policies: writes happen via service role or definer functions.
create policy "customers read own orders; admins read all" on public.orders
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

create policy "customers read own order items; admins read all" on public.order_items
  for select to authenticated
  using (
    exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid()))
    or (select public.is_admin())
  );

create policy "customers read own order events; admins read all" on public.order_status_events
  for select to authenticated
  using (
    exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid()))
    or (select public.is_admin())
  );

create policy "customers read own tax documents; admins read all" on public.tax_documents
  for select to authenticated
  using (
    exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid()))
    or (select public.is_admin())
  );

create policy "admins read payment events" on public.payment_events
  for select to authenticated using ((select public.is_admin()));

create policy "admins read document counters" on public.document_counters
  for select to authenticated using ((select public.is_admin()));

-- ── Function privileges ─────────────────────────────────────────────────────────
-- Postgres grants EXECUTE to PUBLIC by default; lock down the sensitive ones.
revoke execute on function public.mark_order_paid(uuid, text) from public, anon, authenticated;
revoke execute on function public.mark_order_payment_failed(uuid) from public, anon, authenticated;
revoke execute on function public.cancel_stale_orders() from public, anon, authenticated;
revoke execute on function public.next_document_number(text, timestamptz) from public, anon, authenticated;
revoke execute on function public.next_order_number() from public, anon, authenticated;
grant execute on function public.mark_order_paid(uuid, text) to service_role;
grant execute on function public.mark_order_payment_failed(uuid) to service_role;
grant execute on function public.cancel_stale_orders() to service_role;
grant execute on function public.next_document_number(text, timestamptz) to service_role;
grant execute on function public.next_order_number() to service_role;

revoke execute on function public.admin_update_order_status(uuid, text, text) from public, anon;
revoke execute on function public.admin_set_tracking(uuid, text, text, text) from public, anon;
revoke execute on function public.admin_set_order_note(uuid, text) from public, anon;
revoke execute on function public.admin_mark_refunded(uuid, text) from public, anon;
grant execute on function public.admin_update_order_status(uuid, text, text) to authenticated;
grant execute on function public.admin_set_tracking(uuid, text, text, text) to authenticated;
grant execute on function public.admin_set_order_note(uuid, text) to authenticated;
grant execute on function public.admin_mark_refunded(uuid, text) to authenticated;

grant execute on function public.get_order_by_token(text, text) to anon, authenticated;
