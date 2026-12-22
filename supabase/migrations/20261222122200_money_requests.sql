-- =============================================================================
-- Ask another person for money
-- =============================================================================
-- Asking moves nothing. Paying goes through send_money(), so the PIN token, balance
-- and limits apply as usual, and the request is marked paid in the same transaction.
-- =============================================================================

create table public.money_requests (
  id             uuid primary key default gen_random_uuid(),
  requester_id   uuid not null references public.profiles (id) on delete cascade,
  payer_id       uuid not null references public.profiles (id) on delete cascade,
  amount_cents   bigint not null check (amount_cents > 0),
  currency       text not null,
  note           text check (char_length(note) <= 280),
  status         text not null default 'pending'
                 check (status in ('pending', 'paid', 'declined', 'cancelled')),
  -- The payer's side of the transfer.
  transaction_id uuid references public.transactions (id) on delete set null,
  created_at     timestamptz not null default now(),
  check (requester_id <> payer_id)
);

-- One open request per pair, so nobody can pile them up on someone.
create unique index money_requests_one_pending_idx
  on public.money_requests (requester_id, payer_id) where status = 'pending';
create index money_requests_requester_idx on public.money_requests (requester_id, created_at desc);
create index money_requests_payer_idx on public.money_requests (payer_id, created_at desc);
create index money_requests_transaction_idx on public.money_requests (transaction_id);

-- Read-only for the two people in it (Realtime needs this); changes go through the functions.
alter table public.money_requests enable row level security;
revoke all on public.money_requests from anon, authenticated;
grant select on public.money_requests to authenticated;
create policy "money_requests: read own" on public.money_requests
  for select to authenticated
  using ((select auth.uid()) in (requester_id, payer_id));

create or replace function public.request_money(
  p_payer_id     uuid,
  p_amount_cents bigint,
  p_note         text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid       uuid := auth.uid();
  v_note      text := nullif(trim(coalesce(p_note, '')), '');
  v_currency  text;
  v_payer_cur text;
  v_today     int;
  v_to_payer  int;
  v_id        uuid;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  if p_amount_cents is null or p_amount_cents <= 0 then raise exception 'invalid_amount'; end if;
  if p_amount_cents > (select max_per_transfer_cents from public.wallet_limits()) then
    raise exception 'amount_exceeds_limit';
  end if;
  if char_length(v_note) > 280 then raise exception 'note_too_long'; end if;
  if p_payer_id = v_uid then raise exception 'cannot_request_from_self'; end if;

  -- The lock makes requests by one person wait for each other, so the counts below hold.
  select currency into v_currency from public.wallets where user_id = v_uid for update;
  if not found then raise exception 'wallet_not_found'; end if;
  select currency into v_payer_cur from public.wallets where user_id = p_payer_id;
  if not found then raise exception 'recipient_not_found'; end if;
  if v_currency <> v_payer_cur then raise exception 'currency_mismatch'; end if;

  if exists (
    select 1 from public.money_requests
    where requester_id = v_uid and payer_id = p_payer_id and status = 'pending'
  ) then
    raise exception 'request_already_pending';
  end if;

  select count(*), count(*) filter (where payer_id = p_payer_id) into v_today, v_to_payer
  from public.money_requests
  where requester_id = v_uid and created_at > now() - interval '24 hours';
  if v_today >= 20 or v_to_payer >= 3 then raise exception 'too_many_requests'; end if;

  insert into public.money_requests (requester_id, payer_id, amount_cents, currency, note)
  values (v_uid, p_payer_id, p_amount_cents, v_currency, v_note)
  returning id into v_id;
  return v_id;
end;
$$;

-- Both directions, open ones first. Emails are left out, like list_contacts().
create or replace function public.list_money_requests()
returns table (
  id uuid, incoming boolean, other_id uuid, full_name text, wallet_tag text,
  amount_cents bigint, currency text, note text, status text, created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select r.id, r.payer_id = (select auth.uid()), p.id, p.full_name, p.wallet_tag,
         r.amount_cents, r.currency, r.note, r.status, r.created_at
  from public.money_requests r
  join public.profiles p
    on p.id = case when r.payer_id = (select auth.uid()) then r.requester_id else r.payer_id end
  where (select auth.uid()) in (r.requester_id, r.payer_id)
  order by (r.status = 'pending') desc, r.created_at desc
  limit 100;
$$;

create or replace function public.pay_money_request(p_request_id uuid, p_auth_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.money_requests%rowtype;
  v_tx  uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;

  -- The lock makes a double tap wait, then find the request already paid.
  select * into v_req from public.money_requests
  where id = p_request_id and payer_id = auth.uid()
  for update;
  if not found then raise exception 'request_closed'; end if;
  if v_req.status = 'paid' then return v_req.transaction_id; end if;
  if v_req.status <> 'pending' then raise exception 'request_closed'; end if;

  -- No idempotency key on purpose: with one, send_money() could return an older, smaller
  -- transfer and this request would be marked paid without the money moving.
  v_tx := public.send_money(v_req.requester_id, v_req.amount_cents, p_auth_token, v_req.note);

  update public.money_requests set status = 'paid', transaction_id = v_tx where id = v_req.id;
  return v_tx;
end;
$$;

-- The payer declines, the requester cancels.
create or replace function public.close_money_request(p_request_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;

  update public.money_requests
  set status = case when payer_id = auth.uid() then 'declined' else 'cancelled' end
  where id = p_request_id
    and status = 'pending'
    and auth.uid() in (requester_id, payer_id);
  if not found then raise exception 'request_closed'; end if;
end;
$$;

revoke execute on function
  public.request_money(uuid, bigint, text),
  public.list_money_requests(),
  public.pay_money_request(uuid, text),
  public.close_money_request(uuid)
from public, anon;
grant execute on function
  public.request_money(uuid, bigint, text),
  public.list_money_requests(),
  public.pay_money_request(uuid, text),
  public.close_money_request(uuid)
to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.money_requests;
  end if;
end;
$$;
