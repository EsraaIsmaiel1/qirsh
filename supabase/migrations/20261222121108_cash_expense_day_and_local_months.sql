-- =============================================================================
-- 1. Log a cash expense for an earlier day.
-- 2. Cut the months of monthly_totals() in the caller's time zone, not UTC, so an
--    expense just after midnight on the 1st counts toward the right month.
-- =============================================================================

-- add_expense() does all the checks and writes the row; this only moves its date.
-- Wallet payments keep the time they really happened.
create or replace function public.add_cash_expense(
  p_amount_cents    bigint,
  p_category_id     uuid,
  p_spent_at        timestamptz,
  p_note            text default null,
  p_idempotency_key uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tx_id uuid;
begin
  if p_spent_at is null or p_spent_at > now() or p_spent_at < now() - interval '1 year' then
    raise exception 'invalid_date';
  end if;

  v_tx_id := public.add_expense(p_amount_cents, p_category_id, p_note, false, p_idempotency_key);

  update public.transactions
  set created_at = p_spent_at
  where id = v_tx_id
    and user_id = auth.uid()
    and type = 'expense'
    and not affects_balance;

  return v_tx_id;
end;
$$;

revoke execute on function public.add_cash_expense(bigint, uuid, timestamptz, text, uuid)
  from public, anon;
grant execute on function public.add_cash_expense(bigint, uuid, timestamptz, text, uuid)
  to authenticated;

-- Dropped first: a second version next to it would make monthly_totals(p_months) ambiguous.
drop function public.monthly_totals(int);

create function public.monthly_totals(p_months int default 6, p_tz text default 'UTC')
returns table (month date, in_cents bigint, out_cents bigint, expense_cents bigint)
language sql
stable
security invoker
set search_path = ''
as $$
  with months as (
    select generate_series(
      date_trunc('month', now() at time zone p_tz)
        - make_interval(months => greatest(least(p_months, 24), 1) - 1),
      date_trunc('month', now() at time zone p_tz),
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
         on date_trunc('month', t.created_at at time zone p_tz)::date = m.month
        and t.user_id = (select auth.uid())
        and t.status = 'completed'
  left join public.topups p on p.transaction_id = t.id
  group by m.month
  order by m.month;
$$;

revoke execute on function public.monthly_totals(int, text) from public, anon;
grant execute on function public.monthly_totals(int, text) to authenticated;
