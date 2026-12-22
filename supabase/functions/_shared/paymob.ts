/**
 * Paymob helpers shared by the edge functions. No Deno-only imports, so Jest can test them.
 * Docs: developers.paymob.com/paymob-docs/webhook-callbacks-and-hmac/hmac/hmac-transaction-callback
 */

/** Paymob's fixed field order for the transaction processed (POST) callback HMAC. */
const HMAC_FIELDS = [
  'amount_cents',
  'created_at',
  'currency',
  'error_occured',
  'has_parent_transaction',
  'id',
  'integration_id',
  'is_3d_secure',
  'is_auth',
  'is_capture',
  'is_refunded',
  'is_standalone_payment',
  'is_voided',
  'order.id',
  'owner',
  'pending',
  'source_data.pan',
  'source_data.sub_type',
  'source_data.type',
  'success',
] as const;

type Json = Record<string, unknown>;

function pick(obj: Json, path: string): unknown {
  return path.split('.').reduce<unknown>((v, k) => (v as Json | null | undefined)?.[k], obj);
}

/** The string Paymob signs: the field values above, concatenated. Booleans read "true"/"false". */
export function hmacString(obj: Json): string {
  // shortcut: a missing/null field counts as "" (not in Paymob's docs), check a real wallet callback.
  return HMAC_FIELDS.map((f) => {
    const v = pick(obj, f);
    return v == null ? '' : String(v);
  }).join('');
}

function toHex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** HMAC-SHA512 of hmacString(obj) with the account's HMAC secret, compared in constant time. */
export async function verifyHmac(obj: Json, received: string, secret: string): Promise<boolean> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-512' },
    false,
    ['sign']
  );
  const expected = toHex(
    await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(hmacString(obj)))
  );
  const got = received.toLowerCase();
  if (got.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ got.charCodeAt(i);
  return diff === 0;
}

/**
 * What a verified transaction callback means for a top-up:
 * - reverse: a successful refund or void transaction (is_refund / is_void), take its amount back
 * - settle: the payment itself, credit it (or mark it failed)
 * - ignore: still pending, or a refund/void that didn't go through
 */
export function callbackAction(obj: Json): 'reverse' | 'settle' | 'ignore' {
  if (obj.pending) return 'ignore';
  if (obj.is_refund === true || obj.is_void === true) return obj.success === true ? 'reverse' : 'ignore';
  return 'settle';
}

/**
 * Where Paymob may send the user back after checkout. Paymob adds the transaction details to the
 * URL, so only the app itself (qirsh://, or exp:// in Expo Go) and the given web origins qualify.
 */
export function allowedReturnUrl(url: unknown, webOrigins: string[]): string | null {
  if (typeof url !== 'string' || url.length > 500) return null;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol === 'qirsh:' || parsed.protocol === 'exp:') return url;
  if ((parsed.protocol === 'https:' || parsed.protocol === 'http:') && webOrigins.includes(parsed.origin)) {
    return url;
  }
  return null;
}

export const CHECKOUT_URL = 'https://eg.checkout.paymob.com/';
export const INTENTION_URL = 'https://accept.paymob.com/v1/intention/';
