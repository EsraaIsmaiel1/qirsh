/**
 * All reads/writes to Supabase for wallet data live here.
 * Screens never call supabase directly; they use the hooks in
 * src/hooks/use-wallet-data.ts, which wrap these functions in React Query.
 */
import type { PostgrestError } from '@supabase/supabase-js';
import { addMonths, format, parseISO } from 'date-fns';

import type {
  Contact,
  ExpenseCategory,
  MoneyRequest,
  MonthlyTotal,
  Profile,
  Transaction,
  TransactionDirection,
  TransactionStatus,
  TransactionType,
  Wallet,
} from '@/src/types/wallet';
import { initials } from '@/src/utils/money';

import { supabase } from './supabase';
import { t } from '@/src/i18n';

// ---------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------

/** Error codes raised by the database functions (see supabase/migrations). */
// Functions, so each message is translated when the error happens.
const ERROR_MESSAGES: Record<string, () => string> = {
  not_authenticated: () => t('Your session has expired. Please sign in again.'),
  invalid_amount: () => t('Please enter a valid amount.'),
  amount_exceeds_limit: () => t('This amount is above the per-transfer limit.'),
  daily_limit_exceeded: () => t('You have reached your daily sending limit. Try again tomorrow.'),
  invalid_date: () => t('Choose a day in the past year.'),
  note_too_long: () => t('The note is too long (280 characters max).'),
  cannot_send_to_self: () => t("You can't send money to yourself."),
  cannot_request_from_self: () => t("You can't ask yourself for money."),
  request_already_pending: () => t('You already have a request waiting for this person.'),
  request_not_allowed: () => t("You can't ask this person for money."),
  request_closed: () => t('This request is no longer open.'),
  too_many_requests: () => t('You have sent too many requests today. Try again tomorrow.'),
  recipient_not_found: () => t("We couldn't find that recipient."),
  currency_mismatch: () => t("The recipient's wallet uses a different currency."),
  insufficient_funds: () => t("You don't have enough balance for this."),
  category_not_found: () => t('That category no longer exists.'),
  transaction_not_found: () => t('That expense no longer exists.'),
  wallet_not_found: () => t("We couldn't find your wallet. Please contact support."),
  authorization_required: () => t('Please confirm the payment with your PIN again.'),
  authorization_expired: () => t('Your PIN confirmation expired. Please try again.'),
  pin_too_weak: () => t('That PIN is too easy to guess. Choose another one.'),
  reauth_required: () => t('Please enter your password again to reset your PIN.'),
  mfa_required: () => t('Sign in again with your authenticator app code to continue.'),
  topup_too_small: () => t('The smallest top-up is EGP 10.00.'),
  topup_too_large: () => t('The largest top-up is EGP 20,000.00.'),
  topups_not_configured: () => t('Adding money is not available yet.'),
  payment_provider_error: () => t("We couldn't reach the payment provider. Please try again."),
  categories_unique_name_idx: () => t('You already have a category with that name.'),
  wallet_not_empty: () => t('Send or spend your remaining balance before deleting your account.'),
  'maximum allowed size': () => t('That photo is too large (2 MB max). Choose a smaller one.'),
};

export class WalletApiError extends Error {
  constructor(
    message: string,
    public readonly code?: string
  ) {
    super(message);
    this.name = 'WalletApiError';
  }
}

export function toWalletError(error: PostgrestError | Error): WalletApiError {
  const raw = error.message ?? '';
  const code = Object.keys(ERROR_MESSAGES).find((c) => raw === c || raw.includes(c));
  if (code) return new WalletApiError(ERROR_MESSAGES[code](), code);
  if (/network|fetch|timeout/i.test(raw)) {
    return new WalletApiError(t('Network error. Check your connection and try again.'), 'network');
  }
  if (__DEV__) console.warn('[wallet-api]', error);
  return new WalletApiError(t('Something went wrong. Please try again.'));
}

/** Message safe to show the user for any error thrown by this module. */
export function walletErrorMessage(error: unknown): string {
  if (error instanceof WalletApiError) return error.message;
  if (error instanceof Error) return toWalletError(error).message;
  return t('Something went wrong. Please try again.');
}

function check<T>(res: { data: T; error: PostgrestError | Error | null }): T {
  if (res.error) throw toWalletError(res.error);
  return res.data;
}

// ---------------------------------------------------------------------------
// Row mapping
// ---------------------------------------------------------------------------

type TransactionRow = {
  id: string;
  type: TransactionType;
  direction: TransactionDirection;
  amount_cents: number;
  currency: string;
  counterparty_user_id: string | null;
  counterparty_name: string | null;
  note: string | null;
  status: TransactionStatus;
  affects_balance: boolean;
  balance_after_cents: number | null;
  transfer_group: string | null;
  created_at: string;
  category: { name: string; icon: string } | null;
};

const TRANSACTION_COLUMNS =
  'id, type, direction, amount_cents, currency, counterparty_user_id, counterparty_name, ' +
  'note, status, ' +
  'affects_balance, balance_after_cents, transfer_group, created_at, category:categories(name, icon)';

/** The built-in categories are stored in English; users' own categories are shown as typed. */
export function categoryLabel(name: string): string {
  switch (name) {
    case 'Bills':
      return t('Bills');
    case 'Dining':
      return t('Dining');
    case 'Education':
      return t('Education');
    case 'Entertainment':
      return t('Entertainment');
    case 'Groceries':
      return t('Groceries');
    case 'Health':
      return t('Health');
    case 'Shopping':
      return t('Shopping');
    case 'Transportation':
      return t('Transportation');
    case 'Freelance':
      return t('Freelance');
    case 'Other':
      return t('Other');
    case 'Salary':
      return t('Salary');
    default:
      return name;
  }
}

function mapTransaction(r: TransactionRow): Transaction {
  // Every transfer between people has a transfer_group; reverse_topup() writes none.
  const topupRefund = r.type === 'transfer' && r.transfer_group == null;
  const fallbackName = topupRefund
    ? t('Top-up refunded')
    : r.type === 'transfer'
      ? t('Transfer')
      : r.type === 'income'
        ? t('Income')
        : t('Expense');
  const fallbackIcon =
    r.type === 'transfer' ? 'arrow-right-left' : r.type === 'income' ? 'plus' : 'tag';
  const counterparty = r.counterparty_name?.trim() || undefined;

  return {
    id: r.id,
    type: r.type,
    direction: r.direction,
    amountCents: Number(r.amount_cents),
    currency: r.currency,
    category: r.category ? categoryLabel(r.category.name) : fallbackName,
    icon: r.category?.icon ?? fallbackIcon,
    recipient: r.direction === 'out' ? counterparty : undefined,
    sender: r.direction === 'in' ? counterparty : undefined,
    counterpartyId: r.counterparty_user_id ?? undefined,
    date: r.created_at,
    status: r.status,
    note: r.note ?? undefined,
    affectsBalance: r.affects_balance,
    balanceAfterCents: r.balance_after_cents == null ? undefined : Number(r.balance_after_cents),
    topupRefund,
  };
}

function mapPerson(r: { id: string; full_name: string; wallet_tag: string }): Contact {
  return {
    id: r.id,
    name: r.full_name || `@${r.wallet_tag}`,
    walletTag: r.wallet_tag,
    avatar: initials(r.full_name || r.wallet_tag),
  };
}

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

export async function getProfile(userId: string): Promise<Profile> {
  const row = check(
    await supabase
      .from('profiles')
      .select('id, full_name, email, wallet_tag, preferred_currency, avatar_url')
      .eq('id', userId)
      .single()
  ) as {
    id: string;
    full_name: string;
    email: string;
    wallet_tag: string;
    preferred_currency: 'EGP' | 'USD';
    avatar_url: string | null;
  };
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    walletTag: row.wallet_tag,
    preferredCurrency: row.preferred_currency,
    avatarUrl: row.avatar_url ?? undefined,
  };
}

export async function getWallet(userId: string): Promise<Wallet> {
  const row = check(
    await supabase
      .from('wallets')
      .select('id, currency, balance_cents')
      .eq('user_id', userId)
      .single()
  ) as { id: string; currency: string; balance_cents: number };
  return { id: row.id, currency: row.currency, balanceCents: Number(row.balance_cents) };
}

export type TransactionFilter = 'all' | 'income' | 'expense' | 'transfer';

/** Supabase returns at most this many rows per request (max_rows in supabase/config.toml). */
const PAGE_SIZE = 1000;

/** Newest first, from `from` up to but not including `before` (ISO times). Limits above PAGE_SIZE are read in several requests. */
export async function listTransactions(
  userId: string,
  {
    filter = 'all',
    limit = 50,
    from,
    before,
    categoryId,
  }: {
    filter?: TransactionFilter;
    limit?: number;
    from?: string;
    before?: string;
    categoryId?: string;
  } = {}
): Promise<Transaction[]> {
  const all: TransactionRow[] = [];
  while (all.length < limit) {
    const size = Math.min(PAGE_SIZE, limit - all.length);
    let query = supabase
      .from('transactions')
      .select(TRANSACTION_COLUMNS)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .order('id') // keeps pages from overlapping when two rows share a time
      .range(all.length, all.length + size - 1);
    if (filter !== 'all') query = query.eq('type', filter);
    if (categoryId) query = query.eq('category_id', categoryId);
    if (from) query = query.gte('created_at', from);
    if (before) query = query.lt('created_at', before);

    const rows = check(await query) as unknown as TransactionRow[];
    all.push(...rows);
    if (rows.length < size) break;
  }
  return all.map(mapTransaction);
}

export async function getTransaction(id: string): Promise<Transaction | null> {
  const row = check(
    await supabase.from('transactions').select(TRANSACTION_COLUMNS).eq('id', id).maybeSingle()
  ) as unknown as TransactionRow | null;
  return row ? mapTransaction(row) : null;
}

export async function countTransactions(userId: string): Promise<number> {
  const { count, error } = await supabase
    .from('transactions')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId);
  if (error) throw toWalletError(error);
  return count ?? 0;
}

export async function listContacts(): Promise<Contact[]> {
  const rows = check(await supabase.rpc('list_contacts')) as {
    id: string;
    full_name: string;
    wallet_tag: string;
    nickname: string | null;
  }[];
  return rows.map((r) => ({
    id: r.id,
    name: r.nickname || r.full_name || `@${r.wallet_tag}`,
    walletTag: r.wallet_tag,
    avatar: initials(r.nickname || r.full_name || r.wallet_tag),
    nickname: r.nickname ?? undefined,
    fullName: r.full_name || undefined,
  }));
}

/** Trimmed nickname (null clears it), or a user-facing error if it is too long. */
export function normalizeNickname(input: string): { nickname: string | null } | { error: string } {
  const trimmed = input.trim().replace(/\s+/g, ' ');
  if (trimmed.length > 60) return { error: t('Nickname is too long (60 characters max).') };
  return { nickname: trimmed || null };
}

export async function saveContact(userId: string, contactId: string): Promise<void> {
  check(
    await supabase
      .from('contacts')
      .upsert(
        { owner_id: userId, contact_id: contactId },
        { onConflict: 'owner_id,contact_id', ignoreDuplicates: true }
      )
  );
}

export async function renameContact(input: {
  userId: string;
  contactId: string;
  nickname: string | null;
}): Promise<void> {
  check(
    await supabase
      .from('contacts')
      .update({ nickname: input.nickname })
      .eq('owner_id', input.userId)
      .eq('contact_id', input.contactId)
  );
}

export async function removeContact(userId: string, contactId: string): Promise<void> {
  check(
    await supabase.from('contacts').delete().eq('owner_id', userId).eq('contact_id', contactId)
  );
}

/** Exact match on wallet tag (with or without @) or email. */
export async function findRecipient(query: string): Promise<Contact | null> {
  const q = query.trim().replace(/^@/, '');
  if (!q) return null;
  const rows = check(await supabase.rpc('find_recipient', { p_query: q })) as {
    id: string;
    full_name: string;
    wallet_tag: string;
  }[];
  return rows[0] ? mapPerson(rows[0]) : null;
}

/** First day of a date's month (today by default) in the phone's time zone, YYYY-MM-DD. */
export function monthOf(date = new Date()): string {
  return format(date, 'yyyy-MM-01');
}

/** Start and end of a YYYY-MM-DD month in the phone's time zone. */
export function monthRange(month: string): { from: string; before: string } {
  const start = parseISO(month);
  return { from: start.toISOString(), before: addMonths(start, 1).toISOString() };
}

/** Expense categories with the spending in a month (this one by default) and the user's budget. */
export async function listExpenseCategories(month = monthOf()): Promise<ExpenseCategory[]> {
  const { from, before } = monthRange(month);
  // RLS only returns the user's own rows when filtering out built-ins (user_id null).
  const [spending, own] = await Promise.all([
    supabase.rpc('spending_by_category', { p_from: from, p_to: before }),
    supabase.from('categories').select('id').not('user_id', 'is', null),
  ]);
  const ownIds = new Set((check(own) as { id: string }[]).map((r) => r.id));
  const rows = check(spending) as {
    category_id: string;
    name: string;
    icon: string;
    color: string;
    spent_cents: number;
    budget_cents: number | null;
  }[];
  return rows.map((r) => ({
    id: r.category_id,
    name: categoryLabel(r.name),
    icon: r.icon,
    color: r.color,
    spentCents: Number(r.spent_cents),
    budgetCents: r.budget_cents == null ? null : Number(r.budget_cents),
    custom: ownIds.has(r.category_id),
  }));
}

export async function getMonthlyTotals(months = 6): Promise<MonthlyTotal[]> {
  const p_tz = Intl.DateTimeFormat().resolvedOptions().timeZone ?? 'UTC';
  const rows = check(await supabase.rpc('monthly_totals', { p_months: months, p_tz })) as {
    month: string;
    in_cents: number;
    out_cents: number;
    expense_cents: number;
  }[];
  return rows.map((r) => ({
    month: r.month,
    inCents: Number(r.in_cents),
    outCents: Number(r.out_cents),
    expenseCents: Number(r.expense_cents),
  }));
}

// ---------------------------------------------------------------------------
// Profile and budgets (plain table writes, limited by RLS and column grants)
// ---------------------------------------------------------------------------

/** Only full_name, avatar_url and preferred_currency are writable by the user. */
export async function updateProfileName(userId: string, fullName: string): Promise<void> {
  const name = fullName.trim();
  if (!name) throw new WalletApiError(t('Please enter your name.'));
  if (name.length > 100) throw new WalletApiError(t('Name is too long (100 characters max).'));
  check(await supabase.from('profiles').update({ full_name: name }).eq('id', userId));
}

const AVATAR_BUCKET = 'avatars';
/** Must match allowed_mime_types on the bucket (supabase/migrations/*_avatars_bucket.sql). */
const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** Uploads a picked photo as the user's profile picture and saves its URL on the profile. */
export async function uploadAvatar(
  userId: string,
  photo: { uri: string; mimeType?: string | null }
): Promise<void> {
  const contentType = photo.mimeType ?? 'image/jpeg';
  if (!AVATAR_TYPES.includes(contentType)) {
    throw new WalletApiError(t('Please choose a JPEG, PNG or WebP photo.'));
  }
  const body = await fetch(photo.uri).then((r) => r.arrayBuffer());
  // One fixed object per user, so a new photo replaces the old one instead of piling up.
  const path = `${userId}/avatar`;
  check(
    await supabase.storage.from(AVATAR_BUCKET).upload(path, body, { contentType, upsert: true })
  );
  const { publicUrl } = supabase.storage.from(AVATAR_BUCKET).getPublicUrl(path).data;
  // The URL never changes, so a version param makes <Image> fetch the new photo.
  const avatarUrl = `${publicUrl}?v=${Date.now()}`;
  check(await supabase.from('profiles').update({ avatar_url: avatarUrl }).eq('id', userId));
}

export async function removeAvatar(userId: string): Promise<void> {
  check(await supabase.from('profiles').update({ avatar_url: null }).eq('id', userId));
  check(await supabase.storage.from(AVATAR_BUCKET).remove([`${userId}/avatar`]));
}

/** Creates or replaces the monthly budget for one category. */
export async function setBudget(input: {
  userId: string;
  categoryId: string;
  monthlyLimitCents: number;
}): Promise<void> {
  check(
    await supabase.from('budgets').upsert(
      {
        user_id: input.userId,
        category_id: input.categoryId,
        monthly_limit_cents: input.monthlyLimitCents,
      },
      { onConflict: 'user_id,category_id' }
    )
  );
}

export async function removeBudget(input: { userId: string; categoryId: string }): Promise<void> {
  check(
    await supabase
      .from('budgets')
      .delete()
      .eq('user_id', input.userId)
      .eq('category_id', input.categoryId)
  );
}

/** Trimmed name, or a user-facing error if it is empty, too long or already taken. */
export function validateCategoryName(
  name: string,
  existing: readonly string[]
): { name: string } | { error: string } {
  const trimmed = name.trim().replace(/\s+/g, ' ');
  if (!trimmed) return { error: t('Please enter a category name.') };
  if (trimmed.length > 40) return { error: t('Category name is too long (40 characters max).') };
  const lower = trimmed.toLowerCase();
  if (existing.some((n) => n.toLowerCase() === lower)) {
    return { error: t('You already have a category with that name.') };
  }
  return { name: trimmed };
}

export async function createCategory(input: {
  userId: string;
  name: string;
  icon: string;
  color: string;
}): Promise<void> {
  check(
    await supabase.from('categories').insert({
      user_id: input.userId,
      kind: 'expense',
      name: input.name,
      icon: input.icon,
      color: input.color,
    })
  );
}

/** Deletes one of the user's own categories, refusing if any transaction uses it. */
export async function deleteCategory(categoryId: string): Promise<void> {
  // Deleting would clear category_id on past expenses (on delete set null) and lose that history.
  const { count, error } = await supabase
    .from('transactions')
    .select('id', { count: 'exact', head: true })
    .eq('category_id', categoryId);
  if (error) throw toWalletError(error);
  if ((count ?? 0) > 0) {
    throw new WalletApiError(
      t('This category has expenses logged against it, so it cannot be deleted.')
    );
  }
  check(await supabase.from('categories').delete().eq('id', categoryId));
}

/** Removes a logged cash expense. The database refuses anything that moved money. */
export async function deleteCashExpense(transactionId: string): Promise<void> {
  check(await supabase.rpc('delete_cash_expense', { p_transaction_id: transactionId }));
}

/** Permanently deletes the signed-in user's account. Needs a one-time PIN token. */
export async function deleteMyAccount(userId: string, authToken: string): Promise<void> {
  check(await supabase.rpc('delete_my_account', { p_auth_token: authToken }));
  // The photo is public, so don't leave it behind. Runs after the delete so a refused delete
  // keeps it; the still-valid session token passes the bucket policy. Best effort.
  await supabase.storage.from(AVATAR_BUCKET).remove([`${userId}/avatar`]);
}

// ---------------------------------------------------------------------------
// Writes (money only moves through database functions)
// ---------------------------------------------------------------------------

export async function sendMoney(input: {
  recipientId: string;
  amountCents: number;
  note?: string;
  idempotencyKey: string;
  /** One-time token from verifyPin(). */
  authToken: string;
}): Promise<string> {
  return check(
    await supabase.rpc('send_money', {
      p_recipient_id: input.recipientId,
      p_amount_cents: input.amountCents,
      p_auth_token: input.authToken,
      p_note: input.note?.trim() || null,
      p_idempotency_key: input.idempotencyKey,
    })
  ) as string;
}

export async function requestMoney(input: {
  payerId: string;
  amountCents: number;
  note?: string;
}): Promise<string> {
  return check(
    await supabase.rpc('request_money', {
      p_payer_id: input.payerId,
      p_amount_cents: input.amountCents,
      p_note: input.note?.trim() || null,
    })
  ) as string;
}

/** Both directions, open ones first. */
export async function listMoneyRequests(): Promise<MoneyRequest[]> {
  const rows = check(await supabase.rpc('list_money_requests')) as {
    id: string;
    incoming: boolean;
    other_id: string;
    full_name: string;
    wallet_tag: string;
    amount_cents: number;
    currency: string;
    note: string | null;
    status: MoneyRequest['status'];
    created_at: string;
  }[];
  return rows.map((r) => ({
    id: r.id,
    incoming: r.incoming,
    other: mapPerson({ ...r, id: r.other_id }),
    amountCents: Number(r.amount_cents),
    currency: r.currency,
    note: r.note ?? undefined,
    status: r.status,
    createdAt: r.created_at,
  }));
}

/** Sends the money and closes the request together. Returns the transaction id. */
export async function payMoneyRequest(input: {
  requestId: string;
  /** One-time token from verifyPin(). */
  authToken: string;
}): Promise<string> {
  return check(
    await supabase.rpc('pay_money_request', {
      p_request_id: input.requestId,
      p_auth_token: input.authToken,
    })
  ) as string;
}

/** Declines a request made to me, or cancels one I made. */
export async function closeMoneyRequest(requestId: string): Promise<void> {
  check(await supabase.rpc('close_money_request', { p_request_id: requestId }));
}

/** People I stopped from asking me for money. */
export async function listBlockedUsers(): Promise<Contact[]> {
  const rows = check(await supabase.rpc('list_blocked_users')) as {
    id: string;
    full_name: string;
    wallet_tag: string;
  }[];
  return rows.map(mapPerson);
}

/** Stops their money requests and declines one that is waiting. Transfers still work. */
export async function blockUser(userId: string): Promise<void> {
  check(await supabase.rpc('block_user', { p_user_id: userId }));
}

export async function unblockUser(userId: string): Promise<void> {
  check(await supabase.rpc('unblock_user', { p_user_id: userId }));
}

export async function addExpense(input: {
  amountCents: number;
  categoryId: string;
  note?: string;
  deductFromWallet: boolean;
  idempotencyKey: string;
  /** Required when deductFromWallet is true. */
  authToken?: string;
  /** For cash spent on an earlier day. Wallet payments always happen now. */
  spentAt?: Date;
}): Promise<string> {
  if (input.spentAt && !input.deductFromWallet) {
    return check(
      await supabase.rpc('add_cash_expense', {
        p_amount_cents: input.amountCents,
        p_category_id: input.categoryId,
        p_spent_at: input.spentAt.toISOString(),
        p_note: input.note?.trim() || null,
        p_idempotency_key: input.idempotencyKey,
      })
    ) as string;
  }
  return check(
    await supabase.rpc('add_expense', {
      p_amount_cents: input.amountCents,
      p_category_id: input.categoryId,
      p_note: input.note?.trim() || null,
      p_deduct_from_wallet: input.deductFromWallet,
      p_idempotency_key: input.idempotencyKey,
      p_auth_token: input.authToken ?? null,
    })
  ) as string;
}

/**
 * Add money: the create-topup edge function creates a Paymob payment and returns its
 * checkout page. The wallet is only credited later, by Paymob's webhook.
 */
export async function startTopup(
  amountCents: number,
  returnUrl: string
): Promise<{ checkoutUrl: string }> {
  const { data, error } = await supabase.functions.invoke('create-topup', {
    body: { amount_cents: amountCents, return_url: returnUrl },
  });
  if (error) {
    // The function answers errors as { error: code }; FunctionsHttpError keeps the response.
    const body = await (error as { context?: Response }).context?.json?.().catch(() => null);
    throw toWalletError(new Error(body?.error ?? error.message));
  }
  return { checkoutUrl: (data as { checkout_url: string }).checkout_url };
}

export type Topup = {
  id: string;
  amountCents: number;
  currency: string;
  status: 'pending' | 'paid' | 'failed' | 'refunded';
  reversedCents: number;
  createdAt: string;
};

export type TopupState = 'pending' | 'abandoned' | 'paid' | 'partly_refunded' | 'refunded' | 'failed';

/** What to tell the user about a top-up. A checkout left open over an hour counts as abandoned. */
export function topupState(topup: Topup, now = Date.now()): TopupState {
  if (topup.status === 'pending') {
    return now - new Date(topup.createdAt).getTime() > 60 * 60 * 1000 ? 'abandoned' : 'pending';
  }
  if (topup.status === 'paid' && topup.reversedCents > 0) return 'partly_refunded';
  return topup.status;
}

/** The signed-in user's latest top-ups (RLS limits rows to their own). */
export async function listTopups(limit = 10): Promise<Topup[]> {
  const rows = check(
    await supabase
      .from('topups')
      .select('id, amount_cents, currency, status, reversed_cents, created_at')
      .order('created_at', { ascending: false })
      .limit(limit)
  ) as {
    id: string;
    amount_cents: number;
    currency: string;
    status: Topup['status'];
    reversed_cents: number;
    created_at: string;
  }[];
  return rows.map((r) => ({
    id: r.id,
    amountCents: Number(r.amount_cents),
    currency: r.currency,
    status: r.status,
    reversedCents: Number(r.reversed_cents),
    createdAt: r.created_at,
  }));
}
