-- A request being created while the block is saved could slip through, so block_user now takes
-- the same wallet lock as request_money and waits for it.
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

  perform 1 from public.wallets where user_id = p_user_id for update;

  insert into public.blocked_users (blocker_id, blocked_id)
  values (auth.uid(), p_user_id)
  on conflict do nothing;

  update public.money_requests set status = 'declined'
  where requester_id = p_user_id and payer_id = auth.uid() and status = 'pending';
end;
$$;
