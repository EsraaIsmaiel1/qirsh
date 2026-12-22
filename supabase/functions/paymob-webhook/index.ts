// Paymob's transaction processed callback (POST, JSON, ?hmac=...).
// Credits the wallet through complete_topup() only after the HMAC checks out.
// Secret: PAYMOB_HMAC_SECRET. Deployed with verify_jwt = false (Paymob sends no JWT).
import { createClient } from 'npm:@supabase/supabase-js@2';

import { verifyHmac } from '../_shared/paymob.ts';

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

  // Paymob sends a final callback once a pending payment settles.
  if (obj.pending) return new Response('pending', { status: 200 });

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  );
  const { data, error } = await admin.rpc('complete_topup', {
    p_paymob_order_id: obj.order?.id,
    p_paymob_transaction_id: obj.id,
    p_amount_cents: obj.amount_cents,
    p_currency: obj.currency,
    p_success: obj.success === true && !obj.is_voided && !obj.is_refunded,
  });
  if (error) {
    console.error('complete_topup failed', error);
    // 500 so Paymob retries; complete_topup is safe to run again.
    return new Response('error', { status: 500 });
  }
  return new Response(String(data), { status: 200 });
});
