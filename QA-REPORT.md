# Al-Barakah Gadgets — Quality Assurance Report

**Date:** 28 November 2026
**Scope:** Steps 1–9 of the website (React + Vite + Tailwind, HashRouter, Supabase-ready)
**Method:** Real browser tests (Playwright + headless Chromium) at 4 viewports, Node logic tests, static audits (RLS, secrets, branding), production-build verification.
**Test environment:** Production build served locally; demo mode (Supabase NOT connected).

## Verdict — NOT production-ready yet

All critical **code** tests pass, but the store cannot go live until the items in
§6 are done: Supabase connection, real products/prices/photos, real contact
details, payment/courier credentials + sandbox tests, and a real domain.
Nothing in this report claims otherwise.

---

## 1. Functional tests — 15/15 passed (browser) + 31/31 (logic)

Browser (Playwright, real clicks, desktop 1440×900):

| # | Test | Result |
|---|------|--------|
| 1 | Home loads — banner + 40 product cards | ✅ Pass |
| 2 | Search "headphones" → `/shop?search=headphones`, 6 results | ✅ Pass |
| 3 | Category filter `/shop/category/audio` | ✅ Pass |
| 4 | Product detail page (title, price ৳, Add to Cart, gallery) | ✅ Pass |
| 5 | Add to Cart → badge 1 → qty step → remove → empty state | ✅ Pass |
| 6 | Wishlist add → wishlist page lists the item | ✅ Pass |
| 7 | Checkout validation errors on empty submit → COD order `ABG-20261128-0001` | ✅ Pass |
| 8 | Customer registration → account dashboard | ✅ Pass |
| 9 | Login rejects wrong password, accepts correct | ✅ Pass |
| 10 | My Orders lists the new order; empty state "No orders yet" | ✅ Pass |
| 11 | Admin dashboard blocked for non-admin | ✅ Pass |
| 12 | First-admin setup → overview (Revenue, Orders, Products, Customers) | ✅ Pass |
| 13 | Admin adds product → appears in shop immediately | ✅ Pass |
| 14 | Admin orders list + status update (Confirmed → Processing) + payments section | ✅ Pass |
| 15 | QA test product deleted (cleanup) | ✅ Pass |

Logic tests (Node, demo mode): phone validation (01[3-9], +880, dash format),
email validation, password rules, sign-up/sign-in/change-password/sign-out,
duplicate-email rejection, order ownership (user A sees only A's orders),
admin roles, coupon create (admin-only) + maths (percent, fixed cap,
min-order gate), delivery zones (Dhaka inside ৳60 / outside ৳120, free ≥ ৳3,000)
— **31/31 passed**. Step 9 gateway/courier suite re-run: **18/18 passed**
(SSLCommerz, bKash, Nagad RSA, Steadfast, Pathao, HMAC webhooks).

## 2. Responsive tests — 4 viewports, no overflow

Desktop 1440×900, laptop 1280×800, tablet 768×1024, mobile 390×844 —
Home, Shop, Product, Cart, Checkout, Login, Register, About, Contact:
**no horizontal overflow anywhere, no broken images, no console errors.**
(An early "broken image" count was a test artifact: fast scrolling past lazy
images before they loaded. A realistic slow scroll shows 0 broken images at
every width, 0 failed requests.)

## 3. Performance

| Measure | Before | After |
|---|---|---|
| Product photos (9 JPGs) | 2,425 KB | 705 KB (−71%: resized to 1200 px, quality 80, progressive) |
| Home page images (total) | 4,870 KB | 3,523 KB |
| First-load JS (home) | 751 KB | 561 KB (main chunk 573 KB raw / 160 KB gzip) |
| Images without width/height (CLS risk) | 15 | 0 |
| External font requests | 1 (Google Fonts, failed in sandbox) | 0 — fonts self-hosted |

- **Code splitting:** admin, account, auth, checkout, cart and order pages now
  load on demand as separate chunks; the shop itself stays in the first bundle.
- **Lazy loading:** product/category images `loading="lazy"` + `decoding="async"`;
  hero banner `fetchpriority="high"`.
- **CLS:** every `<img>` now carries width/height (aspect ratio reserved).
- **Fonts:** Marcellus + Plus Jakarta Sans (OFL) self-hosted in `public/fonts/`
  (12 woff2 files, latin + latin-ext); no Google Fonts dependency, so brand
  typography renders even when the font CDN is blocked.
- **Known weight:** logo.png (1.19 MB) + banner.png (1.75 MB) = 2.94 MB of the
  home page's 3.52 MB image weight. They are the official brand assets and
  were kept byte-identical by rule. Lossless (pixel-identical) recompression
  would save ~519 KB (logo −26%, banner −12%) — offered, not applied, pending
  your approval.
- **Remaining note:** the main JS chunk (573 KB) is still over Vite's 500 KB
  warning, mostly the Supabase client + React + router. Acceptable for now;
  further splitting is possible later.

## 4. SEO

- Unique title + meta description on **every** page (35 pages via `usePageMeta`
  / `<Seo>`): e.g. `Aurora Wireless Headphones | Al-Barakah Gadgets`.
- Open Graph tags on Home, Shop, Product pages + in `index.html`.
- JSON-LD structured data: `Organization` on Home, `Product` (price BDT,
  availability, rating) on every product page — verified in the live DOM.
- `public/robots.txt` (admin/account/checkout/cart disallowed) and
  `public/sitemap.xml` (39 URLs: home, shop, collections, 10 categories,
  22 products) — both served with HTTP 200.
- Canonical URLs are set from the live URL at runtime (works on any host).
- **Honest limitation:** the site uses HashRouter (`/#/shop`) because GitHub
  Pages has no server rewrites. Search engines treat hash URLs weakly — the
  meta tags, sitemap and structured data help, but full crawlable URLs would
  need a host with rewrites (e.g. Netlify/Vercel) or a pre-rendered build.
  The sitemap/robots use the placeholder domain `albarakahgadgets.com` —
  **replace it with the real domain / GitHub Pages URL before launch.**

## 5. Security

- **RLS audit (migrations 001–003):** all 13 tables have Row Level Security
  enabled with 2–6 policies each (addresses 2, banners 4, categories 2,
  coupons 4, order_items 2, orders 5, payments 2, product_images 2,
  products 4, profiles 6, reviews 4, store_settings 2, wishlists 2).
  `payments` has **no client INSERT/UPDATE policy** — only Edge Functions
  (service role) can write it.
- **Auth:** demo sign-up/sign-in/change-password verified; wrong password
  rejected; sessions expire (7 days, demo mode); reset links expire (1 h) and
  are single-use; password-reset never reveals whether an email exists.
- **Fix applied (QA finding):** the auth library itself accepted any password
  length — only the pages enforced 8+ characters. The library now enforces
  8+ characters in sign-up, change password and password reset.
- **Inputs:** BD phone/email validation verified (7 cases); no
  `dangerouslySetInnerHTML` anywhere — user content (e.g. a name containing
  `<script>`) is stored as text and escaped by React on render.
- **Order security:** customers see only their own orders (email match);
  admin writes check the admin role; server-side `place_order()` re-validates
  stock and recomputes all money; payment is only marked Paid after
  server-side gateway verification + amount match.
- **Credentials scan:** no secrets, API keys or passwords in `src/` or the
  built bundle. `service_role` appears only in server-side Edge Function code
  (read from environment) and in documentation. `.env.example` holds no real
  values.
- **Not testable here:** live RLS behaviour against a real Supabase project
  (no project is connected yet — see §6). The SQL was verified statically
  only.

## 6. Incomplete integrations & missing credentials

- **Supabase is NOT connected.** No project URL/keys, no `.env`, no migration
  has ever been run. The site runs in labelled demo mode. To connect:
  create a project → copy `.env.example` to `.env` → set
  `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` → run migrations
  `001_admin.sql`, `002_full_backend.sql`, `003_payments_couriers.sql` →
  make yourself admin (`/admin/setup`).
- **Payments & couriers are NOT live** (Step 9, prepared only). Needs:
  SSLCommerz / bKash / Nagad sandbox credentials, Steadfast + Pathao API
  keys, `supabase secrets set` (incl. `SITE_URL`), deploy the 5 Edge
  Functions, then pass the sandbox checklist in `supabase/functions/README.md`.
  **Steadfast has no sandbox — its first live booking is a real parcel.**
- **Sample data everywhere:** all 22 products, prices, reviews and
  testimonials are samples and must be replaced with real ones.
- **Placeholder contact details:** phone +880 1000-000000, email
  hello@albarakahgadgets.com, Dhaka address, social links `#`.
- **Domain:** sitemap/robots/canonical placeholder `albarakahgadgets.com`
  must be replaced with the real domain or GitHub Pages URL.

## 7. UI polish — verified

- Empty states: cart, wishlist, shop no-results, My Orders, admin orders/
  products filters — all present and styled.
- Loading indicators: branded spinner for lazy routes + `Loader2` on
  checkout, auth and admin save actions (10 pages).
- Success/error feedback: toasts used in 86 places; inline field errors on
  all forms; checkout error summary with `role="alert"`.
- Consistent buttons (shared Button component), spacing and typography
  (Marcellus display + Plus Jakarta Sans body) throughout.

## 8. Branding audit — passed

- Palette only: #013024, #075B3B, #C99A2E, #FDF9EE, #FFFFFF, #252D27.
  No blue anywhere in source (the only "blue" matches are the word
  "Bluetooth" in product specs) and **0 matches in the built CSS**.
- Logo + banner are the original uploads, byte-identical (md5 verified):
  `logo.png 0ced9eee35ec42a5ae193f7c90ab20f1`,
  `banner.png e18e8d2163231269c73ef0cf0f6d3f26`.
  Admin logo/banner replacement still requires typing REPLACE.

## 9. Bugs found & fixed during QA

1. **Admin pages had no `<main>` landmark** — `AdminLayout` rendered its
   content in a plain `<div>`. Fixed: content now sits in `<main>`.
2. **Auth library accepted any password length** — only the pages enforced
   8+ characters. Fixed in the library (sign-up, change, reset).
3. **Google Fonts was an external render dependency** (and failed outright
   in the test sandbox). Fixed: fonts self-hosted, 0 external requests.

## 10. Deployment requirements (checklist)

1. Replace sample products, prices, photos, reviews, testimonials.
2. Replace placeholder phone / email / address / social links.
3. Connect Supabase + run migrations 001 → 002 → 003; make yourself admin.
4. Set payment/courier secrets, deploy Edge Functions, pass sandbox tests.
5. Replace `albarakahgadgets.com` in `public/sitemap.xml` and
   `public/robots.txt` with the real domain.
6. Push to GitHub → Settings → Pages → Source: GitHub Actions
   (workflow `.github/workflows/deploy.yml` is included).
7. Verify on the live URL: home, one product, checkout (COD), login,
   `/admin` — then switch the payment gateways from sandbox to live keys.

**Test evidence:** browser suite 53/58 on first pass (the 5 failures were
2 test-script bugs, 2 test-timing artifacts and 1 real `<main>` bug — all
re-tested and passing afterwards), focused admin suite 6/6, logic suite
31/31, gateway/courier suite 18/18, RLS audit 13/13 tables.
