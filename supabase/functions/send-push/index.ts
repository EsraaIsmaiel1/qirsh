// Sends the push for one incoming transfer or one money request. Called by the
// transactions_queue_push and money_requests_queue_push triggers (pg_net) with
// { transaction_id } or { request_id } only. It looks the row up itself and sends once
// per row, so it needs no secret: a direct call can only repeat a real, recent,
// not-yet-sent alert.
// Deployed with verify_jwt = false.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

import { moneyReceivedMessage, moneyRequestedMessage } from '../_shared/push.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isId = (value: unknown): value is string => typeof value === 'string' && UUID.test(value);
const FRESH_MS = 5 * 60 * 1000;

type Alert = {
  userId: string;
  data: Record<string, string>;
  message: (lang: string) => { title: string; body: string };
};

/** Null if there is nothing to send, or it was already sent. */
async function claimTransfer(admin: SupabaseClient, txId: string): Promise<Alert | null> {
  const { data: tx } = await admin
    .from('transactions')
    .select('id, user_id, type, direction, amount_cents, currency, counterparty_name, created_at')
    .eq('id', txId)
    .maybeSingle();
  const fresh = tx && Date.now() - new Date(tx.created_at).getTime() < FRESH_MS;
  if (!tx || tx.type !== 'transfer' || tx.direction !== 'in' || !fresh) return null;

  // Claim it first, so a retry or a second call never sends twice.
  const { error } = await admin.from('push_sent').insert({ transaction_id: tx.id });
  if (error) return null;
  return {
    userId: tx.user_id,
    data: { transactionId: tx.id },
    message: (lang) =>
      moneyReceivedMessage({
        lang,
        amountCents: Number(tx.amount_cents),
        currency: tx.currency,
        from: tx.counterparty_name,
      }),
  };
}

/** Same, for a request that is still waiting. The update is the claim. */
async function claimRequest(admin: SupabaseClient, requestId: string): Promise<Alert | null> {
  const { data: request } = await admin
    .from('money_requests')
    .update({ notified_at: new Date().toISOString() })
    .eq('id', requestId)
    .eq('status', 'pending')
    .is('notified_at', null)
    .gt('created_at', new Date(Date.now() - FRESH_MS).toISOString())
    .select('id, requester_id, payer_id, amount_cents, currency')
    .maybeSingle();
  if (!request) return null;

  const { data: requester } = await admin
    .from('profiles')
    .select('full_name, wallet_tag')
    .eq('id', request.requester_id)
    .maybeSingle();
  if (!requester) return null;
  return {
    userId: request.payer_id,
    data: { requestId: request.id },
    message: (lang) =>
      moneyRequestedMessage({
        lang,
        amountCents: Number(request.amount_cents),
        currency: request.currency,
        from: requester.full_name?.trim() || `@${requester.wallet_tag}`,
      }),
  };
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 });
  const body = await req.json().catch(() => null);
  const txId = body?.transaction_id;
  const requestId = body?.request_id;
  if (!isId(txId) && !isId(requestId)) return new Response('bad request', { status: 400 });

  const admin = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  );

  const alert = isId(txId)
    ? await claimTransfer(admin, txId)
    : await claimRequest(admin, requestId);
  if (!alert) return new Response('ignored', { status: 200 });

  const { data: tokens } = await admin
    .from('push_tokens')
    .select('token, lang')
    .eq('user_id', alert.userId);
  if (!tokens?.length) return new Response('no devices', { status: 200 });

  const messages = tokens.map((d) => ({
    to: d.token,
    sound: 'default',
    channelId: 'money',
    data: alert.data,
    ...alert.message(d.lang),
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
