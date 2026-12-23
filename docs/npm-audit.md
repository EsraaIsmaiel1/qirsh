# npm audit: known findings

Last reviewed 2026-12-23, on Expo SDK 58 (`expo` 58.1.5). `npm audit` reports 43 findings
(24 moderate, 19 high; the count can shift by one between runs). They all come from five
packages, and each fix needs a major version that Expo, Jest or react-native-svg pin. They are left for those projects to update.

Don't run `npm audit fix --force`: its "fix" downgrades `expo` to 52, `jest` to 30.4.2 and
`react-native-svg` to 10.

| Package | Installed | Fixed in | Comes from | Where it runs |
|---|---|---|---|---|
| `plist` | 3.1.1 | 5.0.1 | `@expo/config-plugins` → `xcode` → `simple-plist` | iOS prebuild only: reads the project's own plist files |
| `minimatch` | 9.0.9, 10.2.6 | 11.0.8 | `glob`, `test-exclude`, `@expo/fingerprint`, Sentry's bundler plugins | Dev and build tools: patterns come from config files |
| `glob` | 10.5.0, 13.0.7 | 14.0.6 | Jest (`@jest/reporters`, `jest-config`, `test-exclude`), Sentry's bundler plugins | Tests and builds only |
| `parse5` | 7.3.0 | 8.1.1 | `jest-expo` → `jest-environment-jsdom` → `jsdom` 26 | Tests only |
| `css-what` | 6.2.2 | 8.1.0 | `react-native-svg` → `css-select` | In the app, but only parses CSS inside SVG markup |

`css-what` is the only one in the shipped app. Qirsh only renders its own SVGs (QR codes and the
logo), never SVG from users or the network, so the parser doesn't see untrusted input. The QR code
(`ReceiveMoneyScreen`) passes no `logoSVG`, so react-native-qrcode-svg's `SvgXml`/`SvgUri` path
never runs. If the app ever renders SVG it didn't make (`SvgXml`, `SvgUri` or a QR `logoSVG` with
outside content), revisit this.

To recheck after an Expo or Jest update: `npm audit fix` (never `--force`), then
`npx expo install --check`.
