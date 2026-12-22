-- =============================================================================
-- A refunded top-up is not money the user sent
-- =============================================================================
-- reverse_topup() writes an outgoing 'transfer' with no transfer_group; every
-- transfer between people has one. Those rows no longer use up the daily sending
-- limit, and Analytics takes them off "money in" for the month of the top-up
-- instead of adding them to "money out".
-- =============================================================================

create or replace function public.send_money(
  p_recipient_id    uuid,
  p_amount_cents    bigint,
  p_auth_token      text,
  p_note            text default null,
  p_idempotency_key uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid        uuid := auth.uid();
  v_limits     record;
  v_existing   uuid;
  v_from       public.wallets%rowtype;
  v_to         public.wallets%rowtype;
  v_sent_24h   bigint;
  v_from_bal   bigint;
  v_to_bal     bigint;
  v_group      uuid := gen_random_uuid();
  v_from_name  text;
  v_to_name    text;
  v_note       text := nullif(trim(coalesce(p_note, '')), '');
  v_tx_id      uuid;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  if p_amount_cents is null or p_amount_cents <= 0 then raise exception 'invalid_amount'; end if;
  if char_length(v_note) > 280 then raise exception 'note_too_long'; end if;
  if p_recipient_id is null or p_recipient_id = v_uid then raise exception 'cannot_send_to_self'; end if;

  select * into v_limits from public.wallet_limits();
  if p_amount_cents > v_limits.max_per_transfer_cents then
    raise exception 'amount_exceeds_limit';
  end if;

  -- Retry of a request that already succeeded: return the original result.
  if p_idempotency_key is not null then
    select t.id into v_existing
    from public.transactions t
    where t.user_id = v_uid and t.idempotency_key = p_idempotency_key;
    if found then return v_existing; end if;
  end if;

  perform public._consume_auth_token(v_uid, p_auth_token);

  -- Lock both wallets in a fixed order (by id) to avoid deadlocks.
  perform 1 from public.wallets w
  where w.user_id in (v_uid, p_recipient_id)
  order by w.id
  for update;

  select * into v_from from public.wallets where user_id = v_uid;
  if not found then raise exception 'wallet_not_found'; end if;

  select * into v_to from public.wallets where user_id = p_recipient_id;
  if not found then raise exception 'recipient_not_found'; end if;

  if v_from.currency <> v_to.currency then raise exception 'currency_mismatch'; end if;

  select coalesce(sum(t.amount_cents), 0) into v_sent_24h
  from public.transactions t
  where t.wallet_id = v_from.id
    and t.direction = 'out'
    and t.affects_balance
    and t.status <> 'failed'
    and not (t.type = 'transfer' and t.transfer_group is null) -- refunded top-up
    and t.created_at > now() - interval '24 hours';
  if v_sent_24h + p_amount_cents > v_limits.max_daily_out_cents then
    raise exception 'daily_limit_exceeded';
  end if;

  if v_from.balance_cents < p_amount_cents then raise exception 'insufficient_funds'; end if;

  update public.wallets set balance_cents = balance_cents - p_amount_cents
  where id = v_from.id returning balance_cents into v_from_bal;

  update public.wallets set balance_cents = balance_cents + p_amount_cents
  where id = v_to.id returning balance_cents into v_to_bal;

  select full_name into v_from_name from public.profiles where id = v_uid;
  select full_name into v_to_name   from public.profiles where id = p_recipient_id;

  insert into public.transactions (
    user_id, wallet_id, type, direction, amount_cents, currency,
    counterparty_user_id, counterparty_name, note, balance_after_cents,
    transfer_group, idempotency_key
  ) values (
    v_uid, v_from.id, 'transfer', 'out', p_amount_cents, v_from.currency,
    p_recipient_id, v_to_name, v_note, v_from_bal,
    v_group, p_idempotency_key
  ) returning id into v_tx_id;

  insert into public.transactions (
    user_id, wallet_id, type, direction, amount_cents, currency,
    counterparty_user_id, counterparty_name, note, balance_after_cents, transfer_group
  ) values (
    p_recipient_id, v_to.id, 'transfer', 'in', p_amount_cents, v_to.currency,
    v_uid, v_from_name, v_note, v_to_bal, v_group
  );

  insert into public.contacts (owner_id, contact_id)
  values (v_uid, p_recipient_id)
  on conflict do nothing;

  return v_tx_id;
end;
$$;

create or replace function public.monthly_totals(p_months int default 6)
returns table (month date, in_cents bigint, out_cents bigint, expense_cents bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  with months as (
    select generate_series(
      date_trunc('month', now()) - make_interval(months => greatest(least(p_months, 24), 1) - 1),
      date_trunc('month', now()),
      interval '1 month'
    )::date as month
  )
  select m.month,
         -- reversed_cents - shortfall_cents is what was really taken back from the wallet.
         coalesce(sum(t.amount_cents - coalesce(p.reversed_cents - p.shortfall_cents, 0))
           filter (where t.direction = 'in'), 0)::bigint,
         coalesce(sum(t.amount_cents) filter (
           where t.direction = 'out' and not (t.type = 'transfer' and t.transfer_group is null)
         ), 0)::bigint,
         coalesce(sum(t.amount_cents) filter (where t.type = 'expense'),  0)::bigint
  from months m
  left join public.transactions t
         on date_trunc('month', t.created_at)::date = m.month
        and t.user_id = (select auth.uid())
        and t.status = 'completed'
  left join public.topups p on p.transaction_id = t.id
  group by m.month
  order by m.month;
$$;
