-- Al-Barakah Gadgets — Full backend (Step 8)
-- Run AFTER supabase/migrations/001_admin.sql in Supabase → SQL Editor.
-- Creates every table the brief requires, with proper foreign keys,
-- indexes, Row Level Security, and server-side order placement.
--
-- SECURITY MODEL
--  * The frontend uses ONLY the anon key (VITE_SUPABASE_ANON_KEY).
--    The service_role key must never be put in frontend code or .env.
--  * Customers read/write only their own rows (user_id = auth.uid()
--    or customer_email = auth.email()).
--  * Admins are the only writers of products, categories, coupons,
--    banners, store_settings, and other customers' orders — enforced
--    by RLS policies using public.is_admin() (profiles.role).
--  * Orders are created ONLY through public.place_order() (SECURITY
--    DEFINER): it locks product rows, validates stock server-side,
--    computes all money server-side, decrements inventory, and rolls
--    back on any failure. A client can never invent a total or buy
--    more than the stock allows.
--  * Cancelling restores stock through public.cancel_order(), which
--    checks is_admin() itself.
--
-- If Supabase is not connected, the app keeps working in labelled
-- demo mode and the Admin → Dashboard shows exactly what is missing
-- (see src/lib/supabaseDb.ts → getBackendStatus()).

-- ---------------------------------------------------------------------
-- 0. Helpers (idempotent)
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

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create sequence if not exists public.order_seq;

-- ---------------------------------------------------------------------
-- 1. profiles (created in 001 — make sure it exists here too)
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

-- ---------------------------------------------------------------------
-- 2. categories
-- ---------------------------------------------------------------------
create table if not exists public.categories (
  id text primary key,
  name text not null,
  slug text not null unique,
  tagline text not null default '',
  icon text not null default 'package',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.categories enable row level security;
drop policy if exists "categories: public read" on public.categories;
create policy "categories: public read" on public.categories
  for select using (is_active = true or public.is_admin());
drop policy if exists "categories: admin write" on public.categories;
create policy "categories: admin write" on public.categories
  for all using (public.is_admin()) with check (public.is_admin());
create index if not exists categories_active_idx on public.categories (is_active, sort_order);

-- ---------------------------------------------------------------------
-- 3. products — final shape (migrates the 001 table in place)
-- ---------------------------------------------------------------------
create table if not exists public.products (
  id text primary key,
  name text not null,
  slug text,
  description text not null default '',
  price numeric not null check (price > 0),
  compare_at_price numeric,
  category_id text not null default 'other',
  brand text not null default '',
  sku text,
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  specifications jsonb not null default '[]'::jsonb,
  is_featured boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  rating numeric not null default 4.5,
  reviews integer not null default 0,
  sold integer not null default 0,
  badge text,
  is_new boolean not null default false,
  is_best_seller boolean not null default false,
  image text,
  image_label text not null default '',
  icon text not null default 'package'
);
-- Migrate a 001-shaped products table to the final shape.
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'products' and column_name = 'old_price') then
    alter table public.products rename column old_price to compare_at_price;
  end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'products' and column_name = 'stock') then
    alter table public.products rename column stock to stock_quantity;
  end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'products' and column_name = 'category') then
    alter table public.products drop column if exists category;
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'products' and column_name = 'slug') then
    alter table public.products add column slug text;
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'products' and column_name = 'sku') then
    alter table public.products add column sku text;
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'products' and column_name = 'specifications') then
    alter table public.products add column specifications jsonb not null default '[]'::jsonb;
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'products' and column_name = 'is_featured') then
    alter table public.products add column is_featured boolean not null default false;
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'products' and column_name = 'is_active') then
    alter table public.products add column is_active boolean not null default true;
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'products' and column_name = 'updated_at') then
    alter table public.products add column updated_at timestamptz not null default now();
  end if;
  -- 001 created created_at as date; widen to timestamptz.
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'products' and column_name = 'created_at' and data_type = 'date') then
    alter table public.products alter column created_at type timestamptz using created_at::timestamptz;
  end if;
end $$;
-- Backfill slugs from names where missing, then enforce uniqueness.
update public.products set slug = lower(regexp_replace(regexp_replace(name, '[^a-zA-Z0-9]+', '-', 'g'), '(^-|-$)', '', 'g')) where slug is null;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'products_slug_unique') then
    alter table public.products add constraint products_slug_unique unique (slug);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'products_sku_unique') then
    alter table public.products add constraint products_sku_unique unique (sku);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'products_category_fk') then
    alter table public.products add constraint products_category_fk foreign key (category_id) references public.categories (id) on delete restrict;
  end if;
end $$;
alter table public.products enable row level security;
drop policy if exists "products: public read" on public.products;
create policy "products: public read" on public.products
  for select using (is_active = true or public.is_admin());
drop policy if exists "products: admin write" on public.products;
create policy "products: admin write" on public.products
  for all using (public.is_admin()) with check (public.is_admin());
create index if not exists products_category_idx on public.products (category_id);
create index if not exists products_active_featured_idx on public.products (is_active, is_featured);
drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at before update on public.products
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 4. product_images
-- ---------------------------------------------------------------------
create table if not exists public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references public.products (id) on delete cascade,
  url text not null,
  sort_order integer not null default 0,
  is_primary boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.product_images enable row level security;
drop policy if exists "product_images: public read" on public.product_images;
create policy "product_images: public read" on public.product_images for select using (true);
drop policy if exists "product_images: admin write" on public.product_images;
create policy "product_images: admin write" on public.product_images
  for all using (public.is_admin()) with check (public.is_admin());
create index if not exists product_images_product_idx on public.product_images (product_id, sort_order);

-- ---------------------------------------------------------------------
-- 5. orders — final shape (migrates the 001 table in place)
--    id is the order number itself (text, e.g. ABG-20261128-0001),
--    matching the app's local Order.id; order_number is kept as its
--    own unique column so the API shape matches the brief exactly.
-- ---------------------------------------------------------------------
create table if not exists public.orders (
  id text primary key,
  order_number text not null unique,
  user_id uuid references auth.users (id) on delete set null,
  customer_name text not null,
  customer_phone text not null,
  customer_email text,
  delivery_address jsonb not null default '{}'::jsonb,
  subtotal numeric not null default 0,
  discount numeric not null default 0,
  delivery_charge numeric not null default 0,
  total_amount numeric not null default 0,
  payment_method text not null,
  payment_status text not null default 'Unpaid' check (payment_status in ('Paid', 'Unpaid', 'Refunded')),
  order_status text not null default 'Confirmed'
    check (order_status in ('Confirmed', 'Payment Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled')),
  created_at timestamptz not null default now()
);
-- Migrate a 001-shaped orders table (jsonb customer/delivery/items/totals, text id, status).
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'orders' and column_name = 'status') then
    alter table public.orders rename column status to order_status;
  end if;
  -- 001 named the timestamp placed_at; the final shape calls it created_at.
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'orders' and column_name = 'placed_at')
     and not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'orders' and column_name = 'created_at') then
    alter table public.orders rename column placed_at to created_at;
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'orders' and column_name = 'order_number') then
    alter table public.orders add column order_number text;
    update public.orders set order_number = id where order_number is null;
    alter table public.orders alter column order_number set not null;
    alter table public.orders add constraint orders_number_unique unique (order_number);
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'orders' and column_name = 'user_id') then
    alter table public.orders add column user_id uuid references auth.users (id) on delete set null;
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'orders' and column_name = 'customer_name') then
    alter table public.orders add column customer_name text;
    update public.orders set customer_name = coalesce(customer ->> 'name', 'Customer') where customer_name is null;
    alter table public.orders alter column customer_name set not null;
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'orders' and column_name = 'customer_phone') then
    alter table public.orders add column customer_phone text;
    update public.orders set customer_phone = coalesce(customer ->> 'phone', '') where customer_phone is null;
    alter table public.orders alter column customer_phone set not null;
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'orders' and column_name = 'customer_email') then
    alter table public.orders add column customer_email text;
    update public.orders set customer_email = customer ->> 'email';
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'orders' and column_name = 'delivery_address') then
    alter table public.orders add column delivery_address jsonb not null default '{}'::jsonb;
    update public.orders set delivery_address = coalesce(delivery, '{}'::jsonb);
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'orders' and column_name = 'subtotal') then
    alter table public.orders add column subtotal numeric not null default 0;
    update public.orders set subtotal = coalesce((totals ->> 'subtotal')::numeric, 0);
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'orders' and column_name = 'discount') then
    alter table public.orders add column discount numeric not null default 0;
    update public.orders set discount = coalesce((totals ->> 'discount')::numeric, 0);
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'orders' and column_name = 'delivery_charge') then
    alter table public.orders add column delivery_charge numeric not null default 0;
    update public.orders set delivery_charge = coalesce((totals ->> 'delivery')::numeric, 0);
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'orders' and column_name = 'total_amount') then
    alter table public.orders add column total_amount numeric not null default 0;
    update public.orders set total_amount = coalesce((totals ->> 'total')::numeric, 0);
  end if;
end $$;
alter table public.orders enable row level security;
drop policy if exists "orders: admin all" on public.orders;
create policy "orders: admin all" on public.orders
  for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "orders: customer own read" on public.orders;
create policy "orders: customer own read" on public.orders
  for select using (user_id = auth.uid() or customer_email = auth.email());
-- No direct-insert policy: orders are created only via place_order().
create index if not exists orders_user_idx on public.orders (user_id, created_at desc);
create index if not exists orders_status_idx on public.orders (order_status, created_at desc);

-- ---------------------------------------------------------------------
-- 6. order_items
-- ---------------------------------------------------------------------
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id text not null references public.orders (id) on delete cascade,
  product_id text not null references public.products (id) on delete restrict,
  product_name text not null,
  unit_price numeric not null check (unit_price >= 0),
  quantity integer not null check (quantity > 0),
  created_at timestamptz not null default now()
);
alter table public.order_items enable row level security;
drop policy if exists "order_items: admin all" on public.order_items;
create policy "order_items: admin all" on public.order_items
  for all using (public.is_admin()) with check (public.is_admin());
drop policy if exists "order_items: customer own read" on public.order_items;
create policy "order_items: customer own read" on public.order_items
  for select using (
    exists (
      select 1 from public.orders o
      where o.id = order_items.order_id
        and (o.user_id = auth.uid() or o.customer_email = auth.email())
    )
  );
create index if not exists order_items_order_idx on public.order_items (order_id);

-- ---------------------------------------------------------------------
-- 7. addresses
-- ---------------------------------------------------------------------
create table if not exists public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  label text not null default 'Home',
  recipient_name text not null,
  phone text not null,
  division text not null,
  district text not null,
  area text not null,
  address text not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.addresses enable row level security;
drop policy if exists "addresses: own all" on public.addresses;
create policy "addresses: own all" on public.addresses
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "addresses: admin all" on public.addresses;
create policy "addresses: admin all" on public.addresses
  for all using (public.is_admin()) with check (public.is_admin());
create index if not exists addresses_user_idx on public.addresses (user_id, is_default);

-- ---------------------------------------------------------------------
-- 8. wishlists
-- ---------------------------------------------------------------------
create table if not exists public.wishlists (
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id text not null references public.products (id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (user_id, product_id)
);
alter table public.wishlists enable row level security;
drop policy if exists "wishlists: own all" on public.wishlists;
create policy "wishlists: own all" on public.wishlists
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "wishlists: admin read" on public.wishlists;
create policy "wishlists: admin read" on public.wishlists
  for select using (public.is_admin());
create index if not exists wishlists_user_idx on public.wishlists (user_id);

-- ---------------------------------------------------------------------
-- 9. reviews
-- ---------------------------------------------------------------------
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references public.products (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  reviewer_name text not null,
  rating integer not null check (rating between 1 and 5),
  review_text text not null,
  is_visible boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.reviews enable row level security;
drop policy if exists "reviews: public read visible" on public.reviews;
create policy "reviews: public read visible" on public.reviews
  for select using (is_visible = true or public.is_admin());
drop policy if exists "reviews: customer insert" on public.reviews;
create policy "reviews: customer insert" on public.reviews
  for insert with check (user_id = auth.uid());
drop policy if exists "reviews: own update" on public.reviews;
create policy "reviews: own update" on public.reviews
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "reviews: admin all" on public.reviews;
create policy "reviews: admin all" on public.reviews
  for all using (public.is_admin()) with check (public.is_admin());
create index if not exists reviews_product_idx on public.reviews (product_id, is_visible, created_at desc);

-- ---------------------------------------------------------------------
-- 10. coupons (created in 001 — make sure it exists here too)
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
-- 11. banners (created in 001 — make sure it exists here too)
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
-- 12. store_settings (one row, id = 1)
-- ---------------------------------------------------------------------
create table if not exists public.store_settings (
  id integer primary key check (id = 1),
  phone text not null default '+880 1000-000000',
  email text not null default 'hello@albarakahgadgets.com',
  address text not null default 'Dhaka, Bangladesh',
  facebook text not null default '#',
  instagram text not null default '#',
  youtube text not null default '#',
  whatsapp text not null default '#',
  free_delivery_over numeric not null default 3000,
  delivery_fee numeric not null default 60,
  featured_ids text[] not null default '{}',
  home_category_ids text[] not null default '{}',
  updated_at timestamptz not null default now()
);
insert into public.store_settings (id) values (1) on conflict (id) do nothing;
alter table public.store_settings enable row level security;
drop policy if exists "store_settings: public read" on public.store_settings;
create policy "store_settings: public read" on public.store_settings for select using (true);
drop policy if exists "store_settings: admin write" on public.store_settings;
create policy "store_settings: admin write" on public.store_settings
  for all using (public.is_admin()) with check (public.is_admin());
drop trigger if exists store_settings_set_updated_at on public.store_settings;
create trigger store_settings_set_updated_at before update on public.store_settings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------
-- 13. place_order — secure, atomic order creation (server-side)
-- ---------------------------------------------------------------------
-- p_items: jsonb array of {"product_id": text, "quantity": int}
-- p_customer: {"name": text, "phone": text, "email": text | null}
-- p_delivery: {"division": text, "district": text, "area": text, "address": text, "notes": text | null}
-- Returns the created order as jsonb, or raises an exception
-- (insufficient stock, inactive product, invalid coupon) — in which
-- case nothing is written.
create or replace function public.place_order(
  p_user_id uuid,
  p_customer jsonb,
  p_delivery jsonb,
  p_items jsonb,
  p_payment_method text,
  p_coupon_code text default null
)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_order_id text;
  v_order_number text;
  v_subtotal numeric := 0;
  v_items_total numeric := 0;
  v_coupon_discount numeric := 0;
  v_delivery numeric := 0;
  v_total numeric := 0;
  v_free_over numeric := 3000;
  v_fee numeric := 60;
  v_coupon record;
  v_item jsonb;
  v_product record;
  v_qty integer;
  v_order_status text;
  v_effective_user uuid;
begin
  -- Caller check: a signed-in customer may only order as themself.
  if p_user_id is not null and auth.uid() is not null and p_user_id <> auth.uid() then
    raise exception 'Not authorized to order for another user';
  end if;
  v_effective_user := coalesce(p_user_id, auth.uid());

  if p_payment_method not in ('cod', 'bkash', 'nagad') then
    raise exception 'Invalid payment method';
  end if;
  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'Order must contain at least one item';
  end if;

  -- Delivery rules come from the store settings (server-side).
  select free_delivery_over, delivery_fee into v_free_over, v_fee
  from public.store_settings where id = 1;

  -- Validate + lock every product row, compute money server-side.
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item ->> 'quantity')::integer;
    if v_qty is null or v_qty <= 0 then
      raise exception 'Invalid quantity for product %', (v_item ->> 'product_id');
    end if;
    select * into v_product
    from public.products
    where id = (v_item ->> 'product_id')
    for update;
    if not found then
      raise exception 'Product not found: %', (v_item ->> 'product_id');
    end if;
    if not v_product.is_active then
      raise exception 'Product is not available: %', v_product.name;
    end if;
    if v_product.stock_quantity < v_qty then
      raise exception 'Not enough stock for % (only % left)', v_product.name, v_product.stock_quantity;
    end if;
    v_subtotal := v_subtotal + coalesce(v_product.compare_at_price, v_product.price) * v_qty;
    v_items_total := v_items_total + v_product.price * v_qty;
  end loop;

  -- Coupon (validated server-side; usage is incremented only on success).
  if p_coupon_code is not null and btrim(p_coupon_code) <> '' then
    select * into v_coupon
    from public.coupons
    where upper(code) = upper(btrim(p_coupon_code)) and active = true
      and (expires_at is null or expires_at > now());
    if not found then
      raise exception 'Invalid or expired coupon code';
    end if;
    if v_coupon.min_order > v_items_total then
      raise exception 'Coupon needs a minimum order of %', v_coupon.min_order;
    end if;
    if v_coupon.type = 'percent' then
      v_coupon_discount := round(v_items_total * v_coupon.value / 100);
    else
      v_coupon_discount := least(v_coupon.value, v_items_total);
    end if;
  end if;

  v_delivery := case
    when v_items_total - v_coupon_discount <= 0 then 0
    when v_items_total - v_coupon_discount >= v_free_over then 0
    else v_fee
  end;
  v_total := v_items_total - v_coupon_discount + v_delivery;
  v_order_status := case when p_payment_method = 'cod' then 'Confirmed' else 'Payment Pending' end;
  v_order_number := 'ABG-' || to_char(now(), 'YYYYMMDD') || '-' || lpad(nextval('order_seq')::text, 4, '0');
  v_order_id := v_order_number;

  insert into public.orders (
    id, order_number, user_id, customer_name, customer_phone, customer_email,
    delivery_address, subtotal, discount, delivery_charge, total_amount,
    payment_method, payment_status, order_status
  ) values (
    v_order_id, v_order_number, v_effective_user,
    p_customer ->> 'name', p_customer ->> 'phone', nullif(p_customer ->> 'email', ''),
    p_delivery,
    v_subtotal, (v_subtotal - v_items_total) + v_coupon_discount, v_delivery, v_total,
    p_payment_method, 'Unpaid', v_order_status
  ) returning id into v_order_id;

  -- Line items + inventory (the rows are already locked above).
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item ->> 'quantity')::integer;
    select * into v_product from public.products where id = (v_item ->> 'product_id');
    insert into public.order_items (order_id, product_id, product_name, unit_price, quantity)
    values (v_order_id, v_product.id, v_product.name, v_product.price, v_qty);
    update public.products
      set stock_quantity = stock_quantity - v_qty, sold = sold + v_qty
      where id = v_product.id;
  end loop;

  if p_coupon_code is not null and btrim(p_coupon_code) <> '' then
    update public.coupons set usage_count = usage_count + 1 where id = v_coupon.id;
  end if;

  return jsonb_build_object(
    'id', v_order_id,
    'order_number', v_order_number,
    'order_status', v_order_status,
    'payment_status', 'Unpaid',
    'subtotal', v_subtotal,
    'discount', (v_subtotal - v_items_total) + v_coupon_discount,
    'delivery_charge', v_delivery,
    'total_amount', v_total
  );
end;
$$;

-- ---------------------------------------------------------------------
-- 14. cancel_order — admin-only, restores stock
-- ---------------------------------------------------------------------
create or replace function public.cancel_order(p_order_id text)
returns boolean
language plpgsql
security definer
as $$
declare
  v_status text;
  v_payment text;
  v_item record;
begin
  if not public.is_admin() then
    raise exception 'Not authorized — admin access required';
  end if;
  select order_status, payment_status into v_status, v_payment
  from public.orders where id = p_order_id;
  if not found then
    raise exception 'Order not found';
  end if;
  if v_status = 'Cancelled' then
    return false;
  end if;
  -- Restore stock for every line item.
  for v_item in select product_id, quantity from public.order_items where order_id = p_order_id loop
    update public.products
      set stock_quantity = stock_quantity + v_item.quantity,
          sold = greatest(0, sold - v_item.quantity)
      where id = v_item.product_id;
  end loop;
  update public.orders
    set order_status = 'Cancelled',
        payment_status = case when v_payment = 'Paid' then 'Refunded' else v_payment end
    where id = p_order_id;
  return true;
end;
$$;

-- ---------------------------------------------------------------------
-- 14b. cancel_own_order — a customer cancelling their own order
-- (Pending / Confirmed only). Restores stock, same as cancel_order.
-- ---------------------------------------------------------------------
create or replace function public.cancel_own_order(p_order_id text)
returns boolean
language plpgsql
security definer
as $$
declare
  v_status text;
  v_user uuid;
  v_email text;
  v_item record;
begin
  select order_status, user_id, customer_email into v_status, v_user, v_email
  from public.orders where id = p_order_id;
  if not found then
    raise exception 'Order not found';
  end if;
  -- The caller must own the order: same auth user, or the same email.
  -- An order with neither a user nor an email can never be cancelled
  -- through this function (only an admin can cancel it).
  if not ((v_user is not null and v_user = auth.uid())
          or (v_email is not null and v_email = auth.email())) then
    raise exception 'Not authorized — this order belongs to another account';
  end if;
  if v_status not in ('Confirmed', 'Payment Pending') then
    raise exception 'This order can no longer be cancelled';
  end if;
  for v_item in select product_id, quantity from public.order_items where order_id = p_order_id loop
    update public.products
      set stock_quantity = stock_quantity + v_item.quantity,
          sold = greatest(0, sold - v_item.quantity)
      where id = v_item.product_id;
  end loop;
  update public.orders set order_status = 'Cancelled' where id = p_order_id;
  return true;
end;
$$;

-- ---------------------------------------------------------------------
-- 15. Product images bucket (Storage) — from 001, ensured here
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

-- How to make someone an admin (run after they register once):
--   update public.profiles set role = 'admin' where email = 'you@example.com';
