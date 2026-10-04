-- ─────────────────────────────────────────────────────────────────────────────
-- Foundation: extensions, shared helpers, admin roles.
-- Conventions: money in integer paise (bigint); text + CHECK instead of enums
-- (easier to evolve); RLS enabled on every table, deny by default.
-- ─────────────────────────────────────────────────────────────────────────────

create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- updated_at maintenance -------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Slug and pincode helpers (immutable, usable in CHECK constraints) ------------
create or replace function public.is_valid_slug(s text)
returns boolean
language sql
immutable
set search_path = ''
as $$ select s ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(s) <= 120 $$;

-- Mirrors shared/pincode.ts isRajasthanPincode().
create or replace function public.is_rajasthan_pincode(p text)
returns boolean
language sql
immutable
set search_path = ''
as $$ select p ~ '^[1-9][0-9]{5}$' and p::int between 301001 and 345999 $$;

-- Indian financial year label for a timestamp, in IST: 2026-10-04 → '26-27'.
create or replace function public.financial_year(at timestamptz)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when extract(month from (at at time zone 'Asia/Kolkata')) >= 4
      then to_char(at at time zone 'Asia/Kolkata', 'YY') || '-'
           || to_char((at at time zone 'Asia/Kolkata') + interval '1 year', 'YY')
    else to_char((at at time zone 'Asia/Kolkata') - interval '1 year', 'YY') || '-'
         || to_char(at at time zone 'Asia/Kolkata', 'YY')
  end
$$;

-- Admin roles --------------------------------------------------------------------
-- Admins sign in with email + password (Supabase Auth). A row here grants access.
-- 'owner' manages settings and other admins; 'staff' runs day-to-day operations.
create table public.admin_users (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  role       text not null default 'staff' check (role in ('owner', 'staff')),
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admin_users where user_id = (select auth.uid()))
$$;

create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_users where user_id = (select auth.uid()) and role = 'owner'
  )
$$;

create policy "admins read own row; owner reads all"
  on public.admin_users for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_owner()));

create policy "owner manages admins"
  on public.admin_users for all to authenticated
  using ((select public.is_owner()))
  with check ((select public.is_owner()));
