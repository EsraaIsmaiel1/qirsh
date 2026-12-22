-- =============================================================================
-- Take back refunded or voided top-ups
-- =============================================================================
-- A Paymob refund or void is its own transaction (is_refund / is_void) on the
-- same order. paymob-webhook sends each one to reverse_topup(), which takes
-- that amount back from the wallet once per Paymob transaction id, never more
-- than was topped up in total.
-- The wallet can't go below zero: if the money was already spent, it takes
-- what is left and records the rest in shortfall_cents for follow-up.
-- =============================================================================

alter table public.topups
  add column reversed_cents  bigint not null default 0 check (reversed_cents >= 0),
  add column shortfall_cents bigint not null default 0 check (shortfall_cents >= 0),
  drop constraint topups_status_check,
  add constraint topups_status_check check (status in ('pending', 'paid', 'failed', 'refunded'));

create table public.topup_reversals (
  paymob_transaction_id bigint primary key,
  topup_id              uuid not null references public.topups (id) on delete cascade,
  amount_cents          bigint not null check (amount_cents >= 0),
  taken_cents           bigint not null check (taken_cents >= 0),
  transaction_id        uuid references public.transactions (id) on delete set null,
  created_at            timestamptz not null default now()
);

create index topup_reversals_topup_idx on public.topup_reversals (topup_id);
create index topups_transaction_idx on public.topups (transaction_id);

-- Server-only, like user_security.
alter table public.topup_reversals enable row level security;
revoke all on public.topup_reversals from anon, authenticated;

-- (select auth.uid()) runs once per query instead of once per row.
drop policy "Users read own top-ups" on public.topups;
create policy "Users read own top-ups" on public.topups
  for select to authenticated using (user_id = (select auth.uid()));

create or replace function public.reverse_topup(
  p_paymob_order_id       bigint,
  p_paymob_transaction_id bigint,
  p_amount_cents          bigint,
  p_currency              text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_topup  public.topups%rowtype;
  v_wallet public.wallets%rowtype;
  v_amount bigint;
  v_take   bigint;
  v_bal    bigint;
  v_tx_id  uuid;
begin
  select * into v_topup from public.topups where paymob_order_id = p_paymob_order_id for update;
  if not found then return 'unknown_order'; end if;
  if v_topup.status not in ('paid', 'refunded') then return 'not_paid'; end if;
  if exists (select 1 from public.topup_reversals where paymob_transaction_id = p_paymob_transaction_id) then
    return 'already_reversed';
  end if;
  if p_currency is distinct from v_topup.currency then return 'currency_mismatch'; end if;

  v_amount := greatest(least(coalesce(p_amount_cents, 0), v_topup.amount_cents - v_topup.reversed_cents), 0);

  select * into v_wallet from public.wallets where user_id = v_topup.user_id for update;
  v_take := least(v_amount, v_wallet.balance_cents);

  if v_take > 0 then
    update public.wallets set balance_cents = balance_cents - v_take
     where id = v_wallet.id
    returning balance_cents into v_bal;

    insert into public.transactions (
      user_id, wallet_id, type, direction, amount_cents, currency,
      counterparty_name, note, balance_after_cents
    ) values (
      v_topup.user_id, v_wallet.id, 'transfer', 'out', v_take, v_topup.currency,
      'Paymob', 'Top-up refunded', v_bal
    ) returning id into v_tx_id;
  end if;

  insert into public.topup_reversals (paymob_transaction_id, topup_id, amount_cents, taken_cents, transaction_id)
  values (p_paymob_transaction_id, v_topup.id, v_amount, v_take, v_tx_id);

  update public.topups
     set reversed_cents  = reversed_cents + v_amount,
         shortfall_cents = shortfall_cents + (v_amount - v_take),
         status = case when reversed_cents + v_amount >= amount_cents then 'refunded' else status end
   where id = v_topup.id;

  return case
    when v_amount = 0 then 'nothing_left'
    when v_take < v_amount then 'reversed_with_shortfall'
    else 'reversed'
  end;
end;
$$;

revoke execute on function public.reverse_topup(bigint, bigint, bigint, text) from public, anon, authenticated;
grant execute on function public.reverse_topup(bigint, bigint, bigint, text) to service_role;
