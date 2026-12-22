-- =============================================================================
-- Add money with Paymob
-- =============================================================================
-- Flow:
--   1. App calls the create-topup edge function with an amount.
--   2. It calls start_topup() as the user (limits checked here), creates a Paymob
--      intention, saves Paymob's order id on the row and returns the checkout URL.
--   3. Paymob POSTs the result to the paymob-webhook edge function, which checks
--      the HMAC and calls complete_topup() with the service role.
-- Only complete_topup() credits the wallet, once per top-up, and only for the
-- amount the user started with. The app can't credit anything itself.
-- =============================================================================

create table public.topups (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null references public.profiles (id) on delete cascade,
  amount_cents          bigint not null check (amount_cents > 0),
  currency              text not null default 'EGP',
  status                text not null default 'pending' check (status in ('pending', 'paid', 'failed')),
  paymob_order_id       bigint unique,
  paymob_transaction_id bigint unique,
  transaction_id        uuid references public.transactions (id) on delete set null,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create index topups_user_created_idx on public.topups (user_id, created_at desc);

create trigger topups_set_updated_at
  before update on public.topups
  for each row execute function public.set_updated_at();

-- Users can see their own top-ups; only the functions below write them.
alter table public.topups enable row level security;
revoke all on public.topups from anon, authenticated;
grant select on public.topups to authenticated;
create policy "Users read own top-ups" on public.topups
  for select to authenticated using (user_id = auth.uid());

create or replace function public.topup_limits(
  out min_cents bigint,
  out max_cents bigint
)
language sql
immutable
set search_path = ''
as $$
  select 1000::bigint,      -- EGP 10.00
         2000000::bigint;   -- EGP 20,000.00 per top-up
$$;

-- Called as the user by create-topup. Returns the new top-up id.
create or replace function public.start_topup(p_amount_cents bigint)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    uuid := auth.uid();
  v_limits record;
  v_wallet public.wallets%rowtype;
  v_id     uuid;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;

  select * into v_limits from public.topup_limits();
  if p_amount_cents is null or p_amount_cents < v_limits.min_cents then
    raise exception 'topup_too_small';
  end if;
  if p_amount_cents > v_limits.max_cents then raise exception 'topup_too_large'; end if;

  select * into v_wallet from public.wallets where user_id = v_uid;
  if not found then raise exception 'wallet_not_found'; end if;

  insert into public.topups (user_id, amount_cents, currency)
  values (v_uid, p_amount_cents, v_wallet.currency)
  returning id into v_id;

  return v_id;
end;
$$;

-- Called by paymob-webhook (service role) after the HMAC is checked.
-- Safe to call twice for the same payment: a top-up is only settled once.
create or replace function public.complete_topup(
  p_paymob_order_id       bigint,
  p_paymob_transaction_id bigint,
  p_amount_cents          bigint,
  p_currency              text,
  p_success               boolean
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_topup public.topups%rowtype;
  v_bal   bigint;
  v_tx_id uuid;
begin
  select * into v_topup from public.topups where paymob_order_id = p_paymob_order_id for update;
  if not found then return 'unknown_order'; end if;
  if v_topup.status <> 'pending' then return 'already_' || v_topup.status; end if;

  -- A paid amount that doesn't match what the user started is never credited.
  if not coalesce(p_success, false)
     or p_amount_cents is distinct from v_topup.amount_cents
     or p_currency is distinct from v_topup.currency then
    update public.topups
       set status = 'failed', paymob_transaction_id = p_paymob_transaction_id
     where id = v_topup.id;
    return 'failed';
  end if;

  update public.wallets set balance_cents = balance_cents + v_topup.amount_cents
   where user_id = v_topup.user_id
  returning balance_cents into v_bal;

  insert into public.transactions (
    user_id, wallet_id, type, direction, amount_cents, currency,
    counterparty_name, note, balance_after_cents
  )
  select v_topup.user_id, w.id, 'income', 'in', v_topup.amount_cents, v_topup.currency,
         'Paymob', 'Wallet top-up', v_bal
    from public.wallets w where w.user_id = v_topup.user_id
  returning id into v_tx_id;

  update public.topups
     set status = 'paid', paymob_transaction_id = p_paymob_transaction_id, transaction_id = v_tx_id
   where id = v_topup.id;

  return 'paid';
end;
$$;

revoke execute on function
  public.topup_limits(),
  public.start_topup(bigint),
  public.complete_topup(bigint, bigint, bigint, text, boolean)
from public, anon, authenticated;

grant execute on function public.topup_limits(), public.start_topup(bigint) to authenticated;
grant execute on function public.complete_topup(bigint, bigint, bigint, text, boolean) to service_role;
