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
- **Real-device preview (Expo Go, no Apple Developer account needed):** `cd native && npm run device` (= `expo start --tunnel --go`), scan the QR with the iPhone camera, open in Expo Go (signed in as `sczapuchlak`). `app.json` uses `runtimeVersion: {policy: sdkVersion}` so the manifest is `exposdk:58.0.0` (required by Expo Go). `npx expo-doctor`: 20/20. Every dependency ships in Expo Go.
- `EXPO_PUBLIC_MUSE_WEB_URL` (Staging web origin) is used for Journal AI.
- This Mac has **no Xcode** (Command Line Tools only), so no simulator here. Use Expo Go / a dev build on a real iPhone, or a Mac with Xcode.
- Supabase Auth: the email template must include the 6-digit `{{ .Token }}` (it does — the web uses codes). No redirect URLs are needed for the code flow.

## Implemented

Everything below talks to the same Supabase tables/RPCs as Muse Web. Ports of browser-bound web stores are marked "port" and must be kept in step with their web file.

| Area | Native files | What works |
|---|---|---|
| Foundation & design system | `src/app/_layout.tsx`, `src/components/*`, `src/theme/*` | Router, tabs, safe areas, keyboard, fonts, splash, Keychain sessions, 14 generated themes with card inks, generated icons, `Screen/Section/Sheet/Card/Field/Chip/Segmented/Check/Progress/Stepper/Row/DateField/TimeField/DraggableList` |
| Sign in | `features/auth/SignIn.tsx` | Invite-only email code |
| Today | `features/today/TodayScreen.tsx` | Priorities + intention, day plan, rituals, water, mood link |
| Planner | `features/planner/*` | Day/Week/Month/Task List, add task/event, task details (dates, time, estimate, workspace, tags, subtasks, notes, timer, delete/skip), event details |
| Intentions & Reflections | `features/planner/PagesScreen.tsx` | Pages per period from the web's templates/layouts; writing, theme, lists, priorities, highlights, memories, music, books, watching, favorites, guided entries; add/remove sections; complete; clear |
| Rituals | `features/rituals/RitualsScreen.tsx` | Week strip, groups, logging, details/history/streak, lifecycle, create/edit |
| Routines & timers | `features/routines/*` (store = port of `lib/routines/store.ts`) | Library with drag-to-reorder, quick timers (countdown/stopwatch/pomodoro), guided runner (ring, pause, skip, back, +1 min, auto-advance, haptics), summary (long-stretch check, Ritual marks, notes, save/discard/reopen), dock above tabs, drag-and-drop builder with typed steps (`parseStepLine`), step sheet, Ritual links, archive/delete, session history |
| Wellness | `features/wellness/WellnessScreen.tsx` | Water, movement (plan/complete/outcomes), meals by slot + saved meals, grocery list |
| Mood | `features/mood/MoodScreen.tsx` | Morning/evening check-ins (feelings by quadrant, influences ≤3 + create, reflection), energy/stress/overall, Day in Three, recent |
| Journal | `features/journal/*` | Archive with full-text search (`search_journal`), date/journal/favorite/tag filters; conversation with streamed companion replies via the web's AI route, opening greeting (greetOnNew), companion switching (bottom sheet), keyboard-aware composer, finish + analysis, details sheet (summary, tag add/remove with dismissal, favorite, delete) |
| Books | `features/books/*` | Dashboard, library (status/archived filters, search), details + sessions, log reading (`saveReadingPlan`), add/edit/finish via `editorReadFields`, archive, delete with sessions |
| Money | `features/money/*` | Overview, spending, cards, transactions CRUD; Manage tab: paychecks + plan rows, bills, recurring, cards, categories (all `moneyError`-validated) |
| Mindspace | `features/mindspace/*` (Spaces store = port of `components/lists/ListsStore.ts` reads + item writes) | Notes; Sticky Board (cards, checklists, tags, colors, pin, reminder date); Spaces (progress, sections, notes, check off incl. per-period events, add/delete items) |
| Envision | `features/envision/EnvisionScreen.tsx` | Aspirations (progress, status, updates, archive/delete), Bucket List (status), Inner Compass (add/edit/favorite/delete), Chapters & Experiences (CRUD) |
| Dreams | `features/whimsy/DreamsScreen.tsx` | Dream log: record/edit/delete with the web's record shape (keeps symbols/feelings) |
| Insights | `features/insights/InsightsScreen.tsx` | Day/week/month/year with `lib/insights/glance.ts`: ratings, feelings, Day in Three, priorities, rituals, water, movement, reading, spending, intentions |
| More / Settings / Appearance | `features/more/*` | Grouped destinations, sign out, all 14 themes |
| Apple Health | `src/health/*`, migration `20270123000100_health_daily_metrics.sql` (not applied) | Pure core + mock adapter (8 tests), backend writer; native adapter waits for Apple Developer |

## Functional status

Nothing has been exercised by a person on a device yet (Expo Go preview is ready; see Environment), so every row is **Data connected** at most; none is "CRUD verified".

| Feature | Status |
|---|---|
| Auth, Today, Planner, Intentions, Reflections, Rituals, Routines & timers, Wellness, Mood, Journal (non-AI), Books, Money, Mindspace (notes, board, spaces), Envision, Insights, Dreams, Settings | Data connected |
| Journal AI (replies, greeting, analysis) | Data connected in code; **blocked on Staging deploy** of the bearer-auth route change (commit 0d34e10) |
| Appearance | UI only (device-local, like web) |
| Apple Health | Core tested with mock adapter; schema prepared, not applied |
| Not ported (open Muse Web from More) | Astrology, Tarot, Dreams encyclopedia/symbols, Stream, Profile/Showcases, Vision Boards canvas, Life Atlas planner, Future Log, Journal settings/companion studio/import/memories/reviews, Books catalog search/series/timer/share, Money splits/Debt Lab/No-Spend, Spaces layout editing |

## Shared modules

Reused unchanged from the web: `lib/data/{planner,planner-store,rituals,rituals-store,wellness,wellness-store,money,money-store,notes,notes-store,daily,daily-store,daily-projections}.ts`, `lib/{planner,planner-occurrences,recurrence,agenda,dates,rituals,water,wellness,nourish,movement-status,money,money-reconcile,recurring,notes,mindspace,navigation,module-visibility,appearance-values}.ts`, `lib/journal/{persistence,model}.ts`, `lib/whimsy/{persistence,reading-stats,models}.ts`, `lib/books/{status,completion,finish}.ts`, `lib/database.types.ts`. Generated from web sources: themes, icons.

## Remaining gaps

- Planner: per-occurrence scope editing for repeating events/tasks ("this / following / all"), recurrence editor, groups, drag reordering, Intentions + Reflections tabs, Agenda month / Future Log, Google Calendar events (read-only on web).
- Today: Day in Three, mood check-ins, energy/stress, Daily Edit arrangement (hide/order), celebrations.
- Rituals connected to other modules show saved entries only; the web derives connected values (water etc.) in `lib/ritual-connections.ts` — port that projection.
- Passkey and Google sign-in (need Associated Domains / native Google SDK — Apple Developer account).
- Module visibility is the web's static list; per-person visibility doesn't exist yet on either platform.
- **Journal AI auth (done, approved 2026-12-06):** `/api/journal/ai` also accepts `Authorization: Bearer <Supabase access token>`, verified with Supabase Auth on every request (`lib/auth/http.ts` `apiAuth`). Cookie requests keep the same-origin check; no CORS headers. The AI itself (model, prompts, retrieval, parameters, analysis, tagging) is untouched — the route diff is 7 auth lines. It reaches iPhone only after Staging web is redeployed with this commit.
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
| 2026-12-06 (session 1 end) | native `tsc` · `npm test` · iOS export · web `tsc` | 0 errors · 8/8 pass · Hermes bundle 5.6 MB · 0 errors |

| 2026-12-07 | native tsc · npm test · iOS export · expo-doctor · web tsc · eslint (changed web files) | 0 errors · 8/8 · Hermes 6.2 MB · 20/20 · 0 errors · clean |
| 2026-12-07 | Health migration in a disposable Postgres (supabase/postgres 17) | owner insert/update ok, wrong unit rejected, cross-user insert blocked, other user sees 0, anon denied |
| 2026-12-07 | Expo Go tunnel manifest + iOS dev bundle over the tunnel | exposdk:58.0.0, bundle 200 (≈12 MB) |

Not run: any device/simulator session, signed-in CRUD against Staging, `next build` (only `tsc` + eslint were run for the web).

## Known issues

- No simulator on this Mac, so nothing is visually verified. First device run may surface layout issues.
- `TimeField`/`DateField` use the iOS compact picker; Android isn't a target.
- `Atmosphere` uses SVG radial gradients across the full screen; check scroll performance on device.

## Next actions

1. **Staging deploy for Journal AI**: deploy `feat/native-ios` web changes to the `muse-staging` Vercel project following AGENTS.md (check the currently deployed commit for unmerged work first). Then in Expo Go: greeting, multi-turn replies, finish → summary/tags appear, reopen.
2. **Hands-on pass in Expo Go** (`npm run device`): walk every Data-connected row, create → edit → delete on iPhone and confirm on Staging web and back. Mark rows "CRUD verified"; fix layout issues (Dynamic Type, long titles, dark themes).
3. **Apply the Health migration to Staging** when approved (`(sleep 20; echo staging) | npm run db:push:staging` — check pending migrations first), then build the HealthKit adapter after Apple Developer enrollment (HealthKit section).
4. Port next: Agenda month + repeat-scope editing; Journal settings (greetOnNew, analysisAuto) and memories; Books catalog search (needs the `/api/books/*` routes to accept bearer auth like Journal); Vision Boards (read-only viewer first); Astrology/Tarot/Dreams.
5. Keep ports in step: `features/routines/store.ts` ↔ `lib/routines/store.ts`, `features/mindspace/SpacesScreen.tsx` ↔ `components/lists/ListsStore.ts`, `features/journal/data.ts` selectors ↔ `components/journal/useJournal.tsx`.
