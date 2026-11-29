-- 004_grants.sql — role grants for the Al-Barakah Gadgets backend.
--
-- WHY THIS FILE EXISTS: migrations 001–003 create the tables, RLS
-- policies and server functions, but they grant NO privileges to the
-- `anon` and `authenticated` roles. In Supabase, an RLS policy alone
-- does not give a role access to a table — without a GRANT, every
-- client query fails with:
--   42501 permission denied for table <name>
--   HINT: Grant the required privileges ... GRANT SELECT ON ...
-- That breaks the public shop reads (products, categories, banners,
-- coupons, reviews, store_settings), the signed-in reads/writes
-- (profiles, orders, addresses, wishlists) and the app's backend
-- probe (src/lib/supabaseDb.ts tableExists treats ANY error as
-- "table missing", so the admin panel would report the backend as
-- not ready even after 001–003 succeed).
--
-- The grants below are deliberately broad at the ROLE level: the RLS
-- policies in 001–003 remain the real access control (public rows
-- only when active/visible, own rows only for the signed-in user,
-- everything else only for admins). Granting a privilege a policy
-- does not allow is still blocked by RLS.
--
-- Run AFTER 001, 002 and 003, in the Supabase SQL Editor, once.
-- Safe to re-run (all statements are idempotent).

-- Everyone (including not-signed-in visitors) can read the public
-- catalogue and store settings. RLS policies restrict these to
-- active / visible rows.
grant select on public.products to anon, authenticated;
grant select on public.categories to anon, authenticated;
grant select on public.product_images to anon, authenticated;
grant select on public.banners to anon, authenticated;
grant select on public.coupons to anon, authenticated;
grant select on public.reviews to anon, authenticated;
grant select on public.store_settings to anon, authenticated;

-- Signed-in customers manage their own data. RLS policies restrict
-- each row to its owner (or to admins).
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update on public.orders to authenticated;
grant select, insert on public.order_items to authenticated;
grant select, insert, update, delete on public.addresses to authenticated;
grant select, insert, delete on public.wishlists to authenticated;
grant select, insert, update, delete on public.reviews to authenticated;

-- Admins (authenticated users whose profile role is 'admin') manage
-- the catalogue, coupons, banners and store settings through the
-- admin dashboard. The RLS "admin all" policies are the gate.
grant insert, update, delete on public.products to authenticated;
grant insert, update, delete on public.categories to authenticated;
grant insert, update, delete on public.product_images to authenticated;
grant insert, update, delete on public.banners to authenticated;
grant insert, update, delete on public.coupons to authenticated;
grant insert, update on public.store_settings to authenticated;
grant update on public.orders to authenticated;
grant update on public.order_items to authenticated;

-- NOTE: public.payments gets NO grant on purpose. Only the
-- payments-callback / payments-initiate Edge Functions (service_role)
-- write payment rows; customers read their own payments through the
-- RLS policy only when an admin or owner session is present, and
-- that path also runs through the service role. Do not grant the
-- payments table to anon/authenticated.

-- Sequences used by id defaults (e.g. order_seq in place_order).
grant usage, select on all sequences in schema public to anon, authenticated;

-- Client-callable server functions. place_order is also called by
-- guests at checkout (anon role), so it needs anon execute.
-- apply_payment_result is intentionally NOT granted here: only the
-- Edge Functions (service_role) may call it.
grant execute on function public.place_order(uuid, jsonb, jsonb, jsonb, text, text) to anon, authenticated;
grant execute on function public.cancel_order(text) to authenticated;
grant execute on function public.cancel_own_order(text) to authenticated;
