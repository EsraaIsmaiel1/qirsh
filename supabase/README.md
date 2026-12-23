# Supabase backend

`migrations/20261121000000_wallet_schema.sql` creates everything the app needs:

| Object | Purpose |
|---|---|
| `profiles` | One row per user: name, email, public `wallet_tag` (used on the Receive screen / QR) |
| `wallets` | Balance in **cents** (`bigint`, can never go negative) |
| `transactions` | Append-only ledger (only cash expenses, which move no money, can be deleted). A transfer writes two rows (`out` for the sender, `in` for the recipient) linked by `transfer_group` |
| `money_requests` | One person asking another for money. Both can read it; only the functions below change it |
| `blocked_users` | Who blocked whom from asking for money. Server-only: reached through the functions below |
| `categories` | Built-in categories (seeded) + user-defined ones |
| `budgets` | Monthly limit per category per user |
| `contacts` | Saved recipients (filled automatically after a transfer) |
| `handle_new_user` trigger | Creates the profile + empty wallet when someone signs up (reads `full_name` from sign-up metadata) |

## Security model

* RLS is on for every table. Users only ever see their own rows; `anon` sees nothing.
* The app **cannot** write to `wallets` or `transactions`, or change `wallet_tag`/`email`.
  Money moves only through these functions, called with `supabase.rpc(...)`:

| Function | What it does |
|---|---|
| `find_recipient(query)` | Exact match on wallet tag or email → `{ id, full_name, wallet_tag }` |
| `send_money(recipient_id, amount_cents, note?, idempotency_key?)` | Locks both wallets, checks balance + limits, moves the money, writes both ledger rows |
| `request_money(payer_id, amount_cents, note?)` | Asks someone for money. One open request per person, 3 a day to the same person, 20 a day in all |
| `list_money_requests()` | Requests I sent and received (last 100, open ones first) |
| `pay_money_request(request_id, auth_token)` | Payer only: runs `send_money` and marks the request paid in one transaction |
| `close_money_request(request_id)` | The payer declines, the requester cancels |
| `block_user(user_id)` / `unblock_user(user_id)` | Stops (or allows again) someone's money requests to me; blocking also declines the one waiting. Transfers still work |
| `list_blocked_users()` | People I blocked |
| `add_expense(amount_cents, category_id, note?, deduct_from_wallet = true, idempotency_key?)` | Logs an expense, optionally paid from the wallet |
| `add_cash_expense(amount_cents, category_id, spent_at, note?, idempotency_key?)` | Logs cash spent on an earlier day (up to a year back). Never touches the balance |
| `delete_cash_expense(transaction_id)` | Removes one of your own cash expenses. Refuses every row that moved money |
| `spending_by_category(from?, to?)` | Spent vs budget per category (defaults to this month) |
| `monthly_totals(months = 6, tz = 'UTC')` | In / out / expense totals per month, cut in that time zone, for Analytics |

Errors come back as stable codes in `error.message`, for example `insufficient_funds`, `daily_limit_exceeded`,
`recipient_not_found`, `cannot_send_to_self`, `amount_exceeds_limit`, `invalid_amount`.

**Idempotency:** generate a UUID when the confirm screen opens and pass it as `p_idempotency_key`.
A double-tap or network retry then returns the original transaction instead of charging twice.

**Limits** (`wallet_limits()`): 50,000.00 per transfer and 100,000.00 per rolling 24h. These are placeholders; change them to suit your product.
Refunded top-ups don't count toward the 24h limit (`…_topup_refund_totals`).

## Payment PIN (`…_payment_pin`, `…_reset_pin`)

`send_money`, `pay_money_request`, `add_expense` (when paid from the wallet) and `delete_my_account` need a one-time token from `verify_pin`.

| Function | What it does |
|---|---|
| `security_status()` | Whether a PIN is set and when a lock ends |
| `set_pin(new_pin, current_pin?)` | First PIN, or change it (current PIN required) |
| `verify_pin(pin)` | 5 tries, then a 15-minute lock. Returns a token for one payment within 2 minutes |
| `reset_pin(new_pin)` | Forgot PIN: only within 5 minutes of a password sign-in (checked from the JWT `amr` claim). Clears the lock |

## Two-factor sign-in and email changes (`…_account_security`)

* With an authenticator app (TOTP) set up, `verify_pin` and `reset_pin` raise `mfa_required` unless the session passed it (JWT `aal2`). Every money movement needs a `verify_pin` token, so a password alone can't move money.
* `profiles.email` follows the login email once the user confirms a change (trigger on `auth.users`).

## Push notifications (`…_push_notifications`, `…_money_request_push`)

* The app saves its Expo push token with `register_push_token(token, platform, lang)` when "Money alerts" is on.
* A trigger on `transactions` calls the `send-push` Edge Function (through `pg_net`) for each incoming transfer, and one on `money_requests` does for each new request. It reads the row itself and sends once per row.
* Set the project URL in Vault once, or nothing is sent:

```sql
select vault.create_secret('https://<project-ref>.supabase.co', 'project_url');
```

```bash
npx supabase functions deploy send-push --no-verify-jwt
```

Push needs a development or store build (`eas build --profile development`); Expo Go and simulators can't receive it.

## Adding money with Paymob (`…_topups`, `…_topup_refunds`)

The app can't credit a wallet. Two Edge Functions in `functions/` handle it:

* `create-topup` (signed-in user): `start_topup()` checks the limits (EGP 10 to 20,000), then it creates a Paymob intention and returns the checkout URL.
* `paymob-webhook` (no JWT; checks Paymob's HMAC): `complete_topup()` credits a payment once, only for the amount started.
  A refund or void goes to `reverse_topup()`, which takes it back once per Paymob transaction. Money already spent is recorded in `topups.shortfall_cents`.
  The row it writes is a `transfer` with no `transfer_group`, which is how the limit, `monthly_totals()` and the app tell it from money sent.

Deploy and configure:

```bash
npx supabase functions deploy create-topup
npx supabase functions deploy paymob-webhook --no-verify-jwt
npx supabase secrets set PAYMOB_SECRET_KEY=... PAYMOB_PUBLIC_KEY=... PAYMOB_HMAC_SECRET=... PAYMOB_INTEGRATION_IDS=<card_id>,<wallet_id>
npx supabase secrets set APP_WEB_ORIGINS=https://your-web-app.example   # optional: return to the web app after paying
```

## Applying it

**Option A, Supabase CLI** (recommended). Run these from the project root, one time:

```bash
npx supabase login                                  # opens the browser to sign in
npx supabase init                                   # creates supabase/config.toml (answer "N" to the VS Code / Deno questions)
npx supabase link --project-ref <your-project-ref>  # asks for your database password
npx supabase db push --linked                       # applies everything in supabase/migrations
```

`<your-project-ref>` is the part of your Supabase URL before `.supabase.co`
(`https://<project-ref>.supabase.co`), also shown in Dashboard → Project Settings → General.

> If you see `Target: local stack (127.0.0.1:54322) … ECONNREFUSED`, the project isn't linked yet
> (or you used `--local`), so the CLI is looking for a local Docker database. Run `init` + `link` above, then
> `db push --linked`. You don't need Docker for this.

**Option B, Dashboard (no CLI):** open *SQL Editor* and run each file in `migrations/` once, **in filename order**. Edge Functions still need the CLI commands above.

Then in *Authentication → Providers → Email*, decide whether "Confirm email" is on. The app handles both cases.

## Example calls from the app

```ts
const { data: recipient } = await supabase.rpc('find_recipient', { p_query: 'sara@email.com' }).maybeSingle();

const { data: txId, error } = await supabase.rpc('send_money', {
  p_recipient_id: recipient.id,
  p_amount_cents: Math.round(Number(amount) * 100),
  p_note: note,
  p_idempotency_key: idempotencyKey, // crypto.randomUUID() when the confirm screen opens
});
if (error?.message === 'insufficient_funds') { /* show message */ }
```
