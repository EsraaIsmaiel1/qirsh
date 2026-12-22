-- =============================================================================
-- Push notifications for money received, even when the app is closed
-- =============================================================================
-- 1. The app registers its Expo push token with register_push_token().
-- 2. When an incoming transfer is written, a trigger calls the send-push Edge
--    Function through pg_net with only the transaction id.
-- 3. send-push reads that transaction itself and notifies once per transaction
--    (push_sent), so calling it directly can't send anything made up.
-- The trigger needs the project URL in Vault, once per project:
--   select vault.create_secret('https://<project-ref>.supabase.co', 'project_url');
-- Without it, nothing is sent.
-- =============================================================================

create extension if not exists pg_net with schema extensions;

create table public.push_tokens (
  token      text primary key,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  platform   text not null check (platform in ('ios', 'android')),
  lang       text not null default 'en' check (lang in ('en', 'ar')),
  updated_at timestamptz not null default now()
);

create index push_tokens_user_idx on public.push_tokens (user_id);

create table public.push_sent (
  transaction_id uuid primary key references public.transactions (id) on delete cascade,
  sent_at        timestamptz not null default now()
);

-- Server-only; the app goes through the functions below.
alter table public.push_tokens enable row level security;
alter table public.push_sent   enable row level security;
revoke all on public.push_tokens, public.push_sent from anon, authenticated;

-- A phone's token moves to whoever signed in on it last.
create or replace function public.register_push_token(p_token text, p_platform text, p_lang text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  if p_token is null or p_token !~ '^ExponentPushToken\[[A-Za-z0-9_-]+\]$' then
    raise exception 'invalid_push_token';
  end if;

  insert into public.push_tokens (token, user_id, platform, lang, updated_at)
  values (p_token, v_uid, p_platform, coalesce(nullif(p_lang, ''), 'en'), now())
  on conflict (token) do update
    set user_id = excluded.user_id,
        platform = excluded.platform,
        lang = excluded.lang,
        updated_at = now();
end;
$$;

create or replace function public.unregister_push_token(p_token text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.push_tokens where token = p_token and user_id = auth.uid();
$$;

create or replace function public.queue_money_received_push()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
begin
  if new.type <> 'transfer' or new.direction <> 'in' then return new; end if;
  if not exists (select 1 from public.push_tokens where user_id = new.user_id) then return new; end if;

  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'project_url';
  if v_url is null then return new; end if;

  perform net.http_post(
    url := v_url || '/functions/v1/send-push',
    body := jsonb_build_object('transaction_id', new.id),
    headers := '{"Content-Type": "application/json"}'::jsonb
  );
  return new;
end;
$$;

create trigger transactions_queue_push
  after insert on public.transactions
  for each row execute function public.queue_money_received_push();

revoke execute on function
  public.register_push_token(text, text, text),
  public.unregister_push_token(text),
  public.queue_money_received_push()
from public, anon, authenticated;

grant execute on function
  public.register_push_token(text, text, text),
  public.unregister_push_token(text)
to authenticated;
