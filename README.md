# Al-Barakah Gadgets — Technology with Blessings

Premium, fully responsive electronics e-commerce website.
**Smart Gadgets | Better Life | With Barakah**

> **Step 1 — Foundation (done).** Project structure, global design tokens,
> typography, reusable UI components, navigation and basic routing.
>
> **Step 7 — Admin Dashboard (done).** Complete admin area at /admin,
> guarded by RequireAdmin: only authorized administrators can enter
> (first admin via /admin/setup, or VITE_ADMIN_EMAILS in .env; more
> admins in Admin → Settings → Administrators). Overview: Total
> Revenue, Total Orders, Total Products, Total Customers, Pending
> Orders, Low Stock Products, plus SVG charts — revenue trend (30d),
> daily sales (14d), monthly sales (6mo), best sellers — and recent
> orders. Product Management: add/edit/delete, image upload (Supabase
> Storage when connected, browser-stored in demo mode), prices,
> discount prices, stock, categories, specs, brands — and edits show
> in the shop immediately (merged catalogue in src/lib/catalog.ts).
> Order Management: view all, details, update order status (Pending/
> Confirmed/Processing/Shipped/Delivered/Cancelled), payment status,
> courier tracking number, cancel. Customer Management: list + detail
> with full order history. Also: Category, Coupon, Banner, Review
> (hide/show) management and Website Settings (contact, social links,
> delivery rules, homepage featured products + categories). Branding:
> the official logo and banner can only be replaced after typing
> REPLACE in a warning panel, and can be restored in one click. 24
> labelled sample orders seed the charts until real orders arrive
> (clear them from the dashboard). Security: Supabase Row Level
> Security in supabase/migrations/001_admin.sql (profiles.role,
> is_admin(), RLS on products/orders/coupons/banners + the
> product-images Storage bucket); admin changes mirror into Supabase
> when connected.
>
> **Step 8 — Complete Supabase integration (done).** The whole site now
> runs on Supabase when connected, and says so honestly when it is not.
> Database: all 12 tables in `supabase/migrations/002_full_backend.sql`
> (profiles, products, categories, product_images, orders, order_items,
> addresses, wishlists, reviews, coupons, banners, store_settings) with
> foreign keys, indexes and Row Level Security on every table — customers
> only ever see their own orders/addresses/wishlists, only admins can
> manage products/orders/customers/categories/settings. Products and
> categories are fetched dynamically (the shop loads the remote catalogue
> on start); customer accounts are saved via Supabase Auth + profiles;
> orders + order items are created only by the server-side `place_order()`
> function, which locks product rows, validates stock, computes all money
> and applies the coupon inside the database, then decrements inventory —
> a failed order writes nothing and reports the real reason. Cancelling
> restores stock via `cancel_order()` (admin) / `cancel_own_order()`
> (customer, Pending/Confirmed only). Wishlist and addresses sync to the
> `wishlists` / `addresses` tables for signed-in customers; product photos
> upload to the `product-images` Storage bucket; the admin dashboard reads
> live data and shows a backend status panel — what is configured, which
> tables are missing and exactly what to run — plus a one-click import of
> the sample catalogue. Checkout coupons now redeem (validated
> server-side, usage counted). Only the anon key is used in the frontend;
> the service_role key must never be put in `.env` or the code. If
> Supabase is not connected, the site keeps working in labelled demo mode
> and the admin dashboard states plainly what is missing instead of
> pretending the integration is complete.
>
> **Step 9 — Real payments & couriers (prepared, NOT live).** The
> integration structure for SSLCommerz, bKash, Nagad, Steadfast and
> Pathao is complete, built from the official docs (endpoints
> verified, not invented): migration
> `supabase/migrations/003_payments_couriers.sql` adds the `payments`
> table (every attempt, unique transaction ref, gateway ref, amount,
> status — only the server writes it), courier fields on orders
> (courier, tracking number, consignment id, delivery status,
> courier fee), zone delivery fees in store_settings (inside Dhaka
> ৳60 / outside Dhaka ৳120 by default, admin-editable; district
> "Dhaka" = inside), a zone-aware `place_order()`, and the
> idempotent `apply_payment_result()` — a duplicated callback can
> never pay an order twice. Supabase Edge Functions in
> `supabase/functions/`: `payments-initiate` (amount always read
> from the order row, never the browser; creates the gateway
> session and a payments row), `payments-callback` (verifies every
> payment server-side — SSLCommerz validation API, bKash Execute +
> status query, Nagad verify/payment — and checks the amount before
> marking Paid; failed/cancelled handled, never simulated),
> `couriers-create` (admin only; books Steadfast/Pathao, saves the
> tracking number immediately, COD amount = order total for COD and
> ৳0 when prepaid), `couriers-track` and `couriers-webhook`
> (webhooks are only hints — the stored status always comes from a
> fresh courier API lookup). Checkout now offers SSLCommerz (cards
> + wallets), bKash, Nagad and COD, shows the zone delivery charge
> live as the district is picked, and redirects to the gateway
> after placing the order; the confirmation page shows the payment
> result (success / failed / cancelled / pending) and a Pay Now
> button to retry a pending payment. The admin order page shows
> every payment attempt and a courier panel (book + check status +
> Steadfast tracking link); customers see their courier and
> tracking in Order Tracking. All API keys and secrets live in
> Supabase Edge Function secrets — none in the frontend. **Nothing
> is live until real credentials are set and sandbox tests pass**
> (see `supabase/functions/README.md` for where to get each
> credential, the deploy commands and the test checklist). Steadfast
> has no sandbox — a booking on a live key is a real parcel. Do not
> treat the sample products, prices, testimonials or sample orders
> as real data.
>
> **Step 10 — Quality assurance (28 Nov 2026).** Full QA pass, see
> `QA-REPORT.md` for the complete report. Real browser tests (Playwright):
> homepage, search, category filters, product details, cart, wishlist,
> checkout + COD order, registration, login, My Orders, admin guard,
> first-admin setup, admin product add/delete, admin order status update —
> all passing; responsive at desktop 1440, laptop 1280, tablet 768 and
> mobile 390 with no horizontal overflow and no broken images; 0 console
> errors. Performance: product photos 2,425 KB → 705 KB (−71%), first-load
> JS 751 KB → 561 KB (admin/account/auth/checkout now load on demand),
> all images carry width/height (no layout shift), fonts self-hosted
> (`public/fonts/`, no Google Fonts request). SEO: unique title +
> description on every page, Open Graph, Product/Organization JSON-LD,
> `robots.txt` + `sitemap.xml` (39 URLs). Security: RLS on all 13 tables
> verified, no secrets in the bundle, auth library now enforces 8+
> character passwords, admin pages gained the missing `<main>` landmark.
> **Verdict: NOT production-ready yet** — Supabase is still unconnected,
> products/prices/photos are samples, contact details are placeholders,
> payment/courier credentials are unset, and the sitemap domain is a
> placeholder to replace before launch.
>
> **Step 11 — Premium visual refinement (29 Nov 2026).** A senior-UI
> pass over the whole store, visual only — no backend, database or
> business logic touched. Luxury navigation: small-caps links with a
> gold underline under the active page, gold-ringed logo tile, gold
> Search button with dark text, gold top edge on the Categories
> dropdown, free-delivery strip now reads the admin-set threshold.
> Typography: prices in the display (Marcellus) face, deeper-gold
> eyebrows with wider tracking, balanced heading wraps, airier section
> spacing. Cards: softer layered shadows, fine gold frames on the hero
> and promo panels, gold-ringed newsletter and account-welcome panels,
> solid deep-emerald tiles with the subtle geometric pattern (all
> decorative gradients removed — including chart bars, now solid gold).
> Out-of-stock cards carry only the "Out of Stock" pill. Footer: one
> subtle gold diamond divider, sliding gold link hovers. One gold
> focus ring everywhere for keyboard users. Verified with real browser
> screenshots (desktop home/shop/product/cart/checkout/admin + mobile)
> and a smoke test (add to cart, search, checkout validation — all
> passing, 0 console errors). Logo and banner untouched (md5 verified).
>
> runs on Supabase when connected, and says so honestly when it is not.
> Database: all 12 tables in `supabase/migrations/002_full_backend.sql`
> (profiles, products, categories, product_images, orders, order_items,
> addresses, wishlists, reviews, coupons, banners, store_settings) with
> foreign keys, indexes and Row Level Security on every table — customers
> only ever see their own orders/addresses/wishlists, only admins can
> manage products/orders/customers/categories/settings. Products and
> categories are fetched dynamically (the shop loads the remote catalogue
> on start); customer accounts are saved via Supabase Auth + profiles;
> orders + order items are created only by the server-side `place_order()`
> function, which locks product rows, validates stock, computes all money
> and applies the coupon inside the database, then decrements inventory —
> a failed order writes nothing and reports the real reason. Cancelling
> restores stock via `cancel_order()` (admin) / `cancel_own_order()`
> (customer, Pending/Confirmed only). Wishlist and addresses sync to the
> `wishlists` / `addresses` tables for signed-in customers; product photos
> upload to the `product-images` Storage bucket; the admin dashboard reads
> live data and shows a backend status panel — what is configured, which
> tables are missing and exactly what to run — plus a one-click import of
> the sample catalogue. Checkout coupons now redeem (validated
> server-side, usage counted). Only the anon key is used in the frontend;
> the service_role key must never be put in `.env` or the code. If
> Supabase is not connected, the site keeps working in labelled demo mode
> and the admin dashboard states plainly what is missing instead of
> pretending the integration is complete. Do not treat the sample
> products, prices, testimonials or sample orders as real data.
>
> **Supabase connection (29 Nov 2026).** Project `al-barakah-gadgets`
> created (Singapore, Free plan, Healthy); Project URL + anon key saved
> in the project's `.env` (gitignored — never commit it, never put it
> in the zip). Migrations 001–004 all ran successfully in the SQL
> Editor: 001 admin (profiles + `is_admin()` — the file was fixed so
> the profiles table is created before the function that reads it),
> 002 full backend (12 tables + `place_order()` / `cancel_order()` /
> `cancel_own_order()`), 003 payments & couriers, 004 grants (migrations
> 001–003 contained no GRANTs, so no client query could read anything
> until 004 granted public reads to anon/authenticated and own-row /
> admin writes to authenticated; payments stays server-only). Verified
> against the live API: products/categories/settings read fine as anon,
> payments correctly denied. One real bug found and fixed while
> verifying: the backend probe (`tableExists` in
> `src/lib/supabaseDb.ts`) treated any error as "table missing" — which
> would have kept the site in demo mode forever (per-user tables deny
> anon, and wishlists has no `id` column). It now uses a plain GET and
> only PGRST205 counts as missing; verified 12/12 tables present.
> Email provider is enabled in Supabase Auth (Confirm email ON). The
> site currently deploys WITHOUT Supabase secrets, so GitHub Pages runs
> it in labelled demo mode; to switch the live site to the database,
> add `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` as GitHub Actions
> variables/secrets so the build can see them, then redeploy.

## Brand — official assets only

- Logo: `public/assets/logo.png` — **original upload, unaltered**
- Banner: `public/assets/banner.png` — **original upload, unaltered**
- Never redesign, recolor, distort or replace these files.

### Official palette

| Token | Hex |
| --- | --- |
| Deep Emerald Green | `#013024` |
| Forest Green | `#075B3B` |
| Royal Gold | `#C99A2E` |
| Warm Ivory | `#FDF9EE` |
| Pure White | `#FFFFFF` |
| Dark Text | `#252D27` |

Typography: **Marcellus** (display headings) + **Plus Jakarta Sans** (body).

## Tech stack

- React 18 + TypeScript + Vite
- Tailwind CSS 3 + Lucide Icons
- React Router (HashRouter — required for GitHub Pages, see below)
- Supabase-ready architecture (`src/lib/supabase.ts`, `src/lib/api.ts`)

## Project structure

```
al-barakah-gadgets/
├── public/assets/            # logo.png + banner.png (originals) + generated sample photos
├── src/
│   ├── styles/tokens.ts      # brand tokens (single source of truth)
│   ├── index.css             # Tailwind + global typography + pattern + animations
│   ├── data/products.ts      # SAMPLE catalogue (12 BDT products), 8 categories, testimonials
│   ├── lib/supabase.ts       # Supabase-ready placeholder (no secrets)
│   ├── lib/api.ts            # data layer — only this file changes for Supabase
│   ├── lib/icons.ts          # lucide icon resolver for categories / products
│   ├── store/StoreContext.tsx # cart + wishlist + toast + demo account (localStorage)
│   ├── components/
│   │   ├── ui/               # Button, Badge, SectionHeading, ProductCard, CategoryCard, CountdownTimer
│   │   ├── shop/             # FilterSidebar (search, category, price, brand, availability, rating)
│   │   └── layout/           # Header, Footer, CartDrawer, AuthModal
│   ├── pages/                # Home, Shop, ProductDetail, Wishlist, About, Contact, NotFound
│   └── App.tsx               # HashRouter + layout
├── .env.example              # Supabase keys (copy to .env, never commit it)
└── .github/workflows/deploy.yml  # auto-deploy to GitHub Pages
```

## Run locally

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build -> dist/
npm run preview    # preview the production build
```

## Publish on GitHub Pages (English)

**Option A — automatic (recommended).** Push this folder to a GitHub
repository, then go to **Settings → Pages → Build and deployment →
Source: GitHub Actions**. The included workflow (`.github/workflows/deploy.yml`)
builds and publishes on every push to `main`. Your site will be live at
`https://<username>.github.io/<repo>/`.

**Option B — manual.** Run `npm run build`, then in **Settings → Pages**
publish from the `dist/` folder (or upload `dist/` via the Pages UI).

Why HashRouter? GitHub Pages has no server rewrites, so a normal
BrowserRouter link (e.g. `/shop`) would 404 on refresh. HashRouter
(`/#/shop`) works everywhere on Pages with no extra config.

## Supabase (later step)

1. Copy `.env.example` to `.env`, add your project URL + anon key.
2. Run `npm install @supabase/supabase-js`.
3. Wire `src/lib/supabase.ts` + `src/lib/api.ts` to your tables.
   Components already call `api.ts`, so they will not need to change.

## GitHub Pages-এ Publish করুন (বাংলা)

1. GitHub-এ নতুন repository বানান (যেমন `al-barakah-gadgets`)।
2. এই ফোল্ডারের সব ফাইল আপলোড / push করুন।
3. Repository-তে **Settings → Pages → Source: GitHub Actions** সিলেক্ট করুন।
4. `main` ব্রাঞ্চে push করলেই সাইট auto-publish হবে:
   `https://<আপনার-username>.github.io/al-barakah-gadgets/`
5. লোগো আর ব্যানার বদলাতে চাইলে শুধু `public/assets/logo.png` /
   `banner.png` ফাইল দুটি একই নামে বদলে দিন — কোড বদলাতে হবে না।

## Before launch — update these placeholders

- Phone / email / address: **done 29 Nov 2026** — +880 1703-129437,
  kabirhumaun3737@gmail.com, Rajshahi, Bangladesh (defaults in
  `src/lib/settings.ts`, contact cards in `src/pages/Contact.tsx`;
  Header/Footer read the settings). Note: the Supabase `store_settings`
  row still holds the old placeholders — update it from Admin → Settings
  if the database is ever switched on.
- Real products + photos: `src/data/products.ts` (or Supabase)
- Social links in the footer (currently `#`)

## Product photos — all 22 products (29 Nov 2026)

Every product now has its own photo (`public/assets/product-*.jpg`,
1200×1200, optimised). 15 new photos were generated in the same
black-and-gold studio style as the first 8 (warm ivory background,
emerald accent at the bottom edge) and wired into `src/data/products.ts`.
No product uses the emerald placeholder tile any more. The logo and
banner are still the user's original uploads, untouched.

Category photos: the 5 categories that had no photo (Mobile &
Accessories, Chargers & Cables, Home Appliances, Gaming Accessories,
Car Gadgets) now have their own flat-lay photos
(`public/assets/category-*.jpg`, same style); the other 5 categories
reuse a matching product photo. No category tile is a placeholder
any more.

Special Offers carousel (29 Nov 2026): the home "Biggest Discounts
Right Now" section is a horizontal carousel — 7 offers (20%+ off),
scroll-snap track with prev/next round arrow buttons (disabled at
each end), swipeable on mobile; each arrow click moves exactly ONE
card (not a whole page). Auto-play: one card every 2 seconds, looping
back to the start at the end; pauses while the mouse is over the
section, while it is off-screen, or while the tab is hidden; pressing
an arrow restarts the 2s timer. The "See All Offers" button below
is unchanged.

Categories layout (29 Nov 2026): the home "Everything You Need, In
One Place" section shows the 10 categories in 2 rows of 5 compact
cards (5 per row on desktop, 3 on tablet, 2 on mobile); cards are
smaller — shorter photo, tighter padding, smaller title.

Hero entrance animation (8 Dec 2026): the home hero animates once
on load — the banner gently settles from a slight zoom (1.2s), then
the headline, buttons and trust line fade up one by one (150ms
steps). Subtle and premium; disabled entirely when the visitor
prefers reduced motion. Only the hero is animated.
Upgraded the same day: slow cinematic Ken Burns drift on the banner
(16s, infinite), a one-time soft light sweep across the banner, the
headline revealing word by word, and a gold underline that draws
itself under "With Barakah." — still subtle, still reduced-motion
safe. The first sweep was too faint to notice, so it was remade as
a sharper diagonal stripe (stronger white, 1.8s) that clearly
crosses the banner once. The sweep was still hard to catch in
still photos, so it was remade once more as a warm champagne-gold
shimmer that crosses the banner slowly (3s) and repeats every 8s —
easy to see whenever you look at the hero, and confirmed visible
in a screenshot.
Page-wide scroll-reveal (9 Dec 2026): at the user's request every
home section now has its own animation, each in a different
flavour so the page never feels repetitive — headings rise softly;
Featured cards pop in (scale); the Year-End Sale promo panel and
the newsletter panel settle from a soft zoom; Best Sellers rise;
New Arrivals slide in from alternating sides; the offers carousel
rises as one (it already auto-plays); the four "Shop With
Confidence" cards pop in; testimonials glide in from the sides.
One IntersectionObserver adds .is-visible once; wrappers carry
the animation so cards keep their hover lift. ProductCard gained
h-full so wrapped cards keep uniform heights. Reduced-motion
safe. Verified in Playwright (46 animated elements, all hidden
at load, all visible after scrolling through, 0 overflow, 0
errors) and live.

Shop page scroll-reveal (9 Dec 2026): at the user's request the
Shop page (and the collection pages that share it — New Arrivals,
Best Sellers, Special Offers) got the same treatment — the page
heading fades up, the filter sidebar slides in from the left, and
the product cards rise in one by one (stagger capped at 660ms so
long lists stay snappy). The reveal re-runs whenever the shown
list changes (filter, sort, search, category), so cards entering
the list animate again. Reduced-motion safe. Verified in Playwright
(22 cards, all settle after a scroll-through, 0 overflow, 0
errors; filtering to Audio & Headphones shows 3 cards and they
settle too) and live.

Contact page reveal (9 Dec 2026): at the user's request the
Contact page animates too — the heading fades up, the three
contact cards (Phone, Email, Visit Us) pop in one by one, the
form rises, and the Send Message button follows a beat later.
Reduced-motion safe. Verified in Playwright (6 animated
elements, staggered opacities mid-animation, all settle, 0
overflow, 0 errors) and live.

First real product (12 Dec 2026): at the user's request the
XG88 Pro Wireless Bluetooth Smart Sunglasses (hands-free calling,
music playback) was added as the FIRST Featured product at ৳999
(id p23, Smart Devices, "New" badge). Its photo
(public/assets/product-smart-sunglasses.jpg, 1200×1200) was made
from the user's own product photo in the site's catalogue style —
warm ivory background, soft shadow, deep-emerald bottom band with
a thin gold line. Specs come from the user's product image only
(Bluetooth 5.3, hands-free calling, wireless music playback, long
battery life); no invented numbers. Rating 5 / reviews 0 / sold 0 /
stock 50 are placeholders until the user gives real values. The
catalogue is now 23 products. Verified in Playwright (first
Featured card, shop count 23, product page ৳999, 0 overflow, 0
errors) and live. Same day the user set its presentation:
"Trending" badge (new badge option, also in the admin product
form), old price ৳1,200 crossed out to ৳999 (-17%, save ৳201),
and 78 reviews.

Second real product (13 Dec 2026): at the user's request the
K8 Wireless Earbuds was added as the new FIRST Featured product
at ৳499 (id p24, Audio & Headphones, "New" badge; XG88 Pro moved
to second; catalogue now 24 products). Its photo
(public/assets/product-k8-earbuds-closed.jpg, 1200×1200) was made from
the user's product image in the same catalogue style — warm
ivory, soft shadow, deep-emerald bottom band with a thin gold
line. Features/specs from the user's own list (high-fidelity
stereo bass, ultra-long battery life, digital power display
case, HD microphone, smart touch controls, ergonomic sport
design, TWS); no invented numbers. Rating 5 / reviews 0 / sold 0 /
stock 50 are placeholders until he gives real values. Verified
in Playwright (Featured order K8 then XG88, shop count 24,
product page ৳499, 0 overflow, 0 errors) and live. Same day the
user set its presentation: closed-case photo (lid shut, display
and earbuds still shown), "Trending" badge, old price ৳560
crossed out to ৳499 (-11%, save ৳61), and 45 reviews.

No return policy shown (13 Dec 2026, user request): every
customer-facing return/refund mention was removed — the product
page trust row ("7-Day Easy Return" → "Cash on Delivery"), the
delivery-box return line, the "Warranty & Return Policy" tab
(now just "Warranty", return section deleted), and the checkout
and register policy lines (now delivery policy only). Warranty
coverage and claim instructions remain. The admin-only
"Refunded" payment status for cancelled orders is unchanged and
never shown to customers. Verified in Playwright: no "return"
or "refund" text on home, product (incl. Warranty tab),
checkout or register pages, 0 errors.

No warranty shown either (13 Dec 2026, user request, right
after the return removal): the product page "Warranty" tab was
deleted entirely (tabs are now Product Description /
Specifications / Customer Reviews), the footer trust line and
the home "Quality Products" card no longer mention warranty
(both now say quality checked), the product SEO description
dropped "with warranty", and the unused warrantyFor() helper
was removed. Zero "warranty" mentions remain in src. Verified
in Playwright: no warranty/return text on home, shop, about,
contact or product pages, exactly 3 product tabs, 0 errors.

Rating summary panel removed (13 Dec 2026, user screenshot
request): the Customer Reviews tab no longer shows the big
average rating, "Based on N reviews" line or the 5→1 star
percentage bars. The individual review cards remain, and the
"Write a Review" button was kept as a small standalone button
so review writing still works once the backend is connected
(flagged to the user; remove it too if he asks). The unused
ratingDistribution() helper was deleted. Verified in
Playwright: no "Based on" text or percentage bars, 3 review
cards, button present, 0 errors.

Delivery charges updated (13 Dec 2026, user request):
inside Dhaka ৳70, outside Dhaka ৳130 (was 60/120), matching
his Facebook captions. Changed in settings defaults (incl.
legacy deliveryFee), DELIVERY_FEE fallback and Supabase
fallbacks, so checkout totals and the cart drawer agree with
the product page. The product-page delivery line now reads
from settings: "Delivery ৳70 inside Dhaka, ৳130 outside
Dhaka — free over ৳3,000. 2–3 days inside Dhaka, 3–5 days
outside Dhaka." Free-over-৳3,000 kept (user did not ask to
remove it; flagged with a one-tap removal option). Note: the
Supabase store_settings row still holds 60/120 — update from
Admin → Settings if the database is ever switched on.
Verified in Playwright: product line exact, cart drawer
delivery ৳70, 0 errors.

Third real product (15 Dec 2026): Plextone RX3 PLUS Wired
Gaming Earphone added as the new FIRST Featured product at
৳1,199 (id p25, Gaming Accessories; K8 moved to second, XG88
Pro third; catalogue now 25 products). Photo made from the
user's box image in the catalogue style (green cable, clear
RGB earbuds, boom mic, inline remote, Type-C plug; no box or
anime character; public/assets/product-rx3-plus.jpg
1200×1200). Presentation set by the user in the same request:
"Favourite" badge (new badge option, also in admin form), old
price ৳1,300 crossed out to ৳1,199 (-8%, save ৳101), 113
reviews, and his exact English description (dual-microphone
system, reinforced wire, cross-platform). Specs from his
text/box only (RGB lighting, dual microphone, reinforced
cable, Mobile Phone / PC / PS5 / iPad Pro compatibility);
rating 5 / sold 0 / stock 50 placeholders until he gives real
values. Verified in Playwright (Featured order RX3, K8, XG88;
shop count 25; product page title/price/description; 0
overflow, 0 errors).

About page reveal (9 Dec 2026): prepared ahead of the user's
next request, in the same system as Home/Shop/Contact — the
logo settles from a soft zoom and the "Technology with
Blessings" heading fades up a beat later (120ms). Only two
animated elements, since the page is a short placeholder;
no sideways motion, so no overflow risk. Reduced-motion safe.
Verified locally in Playwright (2 animated elements, both
settle at opacity 1, 0 overflow, 0 page errors); live deploy
and live check still pending.
