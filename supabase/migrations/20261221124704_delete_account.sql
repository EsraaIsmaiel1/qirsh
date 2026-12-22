-- =============================================================================
-- Account deletion (required by the App Store and Google Play).
--
-- Deleting the auth user cascades through profiles to the wallet, own
-- transactions, categories, budgets, contacts and PIN data. Other people keep
-- their own ledger rows: counterparty_user_id becomes null and
-- counterparty_name stays, so their history still reads correctly.
--
-- Guarded by a one-time PIN token (same as payments) and refused while the
-- wallet still holds money, so a balance can never be destroyed by accident.
-- =============================================================================
create or replace function public.delete_my_account(p_auth_token text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_bal bigint;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;

  perform public._consume_auth_token(v_uid, p_auth_token);

  select balance_cents into v_bal from public.wallets where user_id = v_uid for update;
  if coalesce(v_bal, 0) <> 0 then raise exception 'wallet_not_empty'; end if;

  delete from auth.users where id = v_uid;
end;
$$;

revoke execute on function public.delete_my_account(text) from public, anon;
grant execute on function public.delete_my_account(text) to authenticated;
