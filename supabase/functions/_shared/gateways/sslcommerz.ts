// SSLCommerz client (server-side only).
//
// Docs: https://sandbox-gw.sslcommerz.com/docs
//   Initiate:  POST {base}/gwprocess/v4/api.php
//   Validate:  GET  {base}/validator/api/validationserverAPI.php
//              ?val_id=...&store_id=...&store_passwd=...&v=1&format=json
//   IPN:       SSLCommerz POSTs the payment notification (with val_id)
//              to the ipn_url you registered.
//   Sandbox base: https://sandbox.sslcommerz.com
//   Live base:    https://securepay.sslcommerz.com
// Secrets: SSLCOMMERZ_STORE_ID, SSLCOMMERZ_STORE_PASSWORD,
//          SSLCOMMERZ_SANDBOX=true|false
import { envFlag, requireEnv } from '../env.ts'

export interface SslConfig {
  storeId: string
  storePasswd: string
  base: string
  sandbox: boolean
}

export function sslcommerzConfig(): SslConfig {
  const sandbox = envFlag('SSLCOMMERZ_SANDBOX', true)
  return {
    storeId: requireEnv('SSLCOMMERZ_STORE_ID'),
    storePasswd: requireEnv('SSLCOMMERZ_STORE_PASSWORD'),
    base: sandbox ? 'https://sandbox.sslcommerz.com' : 'https://securepay.sslcommerz.com',
    sandbox,
  }
}

export interface SslInitParams {
  tranId: string
  amount: number
  customerName: string
  customerEmail?: string
  customerPhone: string
  customerAddress: string
  successUrl: string
  failUrl: string
  cancelUrl: string
  ipnUrl: string
}

export interface SslInitResult {
  gatewayUrl: string
  sessionKey: string
}

/**
 * Create a payment session. The customer is then redirected to
 * gatewayUrl to pay (card, bKash, Nagad, Rocket, bank transfer —
 * whatever SSLCommerz offers for this store).
 */
export async function initiateSslcommerz(
  params: SslInitParams,
  cfg: SslConfig = sslcommerzConfig(),
): Promise<SslInitResult> {
  const body = new URLSearchParams({
    store_id: cfg.storeId,
    store_passwd: cfg.storePasswd,
    total_amount: params.amount.toFixed(2),
    currency: 'BDT',
    tran_id: params.tranId,
    success_url: params.successUrl,
    fail_url: params.failUrl,
    cancel_url: params.cancelUrl,
    ipn_url: params.ipnUrl,
    cus_name: params.customerName,
    cus_email: params.customerEmail ?? '',
    cus_phone: params.customerPhone,
    cus_add1: params.customerAddress,
    cus_city: 'Dhaka',
    cus_country: 'Bangladesh',
    shipping_method: 'Courier',
    product_name: 'Al-Barakah Gadgets order',
    product_category: 'Electronics',
    product_profile: 'general',
  })
  const res = await fetch(`${cfg.base}/gwprocess/v4/api.php`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  })
  const data = (await res.json()) as Record<string, unknown>
  if (data.status !== 'SUCCESS' || typeof data.GatewayPageURL !== 'string') {
    throw new Error(
      `SSLCommerz initiate failed: ${String(data.failedreason ?? data.status ?? res.status)}`,
    )
  }
  return {
    gatewayUrl: data.GatewayPageURL,
    sessionKey: String(data.sessionkey ?? ''),
  }
}

export interface SslValidation {
  status: string
  tranId: string
  amount: number
  currency: string
  valId: string
  raw: Record<string, unknown>
}

/**
 * Server-side validation — the ONLY proof a payment happened.
 * Never trust the success redirect alone: always validate the
 * val_id SSLCommerz sends, and compare tran_id + amount with
 * your own payment row before marking anything Paid.
 */
export async function validateSslcommerz(
  valId: string,
  cfg: SslConfig = sslcommerzConfig(),
): Promise<SslValidation> {
  const url =
    `${cfg.base}/validator/api/validationserverAPI.php` +
    `?val_id=${encodeURIComponent(valId)}` +
    `&store_id=${encodeURIComponent(cfg.storeId)}` +
    `&store_passwd=${encodeURIComponent(cfg.storePasswd)}&v=1&format=json`
  const res = await fetch(url)
  const data = (await res.json()) as Record<string, unknown>
  return {
    status: String(data.status ?? ''),
    tranId: String(data.tran_id ?? ''),
    amount: Number(data.amount ?? NaN),
    currency: String(data.currency ?? ''),
    valId,
    raw: data,
  }
}
