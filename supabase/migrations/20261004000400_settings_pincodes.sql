-- ─────────────────────────────────────────────────────────────────────────────
-- Store settings (single row) and pincode allow/deny list.
-- Anything pending client / CA confirmation is a setting, never hard-coded.
-- ─────────────────────────────────────────────────────────────────────────────

-- Public settings: everything here is safe to show on the storefront or invoice.
create table public.store_settings (
  id                       smallint primary key default 1 check (id = 1),

  -- Identity (legal name + GSTIN pending from client / CA)
  store_name               text not null default 'House of Gehna',
  legal_name               text not null default 'House of Gehna',
  gstin                    text check (gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$'),
  address_line             text not null default '431 B, Bhopalpura Main Rd, Near Lotus Showroom, Ashok Nagar',
  city                     text not null default 'Udaipur',
  state                    text not null default 'Rajasthan',
  state_code               text not null default '08' check (state_code ~ '^[0-9]{2}$'),
  pincode                  text not null default '313001',
  phone                    text not null default '+91 99509 16244',
  contact_email            text,

  -- Invoicing (format approved: HOG/26-27/0001; credit notes HCN/26-27/0001 — schema only)
  invoice_prefix           text not null default 'HOG' check (invoice_prefix ~ '^[A-Z0-9]{1,5}$'),
  credit_note_prefix       text not null default 'HCN' check (credit_note_prefix ~ '^[A-Z0-9]{1,5}$'),
  gst_rounding             text not null default 'line' check (gst_rounding in ('line', 'invoice')),
  collect_buyer_gstin      boolean not null default false,

  -- Shipping: free across Rajasthan (built into price). Non-zero fee → taxed invoice line.
  shipping_fee_paise       bigint not null default 0 check (shipping_fee_paise >= 0),
  shipping_sac             text not null default '996812' check (shipping_sac ~ '^[0-9]{4,8}$'),
  shipping_gst_rate        numeric(5, 2) not null default 3.00 check (shipping_gst_rate between 0 and 28),
  default_eta_text         text not null default 'Delivered in 3–5 working days',

  -- Storefront content
  announcement_messages    text[] not null default array[
    'Free delivery across Rajasthan',
    'Hallmarked 92.5 sterling silver',
    'Visit our showroom in Ashok Nagar, Udaipur'
  ],
  google_rating            numeric(2, 1) not null default 4.9 check (google_rating between 0 and 5),
  google_review_count      int not null default 83 check (google_review_count >= 0),
  google_maps_url          text not null default 'https://maps.google.com/?q=House+of+Gehna+Ashok+Nagar+Udaipur',
  instagram_url            text not null default 'https://www.instagram.com/house_of_gehna_udaipur/',
  instagram_followers_text text not null default '81.4k',

  -- Consumer Protection (E-Commerce) Rules 2020
  grievance_officer_name   text,
  grievance_officer_email  text,
  grievance_officer_phone  text,

  -- Policy pages (markdown). Drafted with [TO CONFIRM] placeholders in Phase 2.
  policy_shipping          text not null default '',
  policy_returns           text not null default '',
  policy_privacy           text not null default '',
  policy_terms             text not null default '',

  updated_at               timestamptz not null default now()
);

-- Admin-only settings.
create table public.private_settings (
  id                       smallint primary key default 1 check (id = 1),
  owner_notification_email text,
  low_stock_threshold      int not null default 2 check (low_stock_threshold >= 0),
  updated_at               timestamptz not null default now()
);

insert into public.store_settings (id) values (1);
insert into public.private_settings (id) values (1);

create trigger store_settings_updated_at before update on public.store_settings
  for each row execute function public.set_updated_at();
create trigger private_settings_updated_at before update on public.private_settings
  for each row execute function public.set_updated_at();

alter table public.store_settings enable row level security;
alter table public.private_settings enable row level security;

create policy "public reads store settings" on public.store_settings
  for select to anon, authenticated using (true);
create policy "admins update store settings" on public.store_settings
  for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "admins read private settings" on public.private_settings
  for select to authenticated using ((select public.is_admin()));
create policy "owner updates private settings" on public.private_settings
  for update to authenticated
  using ((select public.is_owner())) with check ((select public.is_owner()));

-- Pincodes ------------------------------------------------------------------------
-- Default rule: every Rajasthan pincode (301001–345999) is serviceable.
-- 'deny' blocks one; 'allow' only adds a custom ETA (it cannot add non-Rajasthan pins).
create table public.pincodes (
  pincode    text primary key check (public.is_rajasthan_pincode(pincode)),
  rule       text not null check (rule in ('allow', 'deny')),
  eta_text   text check (length(eta_text) <= 80),
  note       text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger pincodes_updated_at before update on public.pincodes
  for each row execute function public.set_updated_at();

alter table public.pincodes enable row level security;

create policy "public reads pincodes" on public.pincodes
  for select to anon, authenticated using (true);
create policy "admins write pincodes" on public.pincodes
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- Mirrors shared/pincode.ts checkServiceability(). Used by create-order and the UI.
create or replace function public.check_pincode(p_pincode text)
returns table (serviceable boolean, reason text, eta_text text)
language plpgsql
stable
set search_path = ''
as $$
declare
  pin  text := regexp_replace(coalesce(p_pincode, ''), '\s', '', 'g');
  r    public.pincodes;
  eta  text;
begin
  if pin !~ '^[1-9][0-9]{5}$' then
    return query select false, 'invalid'::text, null::text; return;
  end if;
  if not public.is_rajasthan_pincode(pin) then
    return query select false, 'outside_rajasthan'::text, null::text; return;
  end if;
  select * into r from public.pincodes where pincode = pin;
  if found and r.rule = 'deny' then
    return query select false, 'blocked'::text, null::text; return;
  end if;
  select default_eta_text into eta from public.store_settings where id = 1;
  return query select true, null::text, coalesce(case when found then r.eta_text end, eta);
end;
$$;
