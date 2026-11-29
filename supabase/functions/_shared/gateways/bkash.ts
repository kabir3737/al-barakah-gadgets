// bKash Tokenized Checkout client (server-side only).
//
// Docs: https://developer.bka.sh/docs/tokenized-checkout-overview
//   Grant token: POST {base}/token/grant
//                headers: username, password
//                body: { app_key, app_secret }
//   Create:      POST {base}/create
//                headers: Authorization: <id_token>, X-APP-Key: <app_key>
//                body: { mode: '0011', payerReference, callbackURL,
//                        amount, currency: 'BDT', intent: 'sale',
//                        merchantInvoiceNumber }
//   Execute:     POST {base}/execute   body: { paymentID }
//   Query:       POST {base}/payment/status  body: { paymentID }
//   Callback:    bKash redirects to callbackURL with
//                ?paymentID=...&status=success|failure|cancel
//   Sandbox base: https://tokenized.sandbox.bka.sh/v1.2.0-beta/tokenized/checkout
//   Live base:    https://tokenized.pay.bka.sh/v1.2.0-beta/tokenized/checkout
// Secrets: BKASH_APP_KEY, BKASH_APP_SECRET, BKASH_USERNAME,
//          BKASH_PASSWORD, BKASH_SANDBOX=true|false
import { envFlag, requireEnv } from '../env.ts'

export interface BkashConfig {
  appKey: string
  appSecret: string
  username: string
  password: string
  base: string
  sandbox: boolean
}

export function bkashConfig(): BkashConfig {
  const sandbox = envFlag('BKASH_SANDBOX', true)
  return {
    appKey: requireEnv('BKASH_APP_KEY'),
    appSecret: requireEnv('BKASH_APP_SECRET'),
    username: requireEnv('BKASH_USERNAME'),
    password: requireEnv('BKASH_PASSWORD'),
    base: sandbox
      ? 'https://tokenized.sandbox.bka.sh/v1.2.0-beta/tokenized/checkout'
      : 'https://tokenized.pay.bka.sh/v1.2.0-beta/tokenized/checkout',
    sandbox,
  }
}

// The id_token lives ~1 hour; keep it in memory and refresh early.
let cachedToken: { token: string; expiresAt: number } | null = null

export async function grantBkashToken(
  cfg: BkashConfig = bkashConfig(),
): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAt) {
    return cachedToken.token
  }
  const res = await fetch(`${cfg.base}/token/grant`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      username: cfg.username,
      password: cfg.password,
    },
    body: JSON.stringify({ app_key: cfg.appKey, app_secret: cfg.appSecret }),
  })
  const data = (await res.json()) as Record<string, unknown>
  if (typeof data.id_token !== 'string') {
    throw new Error(
      `bKash token grant failed: ${String(data.statusMessage ?? data.error ?? res.status)}`,
    )
  }
  const expiresIn = Number(data.expires_in ?? 3600)
  cachedToken = {
    token: data.id_token,
    expiresAt: Date.now() + Math.max(60, expiresIn - 60) * 1000,
  }
  return cachedToken.token
}

async function bkashPost(
  path: string,
  body: Record<string, unknown>,
  cfg: BkashConfig,
): Promise<Record<string, unknown>> {
  const token = await grantBkashToken(cfg)
  const res = await fetch(`${cfg.base}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: token,
      'X-APP-Key': cfg.appKey,
    },
    body: JSON.stringify(body),
  })
  const data = (await res.json()) as Record<string, unknown>
  if (data.statusCode && data.statusCode !== '0000') {
    throw new Error(
      `bKash ${path} failed (${String(data.statusCode)}): ${String(data.statusMessage ?? '')}`,
    )
  }
  return data
}

export interface BkashCreateResult {
  bkashURL: string
  paymentID: string
}

/** Create a payment and get the URL the customer pays on. */
export async function createBkashPayment(
  params: {
    amount: number
    invoice: string
    callbackUrl: string
    payerReference: string
  },
  cfg: BkashConfig = bkashConfig(),
): Promise<BkashCreateResult> {
  const data = await bkashPost(
    '/create',
    {
      mode: '0011',
      payerReference: params.payerReference,
      callbackURL: params.callbackUrl,
      amount: params.amount.toFixed(2),
      currency: 'BDT',
      intent: 'sale',
      merchantInvoiceNumber: params.invoice,
    },
    cfg,
  )
  if (typeof data.bkashURL !== 'string' || typeof data.paymentID !== 'string') {
    throw new Error(`bKash create failed: ${JSON.stringify(data).slice(0, 300)}`)
  }
  return { bkashURL: data.bkashURL, paymentID: data.paymentID }
}

/**
 * Execute after the customer returns with status=success.
 * Only transactionStatus === 'Completed' means money moved.
 */
export async function executeBkashPayment(
  paymentID: string,
  cfg: BkashConfig = bkashConfig(),
): Promise<Record<string, unknown>> {
  return await bkashPost('/execute', { paymentID }, cfg)
}

/** Server-side status lookup — the reconciliation source of truth. */
export async function queryBkashPayment(
  paymentID: string,
  cfg: BkashConfig = bkashConfig(),
): Promise<Record<string, unknown>> {
  return await bkashPost('/payment/status', { paymentID }, cfg)
}
