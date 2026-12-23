-- =============================================================================
-- Block someone from asking you for money
-- =============================================================================
-- Blocking stops money requests only: transfers between the two still work.
-- =============================================================================

create table public.blocked_users (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index blocked_users_blocked_idx on public.blocked_users (blocked_id);

-- Server-only; the app goes through the functions below.
alter table public.blocked_users enable row level security;
revoke all on public.blocked_users from anon, authenticated;

-- Also declines a request from them that is still waiting.
create or replace function public.block_user(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if p_user_id = auth.uid() or not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'recipient_not_found';
  end if;

  insert into public.blocked_users (blocker_id, blocked_id)
  values (auth.uid(), p_user_id)
  on conflict do nothing;

  update public.money_requests set status = 'declined'
  where requester_id = p_user_id and payer_id = auth.uid() and status = 'pending';
end;
$$;

create or replace function public.unblock_user(p_user_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.blocked_users where blocker_id = auth.uid() and blocked_id = p_user_id;
$$;

create or replace function public.list_blocked_users()
returns table (id uuid, full_name text, wallet_tag text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.full_name, p.wallet_tag
  from public.blocked_users b
  join public.profiles p on p.id = b.blocked_id
  where b.blocker_id = (select auth.uid())
  order by b.created_at desc;
$$;

revoke execute on function
  public.block_user(uuid),
  public.unblock_user(uuid),
  public.list_blocked_users()
from public, anon;
grant execute on function
  public.block_user(uuid),
  public.unblock_user(uuid),
  public.list_blocked_users()
to authenticated;

-- Same as in ..._money_requests.sql, plus the block check.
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
    select 1 from public.blocked_users where blocker_id = p_payer_id and blocked_id = v_uid
  ) then
    raise exception 'request_not_allowed';
  end if;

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
