<p align="center">
  <img src="docs/images/banner.png" alt="Qirsh: every qirsh counts. Wallet and expense tracker for Egypt, built with Expo and Supabase." width="100%" />
</p>

<p align="center">
  <b>Qirsh (قرش)</b> is a mobile wallet and expense tracker for Egypt: send money to friends, log spending against budgets, and see where every pound goes.
</p>

<p align="center">
  <img alt="Expo SDK 58" src="https://img.shields.io/badge/Expo-SDK%2058-0B5F57?logo=expo&logoColor=white" />
  <img alt="React Native 0.88" src="https://img.shields.io/badge/React%20Native-0.88-0B5F57?logo=react&logoColor=white" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-0B5F57?logo=typescript&logoColor=white" />
  <img alt="Supabase" src="https://img.shields.io/badge/Supabase-Postgres%20%2B%20Auth-0B5F57?logo=supabase&logoColor=white" />
  <img alt="Platforms" src="https://img.shields.io/badge/platforms-iOS%20%C2%B7%20Android%20%C2%B7%20Web-F0B341" />
</p>

<p align="center">
  <img src="docs/images/showcase.png" alt="Qirsh screens: home with balance, PIN confirmation, analytics, receive with QR code, and dark mode" width="100%" />
</p>

## Features

**Wallet**
- Live balance with hide/show, wallet ID (`@sara_6945`) and a QR code to receive money, with an optional amount to request.
- **Scan to pay**: scan someone's QR code and Send opens with them (and the amount) filled in.
- **Ask for money**: send someone a request; they pay it with their PIN, decline it, or block you from asking again.
- Send money by wallet ID or email, or to recent contacts. You see the balance after the transfer before confirming.
- Every payment needs a **6-digit PIN**, or **fingerprint / Face ID** as a shortcut.
- The balance and transactions update **live** when someone sends you money.
- **Add money** by card or mobile wallet through Paymob; the wallet is credited only by Paymob's signed webhook.
- Forgot your PIN? Reset it by re-entering your account password.
- Send again from a contact or a past transfer.
- **Monthly statements**: save or send any month's wallet activity as a PDF or a spreadsheet (CSV).
- Download or share a PDF receipt for any transaction, and get a push notification when money arrives or someone asks you for it, even with the app closed.
- **App lock**: ask for your fingerprint, face or phone passcode when Qirsh opens.
- Optional two-factor sign-in with an authenticator app, change your email, and sign out other devices.

**Expenses and budgets**
- Log expenses by category, paid from the wallet or in cash ("tracking only"). Cash can be logged up to a month back, and a mistake deleted.
- Monthly budgets per category, with "budget left after this" before you confirm.
- Home warns when a budget is 80% used or overspent.

**Analytics**
- Money in, money out and net for any month, spending by category, and a 6-month trend.
- Tap a category to see its expenses for that month.

**Experience**
- Full **Arabic** interface with right-to-left layout, switchable in the app.
- Help with common questions, and draft Terms of Service and Privacy Policy pages (have a lawyer review them before launch).
- Light and dark themes, one bilingual typeface (Readex Pro) for English and Arabic, and loading, empty and error states with retry and pull-to-refresh on every screen.

## Send money in a few taps

<table>
  <tr>
    <td align="center" valign="top"><img src="docs/images/send-money.gif" alt="Sending EGP 250: amount, recipient, confirm, PIN" width="300" /></td>
    <td valign="top">
      <ol>
        <li><b>Amount</b>: the input only accepts valid money (2 decimals), shows the available balance, and blocks amounts over it.</li>
        <li><b>Recipient</b>: search any Qirsh user by exact wallet ID or email, or pick a recent contact.</li>
        <li><b>Confirm</b>: fee, total and balance after the transfer, plus an optional note.</li>
        <li><b>PIN</b>: the server checks the PIN and issues a one-time authorization for this single payment.</li>
      </ol>
      <p>The transfer itself is one database transaction: both wallets are locked, limits and balance are checked, the money moves and both ledger rows are written. It either all happens or none of it does.</p>
    </td>
  </tr>
</table>

## Engineering highlights

Most portfolio wallets are screens over mock data. Qirsh moves money for real, so the hard parts live in the database, where the app cannot get around them.

| What | How |
|---|---|
| **The client can't change money** | Balances and transactions are read-only to the app. Money only moves through `SECURITY DEFINER` Postgres functions (`send_money`, `add_expense`). |
| **Row-level security everywhere** | Every table has RLS; users can only read their own rows, and anonymous users get nothing. Contact names come from a narrow function that never exposes email. |
| **No race conditions** | Transfers lock both wallets in a fixed order (no deadlocks). Tested with 10 simultaneous sends against one balance: exactly the right number succeed and the total money in the system never changes. |
| **No double charges** | Each confirm screen sends an idempotency key; a double tap or a network retry returns the original transaction. |
| **Money is integers** | Amounts are stored and computed in cents (`bigint`); the UI parses and formats with tested helpers, never floats. |
| **Server-checked payment PIN** | bcrypt-hashed PIN, 5 attempts then a 15-minute lock, weak PINs rejected (`123456`, `111111`). A correct PIN yields a single-use token valid for 2 minutes; fingerprint unlock only releases the PIN saved in the device keychain, so the server still checks it. |
| **Limits** | Per-transfer and rolling 24-hour sending limits enforced in the database. |
| **Live updates** | Supabase Realtime pushes balance and transaction changes; React Query refreshes the affected screens. |

```mermaid
flowchart LR
  subgraph App["Expo app (iOS · Android · Web)"]
    UI["Screens<br/>Expo Router"] --> Hooks["React Query hooks"]
    Hooks --> API["wallet-api / security-api"]
    UI --> Bio["Biometrics + SecureStore"]
  end
  subgraph Supabase
    Auth["Auth"]
    REST["PostgREST<br/>read-only tables + RLS"]
    RPC["Postgres functions<br/>send_money · add_expense<br/>verify_pin · set_pin"]
    RT["Realtime"]
    DB[("Postgres<br/>wallets · transactions<br/>categories · budgets · contacts")]
  end
  API --> Auth
  API --> REST --> DB
  API --> RPC --> DB
  DB --> RT --> Hooks
```

## Screenshots

| Sign in | Home | Transactions | Analytics |
|:-:|:-:|:-:|:-:|
| <img src="docs/screenshots/login.png" width="200" alt="Sign in" /> | <img src="docs/screenshots/home.png" width="200" alt="Home" /> | <img src="docs/screenshots/transactions.png" width="200" alt="Transactions" /> | <img src="docs/screenshots/analytics.png" width="200" alt="Analytics" /> |
| **Receive** | **Add expense** | **Settings** | **Dark mode** |
| <img src="docs/screenshots/receive.png" width="200" alt="Receive with QR code" /> | <img src="docs/screenshots/expense-categories.png" width="200" alt="Expense categories with budgets" /> | <img src="docs/screenshots/settings.png" width="200" alt="Settings" /> | <img src="docs/screenshots/home-dark.png" width="200" alt="Home in dark mode" /> |

<sub>Screenshots are from the app's web build with demo data; names and amounts are placeholders.</sub>

## Tech stack

| Area | Choice |
|---|---|
| App | React Native 0.88, React 19.3, Expo SDK 58, Expo Router (typed routes) |
| Data | Supabase (Postgres, Auth, Realtime), TanStack React Query, Zustand |
| Security | Row-level security, Postgres functions, pgcrypto (bcrypt), expo-local-authentication, expo-secure-store |
| UI | react-native-svg, Reanimated, expo-linear-gradient, react-native-qrcode-svg, Readex Pro |
| Language | TypeScript (strict) |

## Project structure

```
app/                      Routes (Expo Router): (auth) and (app)/(tabs)
src/
  screens/                Screen components (auth, home, send, analytics…)
  components/             Wallet UI, PIN pad, brand mark, Text wrapper (brand font)
  hooks/                  React Query hooks, PIN gate (PIN / biometrics → one-time token)
  services/               Supabase client, wallet-api, security-api, biometrics
  store/                  Session and theme (Zustand)
  utils/                  Money helpers (cents), theme palette
supabase/migrations/      Schema, RLS, money and PIN functions
branding/                 Logos, app icons, fonts, brand colours
```

## Getting started

**Requirements:** Node.js LTS, a [Supabase](https://supabase.com) project, and [Expo Go](https://expo.dev/go) or a development build.

```bash
git clone https://github.com/EsraaIsmaiel1/qirsh.git
cd qirsh
npm install
```

Create `.env` in the project root with your project's URL and publishable key (Supabase → Project Settings → API):

```bash
EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
EXPO_PUBLIC_SUPABASE_KEY=<publishable-or-anon-key>
EXPO_PUBLIC_SENTRY_DSN=<optional: Sentry DSN for crash reports>
EXPO_PUBLIC_SUPPORT_EMAIL=<optional: support address shown on the Help screen>
```

Apply the database migrations (they create the tables, security rules, functions and default categories):

```bash
npx supabase login
npx supabase init
npx supabase link --project-ref <project-ref>
npx supabase db push --linked
```

Run the app:

```bash
npx expo start          # press a / i / w for Android, iOS or web
```

New accounts start at EGP 0.00. To try transfers, give a test wallet a balance in the Supabase SQL editor:

```sql
update wallets set balance_cents = 100000  -- EGP 1,000.00
where user_id = (select id from auth.users where email = 'you@example.com');
```

**Optional: Add money with Paymob.** Deploy the edge functions and set your Paymob test keys (Paymob dashboard → Developers). Until the keys are set, the app says adding money isn't available yet.

```bash
npx supabase functions deploy create-topup
npx supabase functions deploy paymob-webhook --no-verify-jwt
npx supabase secrets set PAYMOB_SECRET_KEY=... PAYMOB_PUBLIC_KEY=... PAYMOB_HMAC_SECRET=... PAYMOB_INTEGRATION_IDS=<card_id>,<wallet_id>
```

More detail on the database and its functions is in [`supabase/README.md`](supabase/README.md).

## Build for a phone

Builds run on EAS (`eas.json`); the app ID is `com.esraaesmaiel.qirsh` on both platforms.

```bash
npx eas-cli build --profile development --platform android   # dev client: needed for push notifications
npx eas-cli build --profile preview --platform android       # an APK to share for testing
npx eas-cli build --profile production                        # store builds
```

## Brand

Qirsh has its own identity: a lowercase **q** whose bowl is a coin, with the two dots of **ق** dropping in as gold coins. Nile green and coin gold on warm sand, set in Readex Pro. Logos, app icons, fonts and colours are in [`branding/`](branding/).

<p align="left"><img src="branding/logos/png/qirsh-lockup-horizontal@2x.png" alt="Qirsh logo" width="320" /></p>

## Roadmap

- [x] Auth, wallet, transfers, expenses, budgets, analytics on Supabase
- [x] Payment PIN, biometrics, one-time payment authorization, sending limits
- [x] Brand identity, light and dark themes
- [x] Add money through a payment provider (Paymob: card and mobile wallets)
- [x] Forgot password and PIN reset
- [x] Downloadable receipts and notifications for money received
- [x] Full Arabic interface with right-to-left layout
- [x] Scan to pay and payment requests by QR code
- [x] Monthly PDF statements
- [x] Money requests between users
- [x] Automated tests and CI

---

<p align="center">Built by <a href="https://github.com/EsraaIsmaiel1">EsraaIsmaiel1</a></p>
