// Steadfast Courier client (server-side only).
//
// Steadfast's merchant API (from the in-panel API guide, 2026):
//   Base: https://portal.packzy.com/api/v1
//         (also https://portal.steadfast.com.bd/api/v1)
//   Auth headers on every call: Api-Key, Secret-Key
//   Create order:   POST /create_order
//     { invoice, recipient_name, recipient_phone, recipient_address,
//       cod_amount, note? }
//     → { status: 'success', consignment: { consignment_id, tracking_code } }
//   Status:  GET /status_by_trackingcode/{trackingCode}
//            GET /status_by_cid/{consignmentId}
//            GET /status_by_invoice/{invoice}
//     → { status: 'success', delivery_status: 'in_review' | ... }
//   Public tracking page: https://steadfast.com.bd/t/{trackingCode}
//   Webhooks: Steadfast POSTs status updates to your webhook URL;
//   the payload is HMAC-SHA256 signed with the secret key.
//
//   ⚠️ Steadfast has NO sandbox. Every booking on a live key is a
//   REAL parcel. Test with a fake fetch / a test invoice first,
//   and never book a parcel you do not intend to ship.
// Secrets: STEADFAST_API_KEY, STEADFAST_SECRET_KEY
import { requireEnv } from '../env.ts'

export interface SteadfastConfig {
  apiKey: string
  secretKey: string
  base: string
}

export function steadfastConfig(): SteadfastConfig {
  return {
    apiKey: requireEnv('STEADFAST_API_KEY'),
    secretKey: requireEnv('STEADFAST_SECRET_KEY'),
    base: 'https://portal.packzy.com/api/v1',
  }
}

export interface SteadfastCreateParams {
  invoice: string
  recipientName: string
  recipientPhone: string
  recipientAddress: string
  /** Cash to collect on delivery (0 when already paid online). */
  codAmount: number
  note?: string
}

export interface SteadfastCreateResult {
  consignmentId: number
  trackingCode: string
  status: string
  raw: Record<string, unknown>
}

export async function createSteadfastOrder(
  params: SteadfastCreateParams,
  cfg: SteadfastConfig = steadfastConfig(),
): Promise<SteadfastCreateResult> {
  const res = await fetch(`${cfg.base}/create_order`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Api-Key': cfg.apiKey,
      'Secret-Key': cfg.secretKey,
    },
    body: JSON.stringify({
      invoice: params.invoice,
      recipient_name: params.recipientName,
      recipient_phone: params.recipientPhone,
      recipient_address: params.recipientAddress,
      cod_amount: params.codAmount,
      note: params.note ?? '',
    }),
  })
  const data = (await res.json()) as Record<string, unknown>
  const consignment = (data.consignment ?? {}) as Record<string, unknown>
  if (
    data.status !== 'success' ||
    typeof consignment.tracking_code !== 'string' ||
    consignment.consignment_id === undefined
  ) {
    throw new Error(
      `Steadfast create_order failed: ${String(data.message ?? JSON.stringify(data).slice(0, 300))}`,
    )
  }
  return {
    consignmentId: Number(consignment.consignment_id),
    trackingCode: consignment.tracking_code,
    status: String(consignment.status ?? data.status ?? ''),
    raw: data,
  }
}

export interface SteadfastStatus {
  deliveryStatus: string
  raw: Record<string, unknown>
}

/** Live status by tracking code. Always store consignment_id AND tracking_code at booking time — status calls only return delivery_status. */
export async function getSteadfastStatusByTrackingCode(
  trackingCode: string,
  cfg: SteadfastConfig = steadfastConfig(),
): Promise<SteadfastStatus> {
  const res = await fetch(
    `${cfg.base}/status_by_trackingcode/${encodeURIComponent(trackingCode)}`,
    { headers: { 'Api-Key': cfg.apiKey, 'Secret-Key': cfg.secretKey } },
  )
  const data = (await res.json()) as Record<string, unknown>
  if (data.status !== 'success' || typeof data.delivery_status !== 'string') {
    throw new Error(
      `Steadfast status lookup failed: ${String(data.message ?? JSON.stringify(data).slice(0, 300))}`,
    )
  }
  return { deliveryStatus: data.delivery_status, raw: data }
}

export function steadfastTrackingUrl(trackingCode: string): string {
  return `https://steadfast.com.bd/t/${trackingCode}`
}

/** Verify a Steadfast webhook signature (HMAC-SHA256 of the raw body, hex). */
export async function verifySteadfastWebhook(
  rawBody: string,
  signatureHeader: string | null,
  cfg: SteadfastConfig = steadfastConfig(),
): Promise<boolean> {
  if (!signatureHeader) return false
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(cfg.secretKey),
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
