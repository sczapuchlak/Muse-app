# Muse Native (iOS) — Handoff

The durable progress record for the Expo / React Native iPhone app. Read this first, then continue from **Next actions**. Update it after every milestone.

Branch: `feat/native-ios` (from `main` 464d6e77). Not pushed, no PR yet.

## Architecture

- **Additive app in `native/`.** Muse Web (Next.js, repo root) is unchanged. The only root edits keep the web toolchain away from `native/`: `tsconfig.json` excludes `native`, `eslint.config.mjs` ignores `native/**`, `.vercelignore` skips `native/`. No web CSS, component, route or config changed.
- **One backend.** Native uses the same Supabase project per environment, the same RLS, the same RPCs. Public URL + publishable key only; no secret key ever goes in the app.
- **Shared code, not copies.** `native/metro.config.js` watches `../lib` and resolves:
  - `@/x` → repo root (`@/lib/...`), exactly like the web's alias;
  - `@native/x` → `native/src/x`;
  - every bare package import from `../lib` resolves from `native/node_modules`, so there is one React and one supabase-js.
  The web's stores (`lib/data/*-store.ts`) and reducers (`lib/planner.ts`, `lib/rituals.ts`, `lib/wellness.ts`, `lib/money.ts`, `lib/notes.ts`) run **unchanged** on iPhone. They already handle revisions (conflicts → `40001`), command ids (retries never duplicate), batching and optimistic state. Native adds only presentation.
- **Lazy per-module stores** (`native/src/data/stores.ts`): each module's store is created the first time a screen asks for it; Today doesn't wait on Money. `useModule(stores.x)` subscribes via `useSyncExternalStore`, loads on first use and re-reads when the app returns to the foreground (that's how web edits show up on the phone). Planner ↔ Daily refresh each other exactly as `components/PlannerStore.tsx` does.
- **Profile** is the same `profiles` row the web layout reads (`first_name`, `time_zone`). "Today" is computed in the profile's time zone (`lib/dates.todayInTimeZone`), like the web.
- **Polyfills** (`native/src/lib/polyfills.ts`): `crypto.randomUUID` (expo-crypto; every command id), `Intl.Segmenter` (emoji validation in `lib/data/daily.ts`), URL.
- **Themes are generated, not forked.** `npm run themes` parses `app/themes.css` + `lib/themes.ts` into `native/src/theme/themes.generated.ts` (14 official themes, card inks `--tone-card-*`, card border gradient). Re-run after any `themes.css` edit. Theme Lab experiments are excluded.
- **Icons are generated** from `components/MuseIcon.tsx` (`npm run icons`) — same glyphs; `IconTile` is the "gradient tile + white glyph" style.
- **Card ink.** Inside a `Card`, `useInk()` switches text/icons/controls to the card's inks (Midnight Ballerina has cream cards on a dark page). Always use `Text`/`Icon`/controls from `native/src/components` rather than raw colors.
- **Native density** (`native/src/theme/tokens.ts`): its own compact spacing/type scale. Never imported by the web.
- **Navigation**: Expo Router. Tabs = Today · Planner · Journal · More (the web's `mobilePrimaryIds` + More). JS tab bar (not native tabs) so module visibility can drive it. More lists the web's destinations from `lib/navigation.ts` minus hidden modules (`lib/module-visibility.ts`); unported ones open Muse Web.
- **Auth**: invite-only email code (`signInWithOtp` with `shouldCreateUser: false`, then `verifyOtp`), same policy as `/auth/link` + `/auth/verify`. Session in the Keychain via `expo-secure-store`, chunked (`native/src/lib/secureStorage.ts`, pattern from the Riot Club app). PKCE flow. Auto-refresh only while foregrounded.

### Classification of the existing code

| Kind | Examples | Native use |
|---|---|---|
| Directly reusable | `lib/data/*` stores + RPC wrappers, reducers in `lib/planner.ts` `lib/rituals.ts` `lib/wellness.ts` `lib/money*.ts` `lib/notes.ts`, `lib/recurrence.ts`, `lib/planner-occurrences.ts`, `lib/agenda.ts`, `lib/dates.ts`, `lib/water.ts`, `lib/navigation.ts` (data only) | Imported as-is |
| Reusable with small adapters | anything using `crypto.randomUUID`, `Intl.Segmenter` (polyfilled); `lib/theme-preference.ts` (localStorage → AsyncStorage, same key `muse.theme`) | Polyfill / thin wrapper |
| Web-only presentation | everything in `components/` and `app/**/*.css` | Rebuilt natively in `native/src/features` |
| Server-only | `lib/journal/server/*`, `lib/google/*`, `lib/auth/*` route logic, `lib/supabase/admin.ts`, AI providers, Google Books key | Stays on the server; native must call web API routes (see Journal) |
| Needs native integration | Apple Health, passkeys, Google/Apple sign-in, share sheet, notifications | See HealthKit and Remaining gaps |

## Environment

- Expo SDK 58, React Native 0.88, React 19.3 (same React as the web), TypeScript 6.
- EAS project **`@sczapuchlak/muse`**, id `a46c1846-8704-4427-ae45-7eb4aa37dbea`, owned by the personal `sczapuchlak` account (separate from Riot Club's `riot-club` / `7c51aa7d…`). `eas.json` profiles: `development` (dev client, staging), `staging`, `production`.
- `native/.env.local` (gitignored) — copy `.env.example`:
  - `EXPO_PUBLIC_MUSE_ENV=staging`
  - `EXPO_PUBLIC_SUPABASE_URL=https://deazpeyomcwjplikbphl.supabase.co` (Staging)
  - `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_…` (Staging's public key; same value Staging web serves to browsers)
  - Production uses its own URL/key; build with `EXPO_PUBLIC_MUSE_ENV=production`. Bundle ids: `life.hellomuse.app` (prod), `life.hellomuse.app.staging`.
- Commands (from `native/`): `npm install`, `npm start` (Expo), `npm run typecheck`, `npm test`, `npm run themes`, `npm run icons`, `npx expo export --platform ios --output-dir <tmp>` (real Hermes bundle; proves every import resolves).
- This Mac has **no Xcode** (Command Line Tools only), so no simulator here. Use Expo Go / a dev build on a real iPhone, or a Mac with Xcode.
- Supabase Auth: the email template must include the 6-digit `{{ .Token }}` (it does — the web uses codes). No redirect URLs are needed for the code flow.

## Implemented

| Area | Native | Notes |
|---|---|---|
| Foundation | ✅ | Router, tabs, safe areas, keyboard avoidance, gesture root, fonts (Fraunces + Plus Jakarta Sans), splash, Keychain sessions, error/loading/empty states |
| Design system | ✅ | `Screen`, `Section`, `Sheet` (iOS page sheet), `DateStepper`, `Card` (solid surface + gradient edge), `Atmosphere` (theme blooms + stars), `Text`, `Icon`/`IconTile`, `Button`, `IconButton`, `Chip`, `Segmented`, `Field`, `Check`, `Progress`, `Stepper`, `Row`, `DateField`, `TimeField`, `SaveStatus` |
| Sign in | ✅ | Email code |
| Today | ✅ | Priorities (add/complete/remove; linked tasks; historical day rules), intention, day plan, rituals for the day, water quick-adds |
| Planner | ✅ | Day / Week / Task List; add task or event; task details (title, planned/due date, time, estimate, workspace, tags, subtasks, notes, timer, delete/skip occurrence); event details (one-off events editable) |
| More / Settings / Appearance | ✅ | All 14 themes; sign out |
| Health core | ✅ | Pure TS + tests; no native adapter yet |

## Functional status

Legend: Not started · UI only · Data connected · CRUD verified · Native tested · Complete. "CRUD verified" needs a signed-in run against Staging; nothing has been run on a device yet, so nothing is past **Data connected**.

| Feature | Status |
|---|---|
| Auth (email code) | Data connected |
| Today / Daily Edit (priorities, intention, plan, rituals, water) | Data connected |
| Planner tasks/events (Day, Week, Task List, details) | Data connected |
| Planner Intentions / Reflections | Not started |
| Rituals | see below |
| Routines & timers | Not started |
| Wellness (water, movement, meals, grocery, mood, goals) | see below |
| Journal | Not started |
| Books | Not started |
| Money | Not started |
| Mindspace (Sticky Board, Spaces) | Not started |
| Envision (Life Atlas, Inner Compass, Chapters, Experiences) | Not started |
| Insights | Not started |
| Appearance (themes) | UI only (device-local, like web) |
| Settings | Data connected (read-only profile) |
| Apple Health | Core logic + mock adapter tested; native adapter not started |

## Shared modules

Reused unchanged from the web: `lib/data/{planner,planner-store,rituals,rituals-store,wellness,wellness-store,money,money-store,notes,notes-store,daily,daily-store,daily-projections}.ts`, `lib/{planner,planner-occurrences,recurrence,agenda,dates,rituals,water,wellness,navigation,module-visibility,appearance-values}.ts`, `lib/database.types.ts`. Generated from web sources: themes, icons.

## Remaining gaps

- Planner: per-occurrence scope editing for repeating events/tasks ("this / following / all"), recurrence editor, groups, drag reordering, Intentions + Reflections tabs, Agenda month / Future Log, Google Calendar events (read-only on web).
- Today: Day in Three, mood check-ins, energy/stress, Daily Edit arrangement (hide/order), celebrations.
- Rituals connected to other modules show saved entries only; the web derives connected values (water etc.) in `lib/ritual-connections.ts` — port that projection.
- Passkey and Google sign-in (need Associated Domains / native Google SDK — Apple Developer account).
- Module visibility is the web's static list; per-person visibility doesn't exist yet on either platform.
- Onboarding: native doesn't run `/welcome`; a brand-new invited account should finish setup on the web first (`lib/onboarding.needsOnboarding`).

## HealthKit

Implemented (`native/src/health/`, tests in `native/tests/health.test.ts`):
- `types.ts`: metrics (steps, workouts, water, sleep, mindful, active energy, exercise minutes), canonical units, `HealthAdapter` interface (availability, authorization, anchored reads with deletions, tagged water writes, deletes).
- `normalize.ts`: unit conversion (rejects unknown units), local-date bucketing in the profile time zone (sleep counts on the wake day), `SampleLedger` (UUID dedupe, edits replace, deletes remove), daily aggregates that exclude Muse-written water.
- `water.ts`: two-way water without loops: export only Muse's own logging (total − imported) as tagged samples, deleting newest-first on decrease; import only other apps' change since last time.
- `rituals.ts`: opt-in rules ("≥ 10,000 steps"); no data never completes; manual entries always win.
- `mockAdapter.ts`: in-memory adapter (anchors, deletions, revoked read = empty, tagged writes).

Outstanding (needs Apple Developer enrollment):
1. Add a HealthKit config plugin/library (e.g. `@kingstinct/react-native-healthkit`), the HealthKit capability + `NSHealthShareUsageDescription` / `NSHealthUpdateUsageDescription`, then a dev build (`eas build --profile development`). Expo Go can't use HealthKit.
2. Implement `HealthAdapter` over it: steps via statistics collection (cumulative sum, merges iPhone + Watch), water/mindful/sleep/workouts via anchored object queries, water writes with `HKMetadataKeySyncIdentifier = muse:<id>` + version.
3. Device-side ledger persistence (anchors, `WaterDayLedger`s) in AsyncStorage per user.
4. **Backend (needs approval, staging first):** a `health_daily_metrics` table (user_id, local_date, metric, value, unit, sources, synced_at; RLS owner-only) holding aggregates only — never raw samples. Plus optional `ritual` health rules stored with the ritual connection. Not created.
5. Settings → Apple Health screen: per-metric toggles, water direction toggles, revoke guidance (iOS Settings → Health → Muse).

## Tests

| Date | Command | Result |
|---|---|---|
| 2026-12-06 | `npx tsc --noEmit` (native) | Pass, 0 errors (includes every shared `../lib` file native imports) |
| 2026-12-06 | `npm test` (native) | 8/8 pass (health core) |
| 2026-12-06 | `npx expo export --platform ios` | Pass: Hermes bundle builds (5.3 MB) |
| 2026-12-06 | Staging auth settings endpoint with the public key | HTTP 200 |

Not run: any device/simulator session, signed-in CRUD against Staging, web build/lint after the root `tsconfig`/eslint excludes (see Next actions).

## Known issues

- No simulator on this Mac, so nothing is visually verified. First device run may surface layout issues.
- `TimeField`/`DateField` use the iOS compact picker; Android isn't a target.
- `Atmosphere` uses SVG radial gradients across the full screen; check scroll performance on device.

## Next actions

1. On a Mac with Xcode or a real iPhone: `cd native && npm install && npx expo start`, sign in with an invited Staging account, and verify Today/Planner CRUD round-trips to Muse Web (Staging).
2. Rituals screen (`native/src/features/rituals/`), Wellness screen (`native/src/features/wellness/`), then Journal, Books, Money, Mindspace, Envision, Insights.
3. Confirm web unaffected: `npm run lint` and `npm run build` at the repo root.
