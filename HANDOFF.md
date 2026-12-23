# Qirsh handoff (2026-12-23)

Read `README.md` for what the app does and `supabase/README.md` for the backend. This file covers
only what they don't: current state, what is untested, known problems and what to do next.

## Current state

- `main` has everything on `dev` up to the Help, legal pages and request blocking.
- Work happens on `dev`, then a pull request to `main`, merged with a merge commit.
- Expo SDK 58, React Native 0.88, TypeScript 6. 138 tests in 14 suites.
- Help (`/help`) and the draft Terms and Privacy (`/legal`, `?doc=privacy`) are root routes, so they open
  signed in or out.
- React Compiler merges `const x = moduleVar; moduleVar = null; use(x)` so `x` is null. Use it, then clear it.
- Supabase project `rkyxvjikqzpbngktpwow`: all 20 migrations in `supabase/migrations` are applied.
  Edge functions live: `create-topup` (v2), `paymob-webhook` (v2), `send-push` (v2).
- Every item on the README roadmap is built.

## Needs you (can't be done from code)

1. **Paymob test keys.** Until they are set, Add Money says it isn't available:
   `npx supabase secrets set PAYMOB_SECRET_KEY=... PAYMOB_PUBLIC_KEY=... PAYMOB_HMAC_SECRET=... PAYMOB_INTEGRATION_IDS=<card>,<wallet>`
   Optional: `APP_WEB_ORIGINS`, to return to the web app after paying.
2. **Phone build.** `npx eas-cli build --profile development --platform android`
3. **Push credentials.** Android push needs Firebase (a `google-services.json` referenced in
   `app.json`, and an FCM key uploaded to EAS). iOS needs an Apple developer account. Neither is set up.
4. **Sentry.** Put `EXPO_PUBLIC_SENTRY_DSN` in `.env` and in the EAS environment. For readable stack
   traces, also add the `@sentry/react-native/expo` plugin to `app.json` with the organization and
   project names, and a `SENTRY_AUTH_TOKEN` secret in EAS.
5. **Supabase dashboard.** Turn on leaked-password protection, and check that `qirsh://` links are in
   the Auth redirect allow list (used by password reset and email change).
6. **Terms and Privacy.** `src/screens/LegalScreen.tsx` is a draft that describes what the app does. Have a
   lawyer review it, add who runs Qirsh and how to reach them, then remove the draft notice.
7. **Support email.** Set `EXPO_PUBLIC_SUPPORT_EMAIL` in `.env` and the EAS environment. Without it Help
   shows only the questions.

## Not tested yet

Only the web build was run: the signed-out screens, plus Settings, Transactions, Notifications and
Transaction Details against a fake local backend. Database logic was tested on the live project in rolled-back transactions.

- **Anything on a phone** since the SDK 58 upgrade, including the QR scanner and the app lock (tried on
  web with a simulated fingerprint check). `expo-camera` is native, so
  it needs a new build; on web it was tested with a fake camera. Sharing a CSV statement is also native-only.
- **The storage copy** from AsyncStorage to expo-sqlite (`src/services/storage.ts`). It has unit
  tests, but check it on a phone that has the old version installed before releasing: if it fails,
  people are signed out by the update.
- **Every signed-in screen** changed recently: Settings, Change PIN and Forgot PIN, Add Money and its
  history, the tab bar, gradients.
- **Two-factor, change email, sign out other devices** with a real account. Also try a password
  reset with two-factor on: Supabase may ask for the code first.
- **A real Paymob payment and refund.** Watch the `paymob-webhook` logs for:
  - `bad signature`: how empty fields are signed is a guess (`_shared/paymob.ts`).
  - `no refund transaction seen`: the refund arrived in a form that isn't handled, so no money was
    taken back.
  - A rejected payment: `create-topup` sends `"NA"` as the phone number.

## Known problems

- **Refund shortfalls need a person.** If the money was already spent, the missing part is saved in
  `topups.shortfall_cents` and logged, but nobody is notified. Needs a decision on who to tell and how.
- **Transaction search** reads up to 10,000 rows (`TransactionsScreen.tsx`).
- **The web scanner downloads its decoder from jsDelivr**, so it needs that CDN. Phones don't.
- **43 npm audit findings** are left on purpose; see `docs/npm-audit.md`. Never use `--force`.

## Suggested next steps

1. Make a phone build and go through "Not tested yet" with a test account.
2. Set the Paymob keys and do one test payment and one refund.
3. Decide who hears about refund shortfalls.
4. Later: remove AsyncStorage once most people have updated.

## Working on this repo

- Never commit or push unless asked, and never add AI attribution (`CLAUDE.md`).
- No Prettier config: match single quotes and 100 columns by hand.
- Use `showAlert` (`src/components/AppAlert.tsx`), not `Alert.alert`; lint rejects the latter.
- Every `t('...')` line needs Arabic in `src/i18n/ar.ts`, or the tests fail. The scan can't see text
  that skips `t()`.
- Two files in different route groups can't share a name: `(app)/x` and `(auth)/x` are the same URL.
- After applying a migration through the Supabase connector, rename the local file to the version it
  recorded, or `db push` sees it as new.
- `supabase/functions` is Deno code, left out of `tsc`. Shared logic goes in `_shared` so Jest can
  test it.
- If Metro can't find a module after an install, clear its cache: `npx expo start --clear`.
