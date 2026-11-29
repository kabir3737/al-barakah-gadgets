// Nagad Checkout client (server-side only).
//
// Docs: https://developer.nagad.com.bd
// Flow (RSA-signed, encrypted — every sensitive field):
//   1. Initialize: POST {base}/api/dfs/check-out/initialize/{merchantId}/{orderId}
//      body: { dateTime, sensitiveData, signature }
//      sensitiveData = RSA-encrypt (Nagad PG public key, PKCS#1 v1.5)
//        { merchantId, datetime, orderId, challenge }
//      signature = SHA-256 sign (merchant private key) of the same JSON.
//      Response sensitiveData decrypts to { paymentReferenceId, challenge }.
//   2. Complete: POST {base}/api/dfs/check-out/complete/{paymentReferenceId}
//      body: { sensitiveData, signature, merchantCallbackURL }
//      sensitiveData = RSA-encrypt
//        { merchantId, orderId, currencyCode: '050', amount, challenge }
//      Response: { status: 'Success', callBackUrl } — redirect the
//      customer there to pay.
//   3. Callback: Nagad redirects to merchantCallbackURL with
//      ?payment_ref_id=...&order_id=...&status=Success
//   4. Verify (the ONLY proof): GET {base}/api/dfs/verify/payment/{paymentReferenceId}
//      → { status, orderId, amount, issuerPaymentRefNo, ... }
//
// Base URL: NO default — it comes from Nagad onboarding
// (NAGAD_BASE_URL). Known sandbox hosts from the docs:
//   https://sandboxapi.nagad.com.bd/remote-payment-gateway-1.0/api/dfs
//   https://sandbox.mynagad.com
// Live host comes with the production onboarding details.
// Secrets: NAGAD_MERCHANT_ID, NAGAD_BASE_URL,
//          NAGAD_MERCHANT_PRIVATE_KEY, NAGAD_PG_PUBLIC_KEY.
// Keys are stored as base64 of the PEM text (so newlines survive
// in environment variables). Generate the pair with:
//   openssl genrsa -out merchant_private.pem 2048
//   openssl rsa -in merchant_private.pem -pubout -out merchant_public.pem
// Upload merchant_public.pem to the Nagad portal; the PG public
// key is downloaded from the portal.
import { nagadDateTime, randomHex } from '../http.ts'
import { requireEnv } from '../env.ts'

export interface NagadConfig {
  merchantId: string
  base: string
  merchantPrivateKeyPem: string
  pgPublicKeyPem: string
}

export function nagadConfig(): NagadConfig {
  return {
    merchantId: requireEnv('NAGAD_MERCHANT_ID'),
    base: requireEnv('NAGAD_BASE_URL').replace(/\/$/, ''),
    merchantPrivateKeyPem: pemFromBase64(requireEnv('NAGAD_MERCHANT_PRIVATE_KEY')),
    pgPublicKeyPem: pemFromBase64(requireEnv('NAGAD_PG_PUBLIC_KEY')),
  }
}

/** Env values hold base64(PEM text) — decode back to PEM text. */
function pemFromBase64(value: string): string {
  const trimmed = value.trim()
  if (trimmed.startsWith('-----BEGIN')) return trimmed
  return atob(trimmed)
}

// ------------------------------------------------------------------
// RSA (PKCS#1 v1.5) — pure BigInt, no WebCrypto algorithm support
// needed. Nagad encrypts with RSAES-PKCS1-v1_5 and signs with
// RSASSA-PKCS1-v1_5 (SHA-256); implementing both by hand keeps this
// working on every runtime (Deno, Node, browsers) instead of
// depending on which RSA algorithms a given WebCrypto build ships.
// ------------------------------------------------------------------

function pemToBytes(pem: string): Uint8Array {
  const b64 = pem
    .replace(/-----BEGIN [^-]+-----/g, '')
    .replace(/-----END [^-]+-----/g, '')
    .replace(/\s+/g, '')
  const bin = atob(b64)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return bytes
}

function b64encodeBytes(bytes: Uint8Array): string {
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin)
}

function bytesToBigInt(bytes: Uint8Array): bigint {
  let n = 0n
  for (const b of bytes) n = (n << 8n) | BigInt(b)
  return n
}

function bigIntToBytes(n: bigint, length: number): Uint8Array {
  const out = new Uint8Array(length)
  let v = n
  for (let i = length - 1; i >= 0; i--) {
    out[i] = Number(v & 0xffn)
    v >>= 8n
  }
  return out
}

function modPow(base: bigint, exp: bigint, mod: bigint): bigint {
  let result = 1n
  let b = base % mod
  let e = exp
  while (e > 0n) {
    if (e & 1n) result = (result * b) % mod
    b = (b * b) % mod
    e >>= 1n
  }
  return result
}

interface Tlv {
  tag: number
  value: Uint8Array
  next: number
}

/** Minimal DER TLV reader (short + long form lengths). */
function readTlv(bytes: Uint8Array, offset: number): Tlv {
  const tag = bytes[offset]
  let pos = offset + 1
  let length = bytes[pos++]
  if (length & 0x80) {
    const nBytes = length & 0x7f
    length = 0
    for (let i = 0; i < nBytes; i++) length = (length << 8) | bytes[pos++]
  }
  const value = bytes.slice(pos, pos + length)
  return { tag, value, next: pos + length }
}

/** Walk a SEQUENCE's children. */
function seqChildren(bytes: Uint8Array): Tlv[] {
  const out: Tlv[] = []
  let pos = 0
  while (pos < bytes.length) {
    const tlv = readTlv(bytes, pos)
    out.push(tlv)
    pos = tlv.next
  }
  return out
}

function integerValue(tlv: Tlv): bigint {
  // Strip a leading zero byte (DER uses it for positive integers).
  let v = tlv.value
  if (v.length > 1 && v[0] === 0) v = v.slice(1)
  return bytesToBigInt(v)
}

/** SPKI public key → { n, e }. */
function parsePublicKey(pem: string): { n: bigint; e: bigint } {
  const der = pemToBytes(pem)
  const root = readTlv(der, 0)
  const [_, bitString] = seqChildren(root.value)
  // BIT STRING: first byte is the unused-bits count.
  const keyDer = bitString.value.slice(1)
  const keySeq = readTlv(keyDer, 0)
  const [n, e] = seqChildren(keySeq.value)
  return { n: integerValue(n), e: integerValue(e) }
}

/** PKCS#8 private key → { n, d }. */
function parsePrivateKey(pem: string): { n: bigint; d: bigint } {
  const der = pemToBytes(pem)
  const root = readTlv(der, 0)
  const [, , octetString] = seqChildren(root.value)
  const keySeq = readTlv(octetString.value, 0)
  const [, n, e, d] = seqChildren(keySeq.value)
  void e
  return { n: integerValue(n), d: integerValue(d) }
}

function modulusByteLength(n: bigint): number {
  return Math.ceil(n.toString(2).length / 8)
}

function randomNonZeroBytes(length: number): Uint8Array {
  const out = new Uint8Array(length)
  let filled = 0
  while (filled < length) {
    const chunk = new Uint8Array(length - filled)
    crypto.getRandomValues(chunk)
    for (const b of chunk) {
      if (b !== 0) out[filled++] = b
    }
  }
  return out
}

export async function nagadEncrypt(plain: string, pgPublicKeyPem: string): Promise<string> {
  const { n, e } = parsePublicKey(pgPublicKeyPem)
  const k = modulusByteLength(n)
  const message = new TextEncoder().encode(plain)
  if (message.length > k - 11) {
    throw new Error('Nagad encrypt: message too long for the RSA key.')
  }
  const ps = randomNonZeroBytes(k - message.length - 3)
  const em = new Uint8Array(k)
  em[0] = 0x00
  em[1] = 0x02
  em.set(ps, 2)
  em[2 + ps.length] = 0x00
  em.set(message, 3 + ps.length)
  const c = modPow(bytesToBigInt(em), e, n)
  return b64encodeBytes(bigIntToBytes(c, k))
}

export async function nagadSign(plain: string, merchantPrivateKeyPem: string): Promise<string> {
  const { n, d } = parsePrivateKey(merchantPrivateKeyPem)
  const k = modulusByteLength(n)
  const hash = new Uint8Array(
    await crypto.subtle.digest('SHA-256', new TextEncoder().encode(plain)),
  )
  // DigestInfo prefix for SHA-256 (RFC 8017).
  const prefix = new Uint8Array([
    0x30, 0x31, 0x30, 0x0d, 0x06, 0x09, 0x60, 0x86, 0x48, 0x01,
    0x65, 0x03, 0x04, 0x02, 0x01, 0x05, 0x00, 0x04, 0x20,
  ])
  const t = new Uint8Array(prefix.length + hash.length)
  t.set(prefix, 0)
  t.set(hash, prefix.length)
  const ps = new Uint8Array(k - t.length - 3).fill(0xff)
  const em = new Uint8Array(k)
  em[0] = 0x00
  em[1] = 0x01
  em.set(ps, 2)
  em[2 + ps.length] = 0x00
  em.set(t, 3 + ps.length)
  const s = modPow(bytesToBigInt(em), d, n)
  return b64encodeBytes(bigIntToBytes(s, k))
}

export async function nagadDecrypt(cipherB64: string, merchantPrivateKeyPem: string): Promise<string> {
  const { n, d } = parsePrivateKey(merchantPrivateKeyPem)
  const k = modulusByteLength(n)
  const bin = atob(cipherB64.replace(/\s+/g, ''))
  const cipherBytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) cipherBytes[i] = bin.charCodeAt(i)
  const c = bytesToBigInt(cipherBytes)
  const em = bigIntToBytes(modPow(c, d, n), k)
  if (em[0] !== 0x00 || em[1] !== 0x02) {
    throw new Error('Nagad decrypt: bad padding.')
  }
  let sep = 2
  while (sep < em.length && em[sep] !== 0x00) sep++
  if (sep >= em.length) throw new Error('Nagad decrypt: bad padding.')
  return new TextDecoder().decode(em.slice(sep + 1))
}

export interface NagadCreateResult {
  callBackUrl: string
  paymentReferenceId: string
  /** Nagad's order id (capped at 20 chars) — stored so verify can match it. */
  nagadOrderId: string
}

/**
 * Initialize + complete in one call. Returns the URL the customer
 * pays on, and the paymentReferenceId the callback will carry.
 * `orderId` is capped at 20 characters by Nagad — pass a short
 * unique ref (the caller derives it from the transaction id).
 */
export async function createNagadPayment(
  params: {
    orderId: string
    amount: number
    callbackUrl: string
    clientIp?: string
  },
  cfg: NagadConfig = nagadConfig(),
): Promise<NagadCreateResult> {
  const orderId = params.orderId.slice(0, 20)
  const dateTime = nagadDateTime()
  const challenge = randomHex(10)
  const headers = {
    'Content-Type': 'application/json',
    'X-KM-IP-V4': params.clientIp ?? '0.0.0.0',
    'X-KM-Client-Type': 'PC_WEB',
    'X-KM-Api-Version': 'v-0.2.0',
  }

  // 1. Initialize
  const initSensitive = JSON.stringify({
    merchantId: cfg.merchantId,
    datetime: dateTime,
    orderId,
    challenge,
  })
  const initRes = await fetch(
    `${cfg.base}/api/dfs/check-out/initialize/${cfg.merchantId}/${orderId}`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        dateTime,
        sensitiveData: await nagadEncrypt(initSensitive, cfg.pgPublicKeyPem),
        signature: await nagadSign(initSensitive, cfg.merchantPrivateKeyPem),
      }),
    },
  )
  const init = (await initRes.json()) as Record<string, unknown>
  if (typeof init.sensitiveData !== 'string') {
    throw new Error(`Nagad initialize failed: ${String(init.message ?? initRes.status)}`)
  }
  const { paymentReferenceId, challenge: returnedChallenge } = JSON.parse(
    await nagadDecrypt(init.sensitiveData, cfg.merchantPrivateKeyPem),
  ) as { paymentReferenceId: string; challenge: string }

  // 2. Complete — send the order details against that reference.
  const orderSensitive = JSON.stringify({
    merchantId: cfg.merchantId,
    orderId,
    currencyCode: '050', // BDT
    amount: params.amount.toFixed(2),
    challenge: returnedChallenge,
  })
  const completeRes = await fetch(
    `${cfg.base}/api/dfs/check-out/complete/${paymentReferenceId}`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        sensitiveData: await nagadEncrypt(orderSensitive, cfg.pgPublicKeyPem),
        signature: await nagadSign(orderSensitive, cfg.merchantPrivateKeyPem),
        merchantCallbackURL: params.callbackUrl,
      }),
    },
  )
  const complete = (await completeRes.json()) as Record<string, unknown>
  if (complete.status !== 'Success' || typeof complete.callBackUrl !== 'string') {
    throw new Error(`Nagad complete failed: ${String(complete.message ?? complete.status ?? completeRes.status)}`)
  }
  return {
    callBackUrl: complete.callBackUrl,
    paymentReferenceId,
    nagadOrderId: orderId,
  }
}

/** Server-side verification — the ONLY proof a Nagad payment happened. */
export async function verifyNagadPayment(
  paymentReferenceId: string,
  cfg: NagadConfig = nagadConfig(),
): Promise<Record<string, unknown>> {
  const res = await fetch(
    `${cfg.base}/api/dfs/verify/payment/${encodeURIComponent(paymentReferenceId)}`,
    { headers: { 'X-KM-Api-Version': 'v-0.2.0' } },
  )
  return (await res.json()) as Record<string, unknown>
}
