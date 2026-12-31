# Muse for iPhone: builds, TestFlight and updates

Personal app (Stephanie, 2026-12-18). One codebase (`native/`), one Expo project (`@sczapuchlak/muse`), no new databases. Never a public App Store release.

## The installed apps and the websites

| App or site | Identity | Data | Update channel |
|---|---|---|---|
| **Muse** (TestFlight beta) | `life.hellomuse.app`, scheme `muse` | Production Supabase `ajjtlpwpvxirwsygnzlt` + `https://hellomuse.life` | `beta` |
| **Muse Dev** (development build) | `life.hellomuse.app.dev`, scheme `muse-dev` | Staging Supabase `deazpeyomcwjplikbphl` + `https://muse-staging-khaki.vercel.app` | `development` |
| Expo Go on the laptop | Expo Go's own | whatever `native/.env.local` says (Staging) | none |
| Muse Production web | `hellomuse.life` | Production | n/a |
| Muse Staging web | `muse-staging-khaki.vercel.app` | Staging | n/a |
| **Muse Original** web | `https://original.hellomuse.life` (Vercel project `muse-original`, no Git connection; built from tag `muse-original`; sign in with "Email me a code") | Production (public keys only: no AI, Google sync or book search) | frozen |

The two apps have different bundle identifiers, so both can sit on the iPhone at once.

### How the identity and data are chosen

- `native/app.config.js` reads `APP_VARIANT` (`development` or `beta`) for the name, bundle identifier and scheme, and `EXPO_PUBLIC_MUSE_ENV` plus `EXPO_PUBLIC_SUPABASE_URL` for the data. If they disagree, the build or update **stops**: Muse Dev can never point at Production, and the Beta can never point at Staging.
- The values live in **EAS environment variables** on expo.dev, not in files. The `development` environment feeds Muse Dev; the `production` environment feeds the Beta. Each holds `APP_VARIANT`, `EXPO_PUBLIC_MUSE_ENV`, `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `EXPO_PUBLIC_MUSE_WEB_URL`. These are public values (the websites ship the same ones to every browser). No server secret is in the app: Journal AI's model key, Google, Hardcover and the Supabase secret key stay on the website's server. Check with `npx eas-cli env:list production`.
- `eas.json` pairs each build profile with its environment and channel: `development` → environment `development`, channel `development`; `beta` → environment `production`, channel `beta`.
- Release builds ignore sample mode, so the Beta always uses the signed-in account.

### Sign-in

Email plus a six-digit code (`signInWithOtp` + `verifyOtp`), the same flow as the website's code sign-in. No redirect or callback address is involved, so nothing in Supabase Auth or on the websites needed changing for either app. The schemes `muse` and `muse-dev` are only for opening the app from a link.

### Website features from the app (Journal AI, book search, astrology, account export/delete)

These run on the website's server. The app signs each call the way the website already expects (`webAuthHeaders` in `native/src/lib/supabase.ts`): the Supabase session cookie in @supabase/ssr's format, the website's own Origin, and a bearer token for newer web code. The server verifies the session with Supabase Auth on every request, as for a browser. The cookie carries the access token only, never the refresh token, so the server can't rotate the app's session. So these work against Production **as deployed**; no website release is needed. Test: `tests/web-session-cookie.test.mjs` checks the cookie with the real @supabase/ssr. The first call on a real device is still the real proof.

## Building

There is no Xcode on this Mac (and too little free disk to install it), so `eas build --local` and Xcode builds aren't available today. Builds run in Expo's cloud. On the free plan, the `sczapuchlak` account gets **15 iOS builds per month**. On 2026-12-18 it had used 0 of them; the period runs 2026-12-01 to 2027-01-01. Riot Club's builds count against the separate `riot-club` account. Check with `npx eas-cli account:usage sczapuchlak`.

Builds need a clean commit (`requireCommit`). Run commands from `native/`.

### TestFlight beta (Muse)

1. Commit the checkpoint; after the build, tag it `muse-beta-N` and add a row to the log below.
2. `npm run build:beta` (`eas build -p ios --profile beta`). This builds only. After explicit approval, `npm run submit:beta -- --id <build-id>` submits the selected binary. The first time it asks for the Apple ID and two-factor code. Let EAS create the bundle identifier, distribution certificate and provisioning profile. **If it says the team has too many distribution certificates, don't revoke one** (Riot Club uses its own); stop and ask. On first submit it creates the App Store Connect app record; if the name "Muse" is taken in the App Store, give it a unique store name (for example "Muse Journal Studio"). The name under the icon stays "Muse".
3. After processing (about 10–30 minutes), go to App Store Connect → the app → TestFlight → Internal Testing, add yourself, then install from the TestFlight app.

### Development build (Muse Dev)

1. Once per Expo account: `npx eas-cli device:create`, then open the link on the iPhone and install the profile. The iPhone already has Developer Mode on from Riot Club.
2. `npm run build:dev` (`eas build -p ios --profile development`), then install from the build page's link or QR code.
3. Each session: `npm run dev-client` (`expo start --dev-client`; add `--tunnel` when not on the same Wi-Fi), then open Muse Dev. Never start the server with `CI=1`.

## Updates without a new build (EAS Update)

Over-the-air updates cover JavaScript, styling, images and fonts that load through JavaScript. They cost no build credits.

- Muse Dev: `npm run update:dev` (`eas update --channel development --environment development`).
- Beta: `npm run update:beta` (`eas update --channel beta --environment production`). Only from a committed, checked state, and only with Stephanie's go-ahead. Experimental work never goes to `beta`.
- **Always use these scripts.** A bare `eas update` would take its values from the laptop's `.env.local` (Staging).
- `runtimeVersion` uses the `appVersion` policy (`version` in `app.json`, now `0.3.0`; `muse-beta-1` is `0.1.0`). An update only reaches binaries with the same runtime.

**A new binary is needed** when you add or upgrade a package with native code, or change `app.json` plugins, permissions, entitlements, the icon, the splash screen, the bundle identifier or the scheme. Bump `version` in `app.json` in the same commit, so old binaries never receive updates they can't run. Then rebuild both apps.

Upgrading `react-native-reanimated` or `react-native-worklets` breaks Expo Go (their versions must match Expo Go's). Keep them pinned until Expo Go is no longer used.

## App icon

Stephanie approved the fox artwork on December 18, 2026. `native/assets/icon.png` is the opaque square source for the app icon and existing splash configuration; iOS supplies the rounded corners. The fox body reaches the bottom edge, with no glow underneath. Prepared with built-in imagegen from Stephanie's reference; preserve the fox, heart eyes, rays and gradient, extend the background to square corners and the body flush to the bottom. A new binary is required.

## Apple Health

Read-only, through `@kingstinct/react-native-healthkit` 16.2 (the version Riot Club runs). Added in `0.2.0`, so it needs a new build of each app; `0.1.0` binaries never receive it.

The correction prepared for `0.3.0` includes both Health purpose strings. Do not set `NSHealthUpdateUsageDescription` to `false`: Apple requires this key because the bundled SDK references write APIs, even when Muse never requests write access. Its wording accurately states that Muse reads chosen data for rituals/water and never adds or changes Apple Health data. Authorization remains `toRead: READ_TYPES, toShare: []`. Verify the generated iOS Info.plist (Expo config introspection), not just app.json, before rebuilding. Apple reference: https://developer.apple.com/documentation/uikit/requesting-access-to-protected-resources .

- Settings → Apple Health → **Connect Apple Health** shows Apple's sheet once for every type in `lib/health/catalog.ts`. Muse never asks to write.
- On every open, `native/src/health/sync.ts` re-reads the last 10 days (the first connection reads two years), keeps the daily totals on the phone and upserts them to `health_daily_metrics`. Days removed in Health within that window are removed too.
- Rituals: the Source menu offers Apple Health when it's connected; the ritual type decides which Health types fit (minutes for durations, sessions for weekly targets). A day you check off yourself wins.
- Water: per day, the higher of Muse's log and Health's total. Muse never lowers a day.
- The table and the ritual validator come from `supabase/migrations/20270123000100_health_daily_metrics.sql`. Applied to **Staging and Production** on December 18, 2026, from `c954ce8`; all 12 read-only schema checks passed on each. Production was explicitly approved by Stephanie before physical-iPhone acceptance because she chose to test through TestFlight during the Developer Mode security delay. The CLI link returned to Staging afterwards. On projects without the migration, totals stay on the phone only and Health-connected rituals cannot be saved.
- The web doesn't read Health totals yet; a Health-connected ritual shows only check-offs there until a web release adds it.

Staging verification: `supabase db query --linked --project-ref deazpeyomcwjplikbphl --file scripts/verify-hosted-apple-health.sql`. Native typecheck, 30 native/session tests and 4 Apple Health ritual tests passed. The migration SQL also passed in a rolled-back local transaction; normal local migration application was blocked by an unrelated missing local migration version (`20261204000100`), whose history was left unchanged. Physical-iPhone HealthKit acceptance and a new Muse Dev build remain pending.

## Beta log

| Tag | Commit | Version | EAS build | Notes |
|---|---|---|---|---|
| `muse-beta-1` | `28d2c04` | 0.1.0 (2) | `676c3f9b-e804-4fea-b09b-ed0e9a8ac5ce` | 2026-12-18. First TestFlight beta, Production data, channel `beta`, runtime `0.1.0`. App Store Connect app `6849423537` (store name got an automatic suffix because "Muse" is taken; the home-screen name is Muse). |
| — | `a1a7649` | 0.2.0 (3) | `c73e7eed-1223-4eb9-82e9-b4d3e65e8bd6` | 2026-12-18. Built successfully and uploaded to App Store Connect (submission `23de672b-b5c0-4da1-aaa4-09d88b29d9e1`); Rejected during Apple processing with ITMS-90683 (missing `NSHealthUpdateUsageDescription`); not available in TestFlight. Approved fox icon and read-only Apple Health; both database environments verified. Device acceptance pending; no source push or public App Store release. |
| — | `1f16649` | 0.3.0 (4), over the air | update group `74ebeca7-71f6-4c7f-83e2-4e884e7de7fd` | 2026-12-30. The Year Ahead, the Spaces library and Life Atlas, published with Stephanie's approval alongside Production PR #290. |
| — | `f0507c2` | 0.3.0 (4), over the air | update group `49721e89-9ecb-4aee-b523-e52c962a6683` | 2026-12-30. Shared containers, plain lifted cards, Level 10 colours and compact Day Pulse, published with Stephanie's approval alongside Production PR #291. The same commit is on Muse Dev (`b1c9cf91-4fc1-4423-820a-2be72b811a6b`). |
| — | `23d30aa` | 0.3.0 (4), over the air | update group `7e4c7162-f8f9-4eb0-ab3f-4d43f802b5dc` | 2026-12-31. Homepage card background on every card, one tab size, compact Journal History and Insights, themes across your words, published with Stephanie's approval alongside Production PR #292. The same commit is on Muse Dev (`344dc968-230d-4bb2-8690-beadd6b17640`). |

## Reading widget / Live Activity — prepared, not submitted

Version 0.3.0 adds the SDK 58 native Reading widget and Live Activity; see [NATIVE_READING_SURFACES](NATIVE_READING_SURFACES.md). No cloud build credit or TestFlight submission was used for this feature. Build and Submit are separate scripts. Stephanie must approve a cloud build first; physical iPhone/signing checks remain pending.

## Next native build (planned midweek, after Dec 20 2026)

Everything below needs a new binary (one Dev + one Beta build); none of it can go over the air.

- **Goodreads / CSV library import.** Needs the `expo-document-picker` native module. It also needs a small
  Production web change: `/api/books/import-metadata` only accepts browser cookies today, so it must accept the
  app's bearer token the way book search does. That web change needs Stephanie's approval before deploying.
  (Library **export** already works in the app.)
- **Background Apple Health reading** (so Muse is current before it's opened).
- **Widget fonts in Muse Dev** (the Beta already has them).
- Not build items, but noted from the Dec 20 modal audit: the reading timer's after-session check-in is a
  small pop-up where Production shows it inside the timer card; Money, Planner task, Meals and Routines editors
  are compact pop-ups where Production uses full-height drawers.
