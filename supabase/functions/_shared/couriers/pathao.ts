// Pathao Courier client (server-side only).
//
// Pathao Merchant API (from the merchant panel / Developer API):
//   Base (live): https://api-hermes.pathao.com
//   Base (staging): https://hermes-api.p-stageenv.xyz
//   Token: POST /aladdin/api/v1/issue-token
//     { client_id, client_secret, username, password, grant_type: 'password' }
//     → { access_token, refresh_token, expires_in }
//   Create order: POST /aladdin/api/v1/orders
//     headers: Authorization: Bearer <access_token>
//     { store_id, merchant_order_id, recipient_name, recipient_phone,
//       recipient_address, city_id, zone_id, area_id,
//       delivery_type: 48 (Normal) | 12 (On-Demand),
//       item_type: 1 (Document) | 2 (Parcel),
//       item_quantity, item_weight, amount_to_collect,
//       special_instruction?, item_description? }
//     → { consignment_id, merchant_order_id, order_status, delivery_fee }
//   Order info: GET /aladdin/api/v1/orders/{consignment_id}
//   Webhooks: Pathao POSTs parcel status to your webhook URL;
//   verify with the X-Pathao-Signature header (HMAC-SHA256 with
//   your webhook secret). The panel also does a one-time
//   verification echo with X-Pathao-Merchant-Webhook-Integration-Secret.
//
//   Pathao needs city_id / zone_id / area_id for the delivery
//   address — those come from the Pathao panel (Developer API →
//   city/zone/area lists). The admin supplies them when booking;
//   see couriers-create.
// Secrets: PATHAO_CLIENT_ID, PATHAO_CLIENT_SECRET, PATHAO_USERNAME,
//          PATHAO_PASSWORD, PATHAO_STORE_ID,
//          PATHAO_BASE_URL (default live), PATHAO_WEBHOOK_SECRET
import { env, requireEnv } from '../env.ts'

export interface PathaoConfig {
  clientId: string
  clientSecret: string
  username: string
  password: string
  storeId: string
  base: string
  webhookSecret?: string
}

export function pathaoConfig(): PathaoConfig {
  return {
    clientId: requireEnv('PATHAO_CLIENT_ID'),
    clientSecret: requireEnv('PATHAO_CLIENT_SECRET'),
    username: requireEnv('PATHAO_USERNAME'),
    password: requireEnv('PATHAO_PASSWORD'),
    storeId: requireEnv('PATHAO_STORE_ID'),
    base: (env('PATHAO_BASE_URL') ?? 'https://api-hermes.pathao.com').replace(/\/$/, ''),
    webhookSecret: env('PATHAO_WEBHOOK_SECRET'),
  }
}

// Access tokens live ~1 day; keep one in memory and refresh early.
let cachedToken: { token: string; expiresAt: number } | null = null

export async function issuePathaoToken(
  cfg: PathaoConfig = pathaoConfig(),
): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAt) {
    return cachedToken.token
  }
  const res = await fetch(`${cfg.base}/aladdin/api/v1/issue-token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      username: cfg.username,
      password: cfg.password,
      grant_type: 'password',
    }),
  })
  const data = (await res.json()) as Record<string, unknown>
  if (typeof data.access_token !== 'string') {
    throw new Error(
      `Pathao token issue failed: ${String(data.message ?? data.error ?? res.status)}`,
    )
  }
  const expiresIn = Number(data.expires_in ?? 86400)
  cachedToken = {
    token: data.access_token,
    expiresAt: Date.now() + Math.max(60, expiresIn - 60) * 1000,
  }
  return cachedToken.token
}

export interface PathaoCreateParams {
  storeId: string
  merchantOrderId: string
  recipientName: string
  recipientPhone: string
  recipientAddress: string
  cityId: number
  zoneId: number
  areaId: number
  deliveryType?: 48 | 12
  itemType?: 1 | 2
  itemQuantity: number
  itemWeight: number
  /** Cash to collect on delivery (0 when already paid online). */
  amountToCollect: number
  specialInstruction?: string
  itemDescription?: string
}

export interface PathaoCreateResult {
  consignmentId: string
  merchantOrderId: string
  orderStatus: string
  deliveryFee?: number
  raw: Record<string, unknown>
}

export async function createPathaoOrder(
  params: PathaoCreateParams,
  cfg: PathaoConfig = pathaoConfig(),
): Promise<PathaoCreateResult> {
  const token = await issuePathaoToken(cfg)
  const res = await fetch(`${cfg.base}/aladdin/api/v1/orders`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      store_id: params.storeId,
      merchant_order_id: params.merchantOrderId,
      recipient_name: params.recipientName,
      recipient_phone: params.recipientPhone,
      recipient_address: params.recipientAddress,
      city_id: params.cityId,
      zone_id: params.zoneId,
      area_id: params.areaId,
      delivery_type: params.deliveryType ?? 48,
      item_type: params.itemType ?? 2,
      item_quantity: params.itemQuantity,
      item_weight: params.itemWeight,
      amount_to_collect: params.amountToCollect,
      special_instruction: params.specialInstruction ?? '',
      item_description: params.itemDescription ?? 'Gadgets',
    }),
  })
  const data = (await res.json()) as Record<string, unknown>
  if (typeof data.consignment_id !== 'string') {
    throw new Error(
      `Pathao create order failed: ${String(data.message ?? JSON.stringify(data).slice(0, 300))}`,
    )
  }
  return {
    consignmentId: data.consignment_id,
    merchantOrderId: String(data.merchant_order_id ?? params.merchantOrderId),
    orderStatus: String(data.order_status ?? ''),
    deliveryFee: typeof data.delivery_fee === 'number' ? data.delivery_fee : undefined,
    raw: data,
  }
}

export interface PathaoStatus {
  orderStatus: string
  raw: Record<string, unknown>
}

export async function getPathaoOrder(
  consignmentId: string,
  cfg: PathaoConfig = pathaoConfig(),
): Promise<PathaoStatus> {
  const token = await issuePathaoToken(cfg)
  const res = await fetch(
    `${cfg.base}/aladdin/api/v1/orders/${encodeURIComponent(consignmentId)}`,
    {
      headers: { Accept: 'application/json', Authorization: `Bearer ${token}` },
    },
  )
  const data = (await res.json()) as Record<string, unknown>
  const inner = (data.data ?? data) as Record<string, unknown>
  if (typeof inner.order_status !== 'string') {
    throw new Error(
      `Pathao order lookup failed: ${String(data.message ?? JSON.stringify(data).slice(0, 300))}`,
    )
  }
  return { orderStatus: inner.order_status, raw: data }
}

/** Verify a Pathao webhook signature (HMAC-SHA256 of the raw body, hex). */
export async function verifyPathaoWebhook(
  rawBody: string,
  signatureHeader: string | null,
  cfg: PathaoConfig = pathaoConfig(),
): Promise<boolean> {
  if (!signatureHeader || !cfg.webhookSecret) return false
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(cfg.webhookSecret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(rawBody))
  const hex = [...new Uint8Array(sig)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
  const expected = signatureHeader.replace(/^sha256=/i, '').toLowerCase()
  return hex === expected
}
