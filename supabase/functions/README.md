# Payments & Couriers — Supabase Edge Functions

Server-side integration for **SSLCommerz, bKash, Nagad** (payments)
and **Steadfast, Pathao** (couriers). All secrets live in Edge
Function secrets — never in the repo, never in the frontend.

> **STATUS: PENDING CONFIGURATION — nothing here is live.**
> The code is complete, but no gateway or courier will work until
> real credentials are set (below) and sandbox tests pass. The shop
> says so honestly: if a gateway is not configured, checkout shows
> the real error instead of pretending a payment succeeded.

## How it works

```
Customer places order (place_order RPC, Step 8)
  → order status "Payment Pending" (COD → "Confirmed")
Customer clicks Pay Now (or is redirected after placing the order)
  → payments-initiate (Edge Function, JWT required)
      amount read from the ORDER ROW, never from the browser
      → gateway session created → payments row (status: initiated)
      → customer redirected to the gateway to pay
Gateway calls payments-callback
  → server-side verification with the gateway (val_id / Execute /
    verify/payment) + amount check
  → apply_payment_result() in the database (idempotent — a
    duplicated callback can never pay twice)
  → customer redirected to /#/order/{id}?payment=success|failed|cancelled
Admin books delivery from the order page
  → couriers-create (admin only) → tracking number + consignment
    id saved on the order
Status updates: couriers-track (manual) or couriers-webhook
  (courier POSTs updates; the stored status always comes from a
  fresh courier API lookup, never from the webhook payload alone)
```

## Files

| Function | Purpose |
| --- | --- |
| `payments-initiate` | Create a gateway session for an order (JWT required) |
| `payments-callback` | Gateway returns + IPN, server-side verification (public) |
| `couriers-create` | Book Steadfast / Pathao delivery (admin only) |
| `couriers-track` | Fresh status lookup for one order (owner or admin) |
| `couriers-webhook` | Courier status webhooks (public) |
| `_shared/gateways/*` | SSLCommerz / bKash / Nagad clients |
| `_shared/couriers/*` | Steadfast / Pathao clients |
| `_shared/db.ts` | Service-role client + JWT auth helpers |

## 1. Run migration 003

In Supabase → SQL Editor, after `001_admin.sql` and
`002_full_backend.sql`:

```
supabase/migrations/003_payments_couriers.sql
```

It creates the `payments` table, courier fields on `orders`,
zone delivery fees on `store_settings`, the zone-aware
`place_order()`, and the idempotent `apply_payment_result()`.

## 2. Get sandbox credentials

| Service | Where | Notes |
| --- | --- | --- |
| SSLCommerz | https://developer.sslcommerz.com → register a sandbox store | Store ID + Store Password. Sandbox base is `sandbox.sslcommerz.com`. |
| bKash | https://pgw-integration.bkash.com / https://developer.bka.sh | App key, app secret, username, password. Sandbox base is `tokenized.sandbox.bka.sh`. |
| Nagad | https://developer.nagad.com.bd | Merchant ID + RSA key pair (generate with `openssl genrsa`, upload your public key to the portal, download Nagad's PG public key). The base URL comes from onboarding — known sandbox hosts: `https://sandboxapi.nagad.com.bd/remote-payment-gateway-1.0/api/dfs` and `https://sandbox.mynagad.com`. |
| Steadfast | Steadfast merchant panel → API → Your API keys | Api-Key + Secret-Key. **Steadfast has NO sandbox — every booking on a live key is a real parcel.** |
| Pathao | Pathao merchant panel → Developer API | Client ID, Client Secret, panel username/password, Store ID. City/zone/area ids come from the panel's lists. Staging base: `https://hermes-api.p-stageenv.xyz`. |

## 3. Set the secrets

Secrets are set on the Supabase project, not in `.env`:

```bash
supabase login
supabase link --project-ref <your-project-ref>

# Site URL (where the shop lives — used for payment redirects)
supabase secrets set SITE_URL=https://<you>.github.io/al-barakah-gadgets

# SSLCommerz
supabase secrets set SSLCOMMERZ_STORE_ID=... SSLCOMMERZ_STORE_PASSWORD=... SSLCOMMERZ_SANDBOX=true

# bKash
supabase secrets set BKASH_APP_KEY=... BKASH_APP_SECRET=... BKASH_USERNAME=... BKASH_PASSWORD=... BKASH_SANDBOX=true

# Nagad (keys as base64 of the PEM text, so newlines survive)
#   base64 -w0 merchant_private.pem
#   base64 -w0 nagad_pg_public.pem
supabase secrets set NAGAD_MERCHANT_ID=... NAGAD_BASE_URL=https://sandboxapi.nagad.com.bd/remote-payment-gateway-1.0/api/dfs NAGAD_MERCHANT_PRIVATE_KEY=... NAGAD_PG_PUBLIC_KEY=...

# Steadfast
supabase secrets set STEADFAST_API_KEY=... STEADFAST_SECRET_KEY=...

# Pathao
supabase secrets set PATHAO_CLIENT_ID=... PATHAO_CLIENT_SECRET=... PATHAO_USERNAME=... PATHAO_PASSWORD=... PATHAO_STORE_ID=...
# optional: PATHAO_BASE_URL=https://hermes-api.p-stageenv.xyz  (staging)
# optional: PATHAO_WEBHOOK_SECRET=<a long secret you choose>
```

Only set the secrets for the providers you actually use — a
missing provider simply returns a clear error when chosen.

## 4. Deploy the functions

```bash
supabase functions deploy payments-initiate
supabase functions deploy payments-callback
supabase functions deploy couriers-create
supabase functions deploy couriers-track
supabase functions deploy couriers-webhook
```

`SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`
are provided automatically inside Edge Functions — do not set them.

## 5. Register the callback / webhook URLs

In each provider's panel, register these URLs (replace
`<project-ref>` with your Supabase project ref):

| Purpose | URL |
| --- | --- |
| SSLCommerz success / fail / cancel / IPN | Set automatically by `payments-initiate` — no panel step needed (the function builds the URLs). |
| bKash callback | Set automatically by `payments-initiate`. |
| Nagad callback | Set automatically by `payments-initiate`. |
| Steadfast webhook | `https://<project-ref>.supabase.co/functions/v1/couriers-webhook?courier=steadfast` |
| Pathao webhook | `https://<project-ref>.supabase.co/functions/v1/couriers-webhook?courier=pathao` |

## 6. Test checklist (sandbox first)

Payments — for each gateway:
- [ ] Successful payment → order becomes Paid + Confirmed, payment row `paid`
- [ ] Wrong PIN / insufficient balance → order stays Payment Pending, payment row `failed`
- [ ] Customer cancels on the gateway page → payment row `cancelled`
- [ ] Customer closes the tab after paying → payment stays `initiated` until re-verified (Pay Now retries safely)
- [ ] Same callback delivered twice → order is still paid exactly once
- [ ] Tampered amount in the callback → NOT marked paid
- [ ] A second payment attempt on an already-paid order → rejected (409)

Couriers:
- [ ] Book Steadfast for a COD order → tracking code saved, COD amount = order total
- [ ] Book Steadfast for a prepaid order → COD amount = 0
- [ ] Book Pathao with city/zone/area ids → consignment id saved
- [ ] Book the same order twice → rejected (409)
- [ ] Check status → delivery status updates on the order
- [ ] Webhook status update → delivery status updates (verified by API lookup)

## Going live

- Flip `*_SANDBOX` to `false` (SSLCommerz, bKash) and replace
  sandbox credentials with live ones; for Nagad use the live
  base URL from onboarding.
- Make one low-value live payment per gateway and refund it.
- Keep sandbox and live secrets strictly apart — a test must
  never touch real money.
- Steadfast has no sandbox: the first live booking IS a real parcel.
