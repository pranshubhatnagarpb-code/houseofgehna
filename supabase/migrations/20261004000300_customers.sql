-- ─────────────────────────────────────────────────────────────────────────────
-- Customers: profiles, wishlist, reviews.
-- ─────────────────────────────────────────────────────────────────────────────

create table public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  full_name  text check (length(full_name) <= 120),
  phone      text check (phone ~ '^[6-9][0-9]{9}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, nullif(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Wishlist (guests keep theirs in localStorage; merged here on login) -------------
create table public.wishlist_items (
  user_id    uuid not null references auth.users (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

-- Reviews -------------------------------------------------------------------------
-- Verified buyers only (a delivered order containing the product); published after
-- admin approval. Seeded demo reviews have user_id null and is_demo = true.
create table public.reviews (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.products (id) on delete cascade,
  user_id     uuid references auth.users (id) on delete set null,
  rating      smallint not null check (rating between 1 and 5),
  title       text not null default '' check (length(title) <= 120),
  body        text not null default '' check (length(body) <= 2000),
  author_name text not null check (length(author_name) between 1 and 60),
  status      text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  is_demo     boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, product_id)
);

create index reviews_product_idx on public.reviews (product_id, status);
create index reviews_pending_idx on public.reviews (created_at) where status = 'pending';

create trigger reviews_updated_at before update on public.reviews
  for each row execute function public.set_updated_at();

-- Keep products.rating_avg / rating_count in sync with APPROVED reviews.
create or replace function public.refresh_product_rating()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  pid uuid;
begin
  for pid in
    select distinct x from unnest(array[
      case when tg_op <> 'INSERT' then old.product_id end,
      case when tg_op <> 'DELETE' then new.product_id end
    ]) as x where x is not null
  loop
    update public.products p
    set rating_avg   = coalesce(s.avg, 0),
        rating_count = coalesce(s.cnt, 0)
    from (
      select round(avg(rating)::numeric, 1) as avg, count(*)::int as cnt
      from public.reviews
      where product_id = pid and status = 'approved'
    ) s
    where p.id = pid;
  end loop;
  return null;
end;
$$;

create trigger reviews_refresh_rating
  after insert or update of status, rating, product_id or delete on public.reviews
  for each row execute function public.refresh_product_rating();

-- RLS ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.wishlist_items enable row level security;
alter table public.reviews enable row level security;

create policy "users read own profile; admins read all" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));
create policy "users update own profile" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "users manage own wishlist" on public.wishlist_items
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "admins read wishlists" on public.wishlist_items
  for select to authenticated
  using ((select public.is_admin()));

create policy "public reads approved reviews" on public.reviews
  for select to anon, authenticated
  using (status = 'approved' or user_id = (select auth.uid()) or (select public.is_admin()));
-- Insert policy is added in the orders migration (needs has_purchased()).
create policy "admins moderate reviews" on public.reviews
  for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
