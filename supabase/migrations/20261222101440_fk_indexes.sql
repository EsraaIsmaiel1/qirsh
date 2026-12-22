-- Covering indexes for foreign keys the Supabase advisor flagged. Without them, deleting a
-- category, wallet or profile scans these tables, and joins on them get slower as data grows.
create index if not exists budgets_category_idx on public.budgets (category_id);
create index if not exists categories_user_idx on public.categories (user_id);
create index if not exists contacts_contact_idx on public.contacts (contact_id);
create index if not exists transactions_category_idx on public.transactions (category_id);
create index if not exists transactions_counterparty_idx on public.transactions (counterparty_user_id);
create index if not exists transactions_wallet_idx on public.transactions (wallet_id);
