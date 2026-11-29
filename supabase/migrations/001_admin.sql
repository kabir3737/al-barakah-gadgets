-- Al-Barakah Gadgets — Admin backend (Step 7)
-- Run in Supabase → SQL Editor (once). Creates the tables the admin
-- dashboard mirrors into, plus Row Level Security so that only
-- administrators can write — the frontend role check is only for
-- display and never grants access by itself.
--
-- HOW TO MAKE SOMEONE AN ADMIN (after they register and sign in once):
--   update public.profiles set role = 'admin' where email = 'you@example.com';
-- Or set VITE_ADMIN_EMAILS in .env (comma-separated) for a quick bootstrap.

-- ---------------------------------------------------------------------
-- profiles — one row per auth user (role: 'admin' | 'customer')
-- NOTE: the table comes FIRST — is_admin() below is a LANGUAGE sql
-- function, so Postgres checks its body when it is created, and the
-- body reads this table. (Creating the function first fails with
-- "relation public.profiles does not exist".)
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text,
  phone text,
  role text not null default 'customer' check (role in ('admin', 'customer')),
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

-- ---------------------------------------------------------------------
-- Helper: is the signed-in user an admin?
-- ---------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

drop policy if exists "profiles: own read" on public.profiles;
create policy "profiles: own read" on public.profiles
  for select using (id = auth.uid() or public.is_admin());

drop policy if exists "profiles: own update" on public.profiles;
create policy "profiles: own update" on public.profiles
  for update using (id = auth.uid())
  with check (id = auth.uid() and role = 'customer');

drop policy if exists "profiles: admin all" on public.profiles;
create policy "profiles: admin all" on public.profiles
  for all using (public.is_admin()) with check (public.is_admin());

-- Auto-create a profile row when a user signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
as $$
begin
  insert into public.profiles (id, email, full_name, phone)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'phone', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- products
-- ---------------------------------------------------------------------
create table if not exists public.products (
  id text primary key,
  name text not null,
  brand text not null,
  category_id text not null,
  category text not null,
  price numeric not null check (price > 0),
  old_price numeric,
  rating numeric not null default 4.5,
  reviews integer not null default 0,
  stock integer not null default 0 check (stock >= 0),
  sold integer not null default 0,
  created_at date not null default current_date,
  badge text,
  featured boolean not null default false,
  is_new boolean not null default false,
  is_best_seller boolean not null default false,
  image text,
  image_label text not null default '',
  icon text not null default 'package',
  description text not null default '',
  specs jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.products enable row level security;

drop policy if exists "products: public read" on public.products;
create policy "products: public read" on public.products for select using (true);

drop policy if exists "products: admin write" on public.products;
create policy "products: admin write" on public.products
  for all using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- orders (items / customer / delivery / totals stored as jsonb,
-- matching the app's Order shape)
-- ---------------------------------------------------------------------
create table if not exists public.orders (
  id text primary key,
  placed_at timestamptz not null default now(),
  customer jsonb not null,
  delivery jsonb not null,
  items jsonb not null default '[]'::jsonb,
  payment_method text not null,
  status text not null default 'Confirmed'
    check (status in ('Confirmed', 'Payment Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled')),
  payment_status text check (payment_status in ('Paid', 'Unpaid', 'Refunded')),
  tracking_number text,
  totals jsonb not null,
  sample boolean not null default false
);
alter table public.orders enable row level security;

drop policy if exists "orders: admin all" on public.orders;
create policy "orders: admin all" on public.orders
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "orders: customer own read" on public.orders;
create policy "orders: customer own read" on public.orders
  for select using (customer ->> 'email' = auth.email());

drop policy if exists "orders: customer insert" on public.orders;
create policy "orders: customer insert" on public.orders
  for insert with check (customer ->> 'email' = auth.email());

-- ---------------------------------------------------------------------
-- coupons
-- ---------------------------------------------------------------------
create table if not exists public.coupons (
  id text primary key,
  code text not null unique,
  type text not null check (type in ('percent', 'fixed')),
  value numeric not null check (value > 0),
  min_order numeric not null default 0,
  expires_at timestamptz,
  active boolean not null default true,
  usage_count integer not null default 0
);
alter table public.coupons enable row level security;

drop policy if exists "coupons: public read active" on public.coupons;
create policy "coupons: public read active" on public.coupons
  for select using (active = true);

drop policy if exists "coupons: admin write" on public.coupons;
create policy "coupons: admin write" on public.coupons
  for all using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- banners (homepage promotional banners)
-- ---------------------------------------------------------------------
create table if not exists public.banners (
  id text primary key,
  eyebrow text not null default '',
  title text not null,
  highlight text not null default '',
  subtitle text not null default '',
  cta_text text not null default 'Shop Now',
  cta_link text not null default '/shop',
  image text,
  show_countdown boolean not null default false,
  active boolean not null default true,
  sort_order integer not null default 0
);
alter table public.banners enable row level security;

drop policy if exists "banners: public read active" on public.banners;
create policy "banners: public read active" on public.banners
  for select using (active = true);

drop policy if exists "banners: admin write" on public.banners;
create policy "banners: admin write" on public.banners
  for all using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- Product images bucket (Storage)
-- Run in Supabase → Storage, or via the SQL below (bucket first).
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

drop policy if exists "product-images: public read" on storage.objects;
create policy "product-images: public read" on storage.objects
  for select using (bucket_id = 'product-images');

drop policy if exists "product-images: admin write" on storage.objects;
create policy "product-images: admin write" on storage.objects
  for all using (bucket_id = 'product-images' and public.is_admin())
  with check (bucket_id = 'product-images' and public.is_admin());
