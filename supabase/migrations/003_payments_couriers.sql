-- ============================================================
-- Al-Barakah Gadgets — Migration 003
-- Real payments (SSLCommerz / bKash / Nagad) + couriers
-- (Steadfast / Pathao) + zone-based delivery charges.
--
-- Run AFTER 001_admin.sql and 002_full_backend.sql, in the
-- Supabase Dashboard → SQL Editor.
--
-- What this adds:
--   * payments table — every payment attempt, its gateway
--     reference, amount and status (server-side only writes).
--   * orders.courier / delivery_status / consignment_id /
--     courier_fee — courier booking + tracking on the order.
--   * store_settings.inside_dhaka_fee / outside_dhaka_fee —
--     admin-configurable delivery charges per zone.
--   * place_order() is replaced with a zone-aware version:
--     district "Dhaka" = inside Dhaka, everything else = outside.
--     'sslcommerz' joins the accepted payment methods.
--   * apply_payment_result() — idempotent settlement called by
--     the payments-callback Edge Function. A payment that is
--     already terminal (paid / failed / cancelled / refunded)
--     is never applied twice, and an order can only ever be
--     marked Paid once.
--
-- HONEST STATUS: this migration only creates the structure.
-- Nothing is live until real gateway/courier credentials are
-- set as Supabase Edge Function secrets (see
-- supabase/functions/README.md) and sandbox tests pass.
-- ============================================================

-- ------------------------------------------------------------
-- 1. payments table
-- ------------------------------------------------------------
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id text not null references public.orders(id) on delete cascade,
  gateway text not null check (gateway in ('sslcommerz', 'bkash', 'nagad')),
  -- Our own reference, e.g. TXN-ABG-20261128-0001-7f3a. Unique:
  -- the same transaction can never be recorded twice.
  transaction_id text not null unique,
  -- The gateway's reference: SSLCommerz val_id / tran_id,
  -- bKash paymentID / trxID, Nagad paymentReferenceId.
  gateway_ref text,
  amount numeric(12, 2) not null check (amount > 0),
  currency text not null default 'BDT',
  status text not null default 'initiated'
    check (status in ('initiated', 'pending', 'paid', 'failed', 'cancelled', 'refunded')),
  -- Raw gateway payloads for reconciliation (never trusted alone).
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists payments_order_idx on public.payments(order_id);
create index if not exists payments_gateway_ref_idx on public.payments(gateway_ref);
create index if not exists payments_status_idx on public.payments(status);

drop trigger if exists payments_updated_at on public.payments;
create trigger payments_updated_at
  before update on public.payments
  for each row execute function public.set_updated_at();

alter table public.payments enable row level security;

-- Admins see every payment. Customers read only the payments of
-- their own orders (same user, or the checkout email).
drop policy if exists "payments_admin_all" on public.payments;
create policy "payments_admin_all" on public.payments
  for all to authenticated using (public.is_admin());

drop policy if exists "payments_customer_read_own" on public.payments;
create policy "payments_customer_read_own" on public.payments
  for select to authenticated using (
    exists (
      select 1 from public.orders o
      where o.id = payments.order_id
        and (o.user_id = auth.uid() or o.customer_email = auth.email())
    )
  );

-- No client-side insert/update/delete policies on purpose: only the
-- Edge Functions (service role) write payments. The frontend never
-- creates or settles a payment row itself.

-- ------------------------------------------------------------
-- 2. Courier fields on orders
-- ------------------------------------------------------------
alter table public.orders
  add column if not exists courier text check (courier in ('steadfast', 'pathao')),
  add column if not exists delivery_status text,
  add column if not exists consignment_id text,
  add column if not exists courier_fee numeric(12, 2);

comment on column public.orders.delivery_status is
  'Courier-side status (e.g. in_review, in_transit, delivered). The shop order_status stays the source of truth for fulfilment; this mirrors the courier.';

-- ------------------------------------------------------------
-- 3. Zone-based delivery charges in store_settings
-- ------------------------------------------------------------
alter table public.store_settings
  add column if not exists inside_dhaka_fee numeric(12, 2) not null default 60,
  add column if not exists outside_dhaka_fee numeric(12, 2) not null default 120;

comment on column public.store_settings.inside_dhaka_fee is
  'Delivery charge for district = Dhaka (inside Dhaka).';
comment on column public.store_settings.outside_dhaka_fee is
  'Delivery charge for every other district (outside Dhaka).';
comment on column public.store_settings.delivery_fee is
  'Legacy single fee kept for old rows; place_order() now uses the zone fees above.';

-- Backfill: existing rows keep the old single fee as the inside fee.
update public.store_settings
  set inside_dhaka_fee = coalesce(delivery_fee, 60)
  where inside_dhaka_fee = 60 and delivery_fee is not null and delivery_fee <> 60;

-- ------------------------------------------------------------
-- 4. place_order() — zone-aware delivery + SSLCommerz
--    (same contract as 002; only the delivery maths and the
--    accepted payment methods change)
-- ------------------------------------------------------------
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
  v_inside_fee numeric := 60;
  v_outside_fee numeric := 120;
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

  if p_payment_method not in ('cod', 'bkash', 'nagad', 'sslcommerz') then
    raise exception 'Invalid payment method';
  end if;
  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'Order must contain at least one item';
  end if;

  -- Delivery rules come from the store settings (server-side).
  -- Zone: district "Dhaka" is inside Dhaka, everything else outside.
  select free_delivery_over, inside_dhaka_fee, outside_dhaka_fee
    into v_free_over, v_inside_fee, v_outside_fee
  from public.store_settings where id = 1;
  v_fee := case when (p_delivery ->> 'district') = 'Dhaka' then v_inside_fee else v_outside_fee end;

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

-- ------------------------------------------------------------
-- 5. apply_payment_result() — idempotent settlement
--    Called only by the payments-callback Edge Function
--    (service role). p_result: 'paid' | 'failed' | 'cancelled'.
--
--    Rules:
--    * The payment row is locked, so two callbacks arriving at
--      the same time cannot both settle it.
--    * A payment that is already terminal keeps its first
--      outcome; a conflicting second outcome raises.
--    * 'paid' marks the order Paid + Confirmed only when the
--      order is still awaiting payment — an order can never be
--      paid twice, and a failed payment never confirms an order.
--    * Amount is checked by the caller (the Edge Function
--      compares the gateway amount with the order total before
--      calling this); this function only records the outcome.
-- ------------------------------------------------------------
create or replace function public.apply_payment_result(
  p_transaction_id text,
  p_gateway_ref text,
  p_result text,
  p_payload jsonb default '{}'::jsonb
)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_payment record;
  v_order_id text;
  v_outcome text;
begin
  if p_result not in ('paid', 'failed', 'cancelled') then
    raise exception 'Invalid payment result: %', p_result;
  end if;

  select * into v_payment
  from public.payments
  where transaction_id = p_transaction_id
  for update;

  if not found then
    raise exception 'Payment not found: %', p_transaction_id;
  end if;

  -- Idempotency: a terminal payment keeps its first outcome.
  if v_payment.status in ('paid', 'failed', 'cancelled', 'refunded') then
    if v_payment.status = p_result then
      return jsonb_build_object('order_id', v_payment.order_id, 'outcome', 'already_applied');
    end if;
    raise exception 'Payment % already settled as %', p_transaction_id, v_payment.status;
  end if;

  update public.payments
  set status = p_result,
      gateway_ref = coalesce(p_gateway_ref, gateway_ref),
      payload = payload || coalesce(p_payload, '{}'::jsonb)
  where transaction_id = p_transaction_id;

  v_order_id := v_payment.order_id;

  if p_result = 'paid' then
    update public.orders
    set payment_status = 'Paid',
        order_status = 'Confirmed'
    where id = v_order_id
      and order_status in ('Payment Pending', 'Pending');
  end if;

  v_outcome := case when p_result = 'paid' then 'paid' else p_result end;
  return jsonb_build_object('order_id', v_order_id, 'outcome', v_outcome);
end;
$$;
