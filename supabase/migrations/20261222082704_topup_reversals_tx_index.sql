-- Covering index for the topup_reversals -> transactions foreign key.
create index topup_reversals_transaction_idx on public.topup_reversals (transaction_id);
