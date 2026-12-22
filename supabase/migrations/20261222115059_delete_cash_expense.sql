-- =============================================================================
-- Let people remove a cash expense they logged by mistake.
--
-- Cash expenses (affects_balance = false) are only notes for budgets: no money
-- moved. Everything that did move money stays in the append-only ledger, so the
-- table itself still allows no deletes and this function refuses those rows.
-- =============================================================================
create or replace function public.delete_cash_expense(p_transaction_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;

  delete from public.transactions
  where id = p_transaction_id
    and user_id = auth.uid()
    and type = 'expense'
    and not affects_balance;

  if not found then raise exception 'transaction_not_found'; end if;
end;
$$;

revoke execute on function public.delete_cash_expense(uuid) from public, anon;
grant execute on function public.delete_cash_expense(uuid) to authenticated;
