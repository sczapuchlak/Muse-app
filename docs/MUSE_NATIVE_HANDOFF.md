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
| Foundation | ✅ | Router, tabs, safe areas, keyboard avoidance, gesture root, fonts (Fraunces + Plus Jakarta Sans), splash, Keychain sessions, error/loading/empty states, not-found |
| Design system | ✅ | `Screen`, `Section`, `Sheet` (iOS page sheet), `DateStepper`, `Card` (solid surface + gradient edge, card inks), `Atmosphere` (theme blooms + stars), `Text`, `Icon`/`IconTile`, `Button`, `IconButton`, `Chip`, `Segmented`, `Field`, `Check`, `Progress`, `Stepper`, `Row`, `DateField`, `TimeField`, `SaveStatus` |
| Sign in | ✅ | Email code (`features/auth/SignIn.tsx`) |
| Today | ✅ | `features/today/TodayScreen.tsx`: priorities (add / complete / remove; linked tasks; past-day rules from `components/PrioritiesCard.tsx`), intention, the day's tasks + events, rituals for the day, water quick-adds |
| Planner | ✅ | `features/planner/`: Day / Week / Task List; add task or event; task details (title, planned/due date, time, estimate, workspace, tags, subtasks, notes, timer, delete / skip occurrence); event details (one-off events editable) |
| Rituals | ✅ | `features/rituals/RitualsScreen.tsx`: week strip, groups with week dots, one-tap logging, ritual details (log any day, 5-week history, streak, pause / resume / archive / restore / delete), create/edit manual rituals with the web editor's defaults |
| Wellness | ✅ | `features/wellness/WellnessScreen.tsx`: water (quick adds, set total, goal), movement (plan, complete, outcomes via long-press), meals by slot (+ saved meals), grocery list |
| Journal | ✅ | `features/journal/`: virtualized archive with search / journal / favorite filters; read entries; write new entries (messages with device ids, draft autosave, finish, favorite, delete) |
| Money | ✅ | `features/money/MoneyScreen.tsx`: current paycheck plan, month spending by category, coming up (mark bill paid), spending by month + search, cards, add / edit / delete transactions |
| Books | ✅ | `features/books/BooksScreen.tsx`: year goal, currently reading, recently finished, library (status filters, search), book details + sessions, log reading through `saveReadingPlan` |
| Mindspace | ✅ notes | `features/mindspace/MindspaceScreen.tsx`: tiles, search, views, pinned tags; plain-note editing, checklist toggles, color, pin, archive, trash |
| More / Settings / Appearance | ✅ | All 14 themes; sign out; unported destinations open Muse Web |
| Health core | ✅ | Pure TS + tests; no native adapter yet |

## Functional status

Legend: Not started · UI only · Data connected · CRUD verified · Native tested · Complete. "CRUD verified" needs a signed-in run against Staging; **nothing has been run on a device or simulator yet**, so nothing is past **Data connected**.

| Feature | Status |
|---|---|
| Auth (email code) | Data connected |
| Today / Daily Edit (priorities, intention, plan, rituals, water) | Data connected |
| Planner tasks/events (Day, Week, Task List, details) | Data connected |
| Planner Intentions / Reflections, Agenda month, Future Log | Not started (open web) |
| Rituals (log, history, lifecycle, create/edit) | Data connected |
| Routines & timers | Not started |
| Wellness: water, movement, meals, grocery | Data connected |
| Wellness: mood check-ins, goals, meal plan week, nutrition | Not started |
| Journal (archive, read, write, finish) | Data connected |
| Journal AI companion, analysis, tags, memories, reviews, import | Not started (server route needs native auth) |
| Books (dashboard, library, details, log reading) | Data connected |
| Books: add book, finish/reread, timer, reading plan, atlas, series, share | Not started |
| Money (overview, spending, cards, transactions) | Data connected |
| Money: paychecks/plans editing, recurring, categories, Debt Lab, No-Spend | Not started |
| Mindspace notes | Data connected |
| Mindspace Sticky Board (constellations), Spaces (lists) | Not started (open web) |
| Envision (Life Atlas, Inner Compass, Chapters, Experiences, Visions) | Not started (open web) |
| Insights | Not started (open web) |
| Whimsy (Astrology, Tarot, Dreams), Stream, Profile | Not started (open web) |
| Appearance (themes) | UI only (device-local, like web) |
| Settings | Data connected (read-only profile) |
| Apple Health | Core logic + mock adapter tested; native adapter not started |

## Shared modules

Reused unchanged from the web: `lib/data/{planner,planner-store,rituals,rituals-store,wellness,wellness-store,money,money-store,notes,notes-store,daily,daily-store,daily-projections}.ts`, `lib/{planner,planner-occurrences,recurrence,agenda,dates,rituals,water,wellness,nourish,movement-status,money,money-reconcile,recurring,notes,mindspace,navigation,module-visibility,appearance-values}.ts`, `lib/journal/{persistence,model}.ts`, `lib/whimsy/{persistence,reading-stats,models}.ts`, `lib/books/{status,completion,finish}.ts`, `lib/database.types.ts`. Generated from web sources: themes, icons.

## Remaining gaps

- Planner: per-occurrence scope editing for repeating events/tasks ("this / following / all"), recurrence editor, groups, drag reordering, Intentions + Reflections tabs, Agenda month / Future Log, Google Calendar events (read-only on web).
- Today: Day in Three, mood check-ins, energy/stress, Daily Edit arrangement (hide/order), celebrations.
- Rituals connected to other modules show saved entries only; the web derives connected values (water etc.) in `lib/ritual-connections.ts` — port that projection.
- Passkey and Google sign-in (need Associated Domains / native Google SDK — Apple Developer account).
- Module visibility is the web's static list; per-person visibility doesn't exist yet on either platform.
- **Journal AI on iPhone needs an approved auth change.** `/api/journal/ai` authenticates with the browser's cookie session and checks a trusted origin. To call it from native, the route must also accept `Authorization: Bearer <access token>` (verified with `supabase.auth.getUser(token)`) for requests without an Origin. That changes an auth policy, so it needs Stephanie's approval first. Native finishes entries with analysis `skipped`; they can be analysed from the web.
- Books' native list reads every Whimsy kind via `readWhimsy` (tarot, dreams… too). Fine for now; a books-only read (`read_whimsy_page` for books/sessions/goals) would be lighter.
- Rituals/Wellness/Money editors cover the common fields only; the web keeps the full editors (connections, categories legend, splits, plan matching, bill links, recurring).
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
| 2026-12-06 | Root `npx tsc --noEmit` (web) after the native excludes | Pass |
| 2026-12-06 | Root `npx eslint` (web) | 62 problems (1 error, 61 warnings) — identical on `main` without these changes (pre-existing error in a scripts file) |
| 2026-12-06 (end of session) | native `tsc` · `npm test` · iOS export · web `tsc` | 0 errors · 8/8 pass · Hermes bundle 5.6 MB · 0 errors |

Not run: any device/simulator session, signed-in CRUD against Staging, `next build` (only `tsc` + eslint were run for the web).

## Known issues

- No simulator on this Mac, so nothing is visually verified. First device run may surface layout issues.
- `TimeField`/`DateField` use the iOS compact picker; Android isn't a target.
- `Atmosphere` uses SVG radial gradients across the full screen; check scroll performance on device.

## Next actions

1. **First device run (highest priority).** On a Mac with Xcode or a real iPhone with Expo Go: `cd native && npm install && npx expo start`. Sign in with an invited Staging account. For each "Data connected" row above, create → edit → delete on iPhone and confirm it on Staging web (and the reverse). Then mark rows "CRUD verified". Fix layout issues found (`Atmosphere` performance, compact pickers, Dynamic Type at large sizes).
2. **Routines & timers** (`lib/routines/*`; web `components/rituals/routines*`) → `native/src/features/rituals/routines/`. Preserve step types, saved sessions and history.
3. **Today:** mood check-ins (`DailyStore` jobs `morning`/`evening`, `lib/mood.ts`), Day in Three, energy/stress (`daily.patch`).
4. **Planner:** Intentions + Reflections tabs (`lib/intentions`, `lib/reflections`), repeat scope picker for repeating events/tasks (`lib/recurrence.ts` `EditScope`, web `components/planner/EventEditor.tsx`).
5. **Insights, Envision, Mindspace Sticky Board/Spaces** — read-first native views over the same stores.
6. **Journal AI** — after approval, add Bearer-token support to `/api/journal/ai` (web change, staging first), then a native client in `native/src/features/journal/ai.ts`.
7. **HealthKit** — after Apple Developer enrollment: steps 1–5 under HealthKit above.
8. Release: `eas build --profile development` for a dev client; TestFlight later. Never point a build at Production without approval.
