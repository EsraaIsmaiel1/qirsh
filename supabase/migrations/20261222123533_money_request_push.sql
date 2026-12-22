-- =============================================================================
-- Push notification when someone asks you for money
-- =============================================================================
-- Same path as money received: a trigger calls send-push with only the request id,
-- and send-push reads the request itself. Deploy that function first; the old
-- version just refuses the call.
-- =============================================================================

-- Set by send-push before sending, so a request alerts once.
alter table public.money_requests add column notified_at timestamptz;

create or replace function public.queue_money_request_push()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
begin
  if not exists (select 1 from public.push_tokens where user_id = new.payer_id) then return new; end if;

  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'project_url';
  if v_url is null then return new; end if;

  perform net.http_post(
    url := v_url || '/functions/v1/send-push',
    body := jsonb_build_object('request_id', new.id),
    headers := '{"Content-Type": "application/json"}'::jsonb
  );
  return new;
end;
$$;

create trigger money_requests_queue_push
  after insert on public.money_requests
  for each row execute function public.queue_money_request_push();

revoke execute on function public.queue_money_request_push() from public, anon, authenticated;
