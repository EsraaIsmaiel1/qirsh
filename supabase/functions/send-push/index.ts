// Sends the "money received" push for one incoming transfer. Called by the
// transactions_queue_push trigger (pg_net) with { transaction_id } only.
// It looks the transaction up itself and sends once per transaction, so it needs
// no secret: a direct call can only repeat a real, recent, not-yet-sent alert.
// Deployed with verify_jwt = false.
import { createClient } from 'npm:@supabase/supabase-js@2';

import { moneyReceivedMessage } from '../_shared/push.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 });
  const body = await req.json().catch(() => null);
  const txId = body?.transaction_id;
  if (typeof txId !== 'string' || !UUID.test(txId)) return new Response('bad request', { status: 400 });

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  );

  const { data: tx } = await admin
    .from('transactions')
    .select('id, user_id, type, direction, amount_cents, currency, counterparty_name, created_at')
    .eq('id', txId)
    .maybeSingle();
  const fresh = tx && Date.now() - new Date(tx.created_at).getTime() < 5 * 60 * 1000;
  if (!tx || tx.type !== 'transfer' || tx.direction !== 'in' || !fresh) {
    return new Response('ignored', { status: 200 });
  }

  // Claim it first, so a retry or a second call never sends twice.
  const { error: claimError } = await admin.from('push_sent').insert({ transaction_id: tx.id });
  if (claimError) return new Response('already sent', { status: 200 });

  const { data: tokens } = await admin
    .from('push_tokens')
    .select('token, lang')
    .eq('user_id', tx.user_id);
  if (!tokens?.length) return new Response('no devices', { status: 200 });

  const messages = tokens.map((d) => ({
    to: d.token,
    sound: 'default',
    channelId: 'money',
    data: { transactionId: tx.id },
    ...moneyReceivedMessage({
      lang: d.lang,
      amountCents: Number(tx.amount_cents),
      currency: tx.currency,
      from: tx.counterparty_name,
    }),
  }));

  const res = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(messages),
  });
  const result = await res.json().catch(() => null);
  if (!res.ok) {
    console.error('expo push failed', res.status, result);
    return new Response('push failed', { status: 502 });
  }

  // Tickets come back in message order; drop tokens for apps that were uninstalled.
  const gone = (result?.data ?? [])
    .map((ticket: { details?: { error?: string } }, i: number) =>
      ticket?.details?.error === 'DeviceNotRegistered' ? messages[i].to : null
    )
    .filter(Boolean);
  if (gone.length) await admin.from('push_tokens').delete().in('token', gone);

  return new Response(`sent ${messages.length}`, { status: 200 });
});
