// Paymob's transaction processed callback (POST, JSON, ?hmac=...).
// After the HMAC checks out: complete_topup() credits a payment, reverse_topup() takes back
// a refund or void.
// Secret: PAYMOB_HMAC_SECRET. Deployed with verify_jwt = false (Paymob sends no JWT).
import { createClient } from 'npm:@supabase/supabase-js@2';

import { callbackAction, verifyHmac } from '../_shared/paymob.ts';

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 });

  const secret = Deno.env.get('PAYMOB_HMAC_SECRET');
  if (!secret) return new Response('not configured', { status: 503 });

  const hmac = new URL(req.url).searchParams.get('hmac') ?? '';
  const body = await req.json().catch(() => null);
  const obj = body?.obj;
  if (body?.type !== 'TRANSACTION' || !obj) return new Response('ignored', { status: 200 });

  if (!(await verifyHmac(obj, hmac, secret))) {
    return new Response('bad signature', { status: 401 });
  }

  // Pending payments get a final callback once they settle.
  const action = callbackAction(obj);
  if (action === 'ignore') return new Response('ignored', { status: 200 });

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  );
  const { data, error } =
    action === 'reverse'
      ? await admin.rpc('reverse_topup', {
          p_paymob_order_id: obj.order?.id,
          p_paymob_transaction_id: obj.id,
          p_amount_cents: obj.amount_cents,
          p_currency: obj.currency,
        })
      : await admin.rpc('complete_topup', {
          p_paymob_order_id: obj.order?.id,
          p_paymob_transaction_id: obj.id,
          p_amount_cents: obj.amount_cents,
          p_currency: obj.currency,
          p_success: obj.success === true && !obj.is_voided && !obj.is_refunded,
        });
  if (error) {
    console.error(`${action} failed`, error);
    // 500 so Paymob retries; both functions are safe to run again.
    return new Response('error', { status: 500 });
  }
  if (data === 'reversed_with_shortfall') {
    console.warn('refund larger than the balance left, see topups.shortfall_cents', obj.order?.id);
  }
  // Paymob's docs don't say whether a refund also re-sends the original payment; if only that
  // arrives, nothing is taken back, so make it visible.
  if (action === 'settle' && (obj.is_refunded || obj.is_voided) && data === 'already_paid') {
    console.warn('original payment marked refunded/voided, no refund transaction seen', obj.order?.id);
  }
  return new Response(String(data), { status: 200 });
});
