// Starts an "Add money" payment: checks limits as the user, creates a Paymob
// intention, and returns the Unified Checkout URL for the app to open.
// Secrets: PAYMOB_SECRET_KEY, PAYMOB_PUBLIC_KEY, PAYMOB_INTEGRATION_IDS (comma-separated).
// Optional: APP_WEB_ORIGINS (comma-separated) to allow returning to the web app after paying.
import { createClient } from 'npm:@supabase/supabase-js@2';

import { allowedReturnUrl, CHECKOUT_URL, INTENTION_URL } from '../_shared/paymob.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply(405, { error: 'method_not_allowed' });

  const secretKey = Deno.env.get('PAYMOB_SECRET_KEY');
  const publicKey = Deno.env.get('PAYMOB_PUBLIC_KEY');
  const integrations = (Deno.env.get('PAYMOB_INTEGRATION_IDS') ?? '')
    .split(',')
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isInteger(n) && n > 0);
  if (!secretKey || !publicKey || integrations.length === 0) {
    return reply(503, { error: 'topups_not_configured' });
  }

  // The user's own client, so start_topup() sees auth.uid() and applies its limits.
  const userClient = createClient(SUPABASE_URL, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  });
  const { data: userData } = await userClient.auth.getUser();
  const user = userData.user;
  if (!user) return reply(401, { error: 'not_authenticated' });

  let amountCents: unknown;
  let returnUrl: string | null = null;
  try {
    const body = await req.json();
    amountCents = body.amount_cents;
    const webOrigins = (Deno.env.get('APP_WEB_ORIGINS') ?? '').split(',').map((s) => s.trim());
    returnUrl = allowedReturnUrl(body.return_url, webOrigins.filter(Boolean));
  } catch {
    return reply(400, { error: 'invalid_amount' });
  }
  if (!Number.isSafeInteger(amountCents)) return reply(400, { error: 'invalid_amount' });

  const { data: topupId, error: startError } = await userClient.rpc('start_topup', {
    p_amount_cents: amountCents,
  });
  if (startError) return reply(400, { error: startError.message });

  const { data: profile } = await userClient
    .from('profiles')
    .select('full_name')
    .eq('id', user.id)
    .single();
  const [firstName, ...rest] = (profile?.full_name ?? 'Qirsh user').trim().split(/\s+/);

  const res = await fetch(INTENTION_URL, {
    method: 'POST',
    headers: { Authorization: `Token ${secretKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      amount: amountCents,
      currency: 'EGP',
      payment_methods: integrations,
      items: [{ name: 'Qirsh wallet top-up', amount: amountCents, quantity: 1 }],
      // shortcut: Paymob requires a phone number and Qirsh doesn't collect one, so "NA" is sent.
      billing_data: {
        first_name: firstName.slice(0, 50),
        last_name: (rest.join(' ') || 'NA').slice(0, 50),
        email: user.email,
        phone_number: 'NA',
      },
      special_reference: topupId,
      notification_url: `${SUPABASE_URL}/functions/v1/paymob-webhook`,
      // Paymob supports this for card and wallet payments; without it the user closes the page.
      ...(returnUrl ? { redirection_url: returnUrl } : {}),
    }),
  });
  const intention = await res.json().catch(() => null);
  if (!res.ok || !intention?.client_secret || !intention?.intention_order_id) {
    console.error('paymob intention failed', res.status, intention);
    return reply(502, { error: 'payment_provider_error' });
  }

  // Service role: topups is read-only to users. Links Paymob's order to this top-up.
  const admin = createClient(SUPABASE_URL, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { error: linkError } = await admin
    .from('topups')
    .update({ paymob_order_id: intention.intention_order_id })
    .eq('id', topupId);
  if (linkError) {
    console.error('link topup failed', linkError);
    return reply(500, { error: 'payment_provider_error' });
  }

  const url = new URL(CHECKOUT_URL);
  url.searchParams.set('publicKey', publicKey);
  url.searchParams.set('clientSecret', intention.client_secret);
  return reply(200, { topup_id: topupId, checkout_url: url.toString() });
});
