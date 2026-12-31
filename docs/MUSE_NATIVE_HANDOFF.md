# Muse Native — recovery handoff


## Phone cards, tabs and Back (December 31, 2026, Stephanie)

- **Every card wears the Daily Edit card's background:** its colour (`sheetGround`), soft light in the top corners and the stars. It is one component, `components/CardSky.tsx`, placed first inside a card. iPhone only; the website's cards stay plain. What sits on a card gets no stars (`CardSkyInside`), and a card with its owner's own colour keeps it.
- **One tab size on every page** (`ModuleNav`), larger than the controls below it.
- **Back** returns to the section you came from before it leaves the page (`components/useTabBack.ts`): Dreamscapes, Tarot, The Cosmos, Fortunes, Money. Life Atlas has its own trail.
- **Cards under a top panel** reach the panel's edges (`panelBleed`): Rituals, Routines.
- **Dream Decoder** uses the Diary's own dream card.
- **Level 10's constellation** has a phone layout of its own, so no star or name is cut off.

## Containers and cards — December 30, 2026 (latest)

Published to Muse Dev and Muse Beta from `f0507c2`, alongside Production PR #291. Checked with sample data in a browser at 375 and 390 points; **not yet on a physical iPhone**.

- **One container colour:** `sheetGround()` in `theme/ThemeProvider.tsx`. `MuseSheet` wears it, and so do the loose cards of Daily Edit, Planner and Rituals (`Screen` `loose`). Only the main container has stars.
- **Cards inside a container** are plain, one quiet border, with `theme.lift` as the shadow (always dark, never a pale glow). Code that draws cards inside a sheet must read `useSheetTheme()`, not the page theme. Journal keeps its own look (`plain={false}`, `richCards`).
- **Windows and menus** use the page's own theme (`theme.page`).

## Life Atlas, The Year Ahead and Spaces polish — December 30, 2026

Published to Muse Dev only. Checked with sample data in a browser at 320 to 430 points wide and in light, dark and Astral themes; **not yet on a physical iPhone**. Muse Beta and Production wait for Stephanie's go-ahead, and need the three December 26 to 28 migrations (see FEATURE_SPEC) first. This replaces the Envision navigation notes in the sections below.

- **Life Atlas** (`features/envision/`): four tabs, `overview/Overview`, `overview/Story`. Intentions and Reflections open inside it (`features/planner/pages/growth`, `records`). Back returns to where you were, and saves first.
- **Spaces** (`features/mindspace/`): `SpaceHead` (header, view switch, display options, `skyGlow`), `SpaceCollection`, `SpaceConnect`, folders in their own row, `page_tiles` in settings.
- **Header spacing:** `header` in `theme/tokens.ts`, applied by `Screen`.
- **Check on a real iPhone:** adding a photo to a reflection that hasn't been saved yet, typing in the writing screens, and swiping back.

## Spaces and Envision refinements — December 30, 2026

From Stephanie's hands-on test of Muse Dev. Implemented on `feat/native-reading-surfaces`, checked in sample mode at 320 and 390 points wide; not yet on a physical iPhone. No migration, no change to saved data. Muse Beta waits for her go-ahead.

- **Loose cards stand alone.** `SpaceDetail` `rootTiles()` draws each block outside a section as its own tile, as the web's `RootTiles` does. The old "Unsorted" box was only how the app drew them.
- **One Cards choice** in + Add and in Add content. `SpaceCardLibrary` is the whole window (My Cards, Favorites, Recent, starter cards) and keeps one size on every tab.
- **Envision nav** is the standard one-row `ModuleNav`; the My Vision / My Growth headings are gone in the app (the web still shows them).
- **Life Atlas toolbar:** Search, Level 10, and an icon-only filter holding Year, Status and Due. It opens on the calendar year; a chosen year lasts until the app restarts.
- **Level 10 Insights** (`Level10Insights`, maths in `lib/reflections/level10.ts`): week, month, quarter, year to date, each area, and history by year. Reads `life_ratings` only. The web has the earlier version without quarters, history or past years.
- **Back inside Envision** (`trail.ts`, `openEnvision.ts`): sections share one route, so Envision keeps its own way back. Links between sections must use `openEnvision` (or `go`), never `router.push`. Tests: `tests/native-envision-back.test.mjs`.

## Spaces 2.0 and Envision on iPhone — December 30, 2026

Branch `feat/native-reading-surfaces`. Implemented and checked in sample mode in a browser; **not yet checked on a physical iPhone**. Published to Muse Dev only. Muse Beta has the earlier Spaces safety fix, not this work; that needs Stephanie's go-ahead.

- **Destinations:** Spaces (`/spaces`) and Sticky Notes (`/mindspace/board`) are separate, as on the web. Old `/mindspace/spaces` and `/mindspace/space/[id]` links redirect.
- **Spaces** (`native/src/features/mindspace/`): folders (`SpaceFolders`), pages and subpages (`SpacePages`), page looks and scenes (`SpaceLook`), widgets, Project Board and mirrors (`SpaceWidgets`), section/page templates (`SpaceTemplates`), card templates with field editing (`SpaceTemplateManager`), starter cards (`SpaceCardLibrary`), tile headers (`SpaceTile`), card body parts (`SpaceCardParts`), read-only share links (`SpaceShare`).
- **Notes** (`NoteDocument`, `NoteTableEditor`, `document.ts`): the web toolbar, H1–H3, theme colours, highlights, links, undo, and tables edited one cell at a time. `tests/native-note-editing.test.mjs` checks the result against the web editor's own schema. Merged cells can be written in, but their rows and columns can only be changed on the web.
- **Envision:** Level 10 Insights; Intentions and Reflections moved out of Planner.
- **Deliberate differences:** share links open the iOS share sheet (copying needs a clipboard module, so a new build). Side-by-side tiles stack, exactly as the web does at phone width. The browser preview shows plain text inside note fields; an iPhone draws the formatting.
- **Check on a real iPhone:** typing in formatted notes (cursor position after Return and after applying a style), VoiceOver through a board, and one share link.

## Native React Native rebuild — December 7, 2026 (current direction)

Stephanie's final directive supersedes the "hybrid only / compactness only" instructions below: the finished app must render Muse natively in React Native, using the recovered WebView experience as the **visual reference**, not the renderer. Same design, slightly tighter spacing; no redesign.

### Production parity correction — December 7 (latest instruction)

Production, not a newer Web branch or the existing native screens, is the visual authority. Read-only Vercel inspection of `hellomuse.life` identified deployment `dpl_4yTuTBZH5VBynT3pGSUbBR9BfCuZ`, project `muse-production`, commit `464d6e7734618e6c169894aa73c8bfec10cb8418`. Assigned Web components/styles match that revision; only the two server API routes differ. No deployment was changed.

- Native typography now uses converted Production font assets, with the documented Fraunces SOFT=100/WONK=0 and role weights. Four original Latin font files were verified byte-for-byte against live Production; provenance and licenses are in `native/assets/fonts/`. Static role instances preserve exact weights/axes at their recorded optical sizes; unlike Web automatic optical sizing, other point sizes and Dynamic Type do not yet choose a new optical instance. Physical iPhone rasterization remains unverified.
- Implemented source-based corrections include the module header, segmented pills, Bookshelf's original panes/paged cards/finished badge/gradient numbers, Mindspace scenes/information shapes, and Wellness's original monthly columns/legend. These are incremental corrections, **not a claim that every assigned page has achieved visual parity**. Bookshelf has a local static Production JSX/CSS reference at 390px, matched theme/data/mode, compared with React Native Web. Full iPhone/device and all-screen/all-theme comparisons remain open.
- Expo development has a persistent **Switch** bar: populated samples, empty samples, or account data. Switching reloads the app so stores cannot cross datasets; sample edits reset. Data is local, uses existing stores/persistence shapes, and never seeds hosted Staging or Production. Release builds ignore this switch. Cloud/AI/account operations are explicitly unavailable in samples; unported Web-only sections are not made native by adding records.
- Sample coverage includes current native Daily/Mood, Planner, Rituals, Routines/history, Wellness/meals/ideas/groceries/steps/nutrition, Money, Sticky Board/Spaces/templates/archive, Books/reading history, Journal archive, Dreams, Envision, Intentions, Reflections and Insights. Configuration/Appearance retain their actual controls. Do not describe unimplemented native editors or live integrations as completed.

See the [Codex increment](MUSE_CODEX_NATIVE_HANDOFF.md#production-reference-and-expo-samples--december-7-2026) for checks. Existing Expo Go port 8127/session is preserved. The three original dirty files remain untouched; no reset, merge, push, schema change or hosted-data write.

### Latest Codex wrap-up — December 7

See [Codex native handoff](MUSE_CODEX_NATIVE_HANDOFF.md#native-wrap-up-increment--december-7-2026) for current implemented coverage, file ownership, verification and outstanding parity gaps. This increment adds native Mindspace Notes/Spaces/Board workflows and private media, current Life-at-a-Glance Insights, revision-aware private account/observation settings, Routines recovery/photos/optional connections/foreground wake behavior and Money slider/input guards. Browser-only account workflows and unported public Profile are explicitly listed; HealthKit/background/offline integrations are not claimed.

**Stephanie rejected the stripped-down Wellness implementation.** Mood now reuses the original guided dashboard capture cards (Add feeling picker, gradient numbered thread, influences/reflection, Day in Three, Day Pulse); Wellness gets original prismatic glass tabs/date capsule, goal rings and the phone day-strip composition, colored/icon-marked meal slots and the Grocery desk/category workflows. These native corrections preserve current data owners; they still need physical iPhone visual acceptance. Do not treat functionality tests as approval for generic replacement layouts.

Typecheck, 27 native unit tests, the targeted shared-domain suites and isolated native-browser workflows pass; final Hermes iOS export is `/tmp/muse-native-wrapup`. Browser preview is not signed-build or device verification. No Web/Production deployment or schema change. Preserve the existing Expo Go session/URL and recovery commit `35c95b8`; keep the three original uncommitted files excluded from local milestone commits. All 14 theme definitions remain unchanged.

### Codex continuation — December 7 (native screens, not WebView)

- **Button correction from Stephanie’s screenshot:** Read full forecast and Start reading use the existing translucent selection gradient, selected outline and tinted selection ink. The initial opaque progress-gradient attempt in `402950d` was incorrect and has been removed; no new rainbow palette or opacity on the label. Journal's week constellation now uses the card's available width at 220:64, replacing the fixed 250pt width without changing its geometry/history.
- Native density pass: Daily cards retain 12pt horizontal gutters with 10pt vertical padding; heading/divider gaps 6pt; Daily Edit sections 8pt; greeting/mantra/week gaps 8pt; week-strip minimum 54pt; module-nav tracks 3pt padding with 44pt tab targets; bottom links 46pt and the existing home-indicator inset. Schedule/forecast internal gaps tightened. Typography families, sizes, weights, theme paints, icon/art sizes and composition retained. Not a completed screen-by-screen app density audit.
- Daily Mood now uses `data/feeling-library-store.ts` + the account registry and original `lib/feelings-store.ts` persistence. Custom creation/edit/deletion, catalog/custom favorites, search/Recent/quadrant filters and per-entry interpretation are in `features/mood/FeelingPicker.tsx`. Recorded feeling snapshots remain authoritative after library edits/deletion. Preview Mood check-in support was added to the in-memory development store; no schema or backend changes.
- `NativeCelebrations.tsx` adds one non-blocking, dismissible constellation/starburst at a time, with account/session dedupe, saved-state crossing baselines, OS reduced-motion and stored Quiet preference. Wired to Water goal and three-priority completion; three-star tap sparkles on priority and ritual checkbox controls. Other module celebrations, sound and full motion parity remain pending.
- Cohesion: existing Mood library/check-in and Ritual owners unchanged; no copied domain records or new required links. The same Supabase helpers/RLS and immutable feeling snapshots are reused. Native feedback owns only ephemeral presentation.
- Verification: native typecheck and **24 unit tests** pass (including serialization/failure/account-isolation/snapshot regressions). **29 actual React Native browser checks** pass at 320/390/440 widths, including 14 theme gradients and custom-feeling create/favorite/rename/delete with saved snapshot preservation. Run `node scripts/test-rn-today.mjs` against an isolated `EXPO_PUBLIC_MUSE_PREVIEW=1` web server (default localhost:8094); it blocks remote requests and fixtures the forecast. `/tmp/muse-rn-today-checks` holds artifacts. Before/after density captures are `/tmp/muse-rn-density-{before,after}.png`; forecast states differ, so these are qualitative rather than a measured like-for-like card-height benchmark. Browser rendering is **not physical iPhone verification**. iOS Hermes export passed at `/tmp/muse-native-rn-milestone` (7.2 MB); no signed IPA/TestFlight/device build claimed.
- Existing iPhone Expo server **8127 was not restarted**. A separate in-memory browser server uses 8094. The three pre-existing modified files remain unchanged and excluded from commits. WebView recovery stays fallback only; no web/Production deployment, migration, push or merge.
- Latest Planner direction: the same Monday–Sunday strip sits above Scheduled Board/Running List controls in both views; selected date persists across view changes. Running List’s separate date-range row is removed. Daily card header actions have normal top spacing (negative vertical margin removed), keeping the zodiac/settings controls clear of the card edge.
- Next: finish Rituals Month/Year trackers, editor/group/lifecycle parity, then native Routines, Books, Journal and remaining checklist. Do not treat the new feedback foundation as complete animation parity.

- **Branch:** `feat/native-rn-fidelity`, created from `f28876a` (nothing reset/reverted; `35c95b8` and `feat/native-ios` untouched). `main` has nothing this branch lacks. Native work stays under `native/`; no web, Production, backend or data changes. The three pre-existing modified files (`docs/PRODUCT_RULES.md`, `native/scripts/test-mobile-layout.mjs`, `native/src/web/mobile-layout.ts`) are preserved uncommitted.
- **Renderer:** native `(tabs)` is the default root again (`native/src/app/_layout.tsx`). `EXPO_PUBLIC_MUSE_RENDERER=web` restores the WebView recovery as root; `/muse` also opens it from a native build.
- **Bottom navigation:** the full-width edge-to-edge bar Codex approved (`250ea9f`), not the old floating pill; active tab uses the theme's `--navigation-background` + selected border.
- **Planner (done, commit `871aa26`):** ported from `components/planner/Planner.tsx` + `Planner.css`/`Agenda.css`/`WeekNavigator.css` and the approved native adaptations (arrows beside the week strip, no separate date row). Files: `features/planner/PlannerScreen.tsx`, `PlannerDay.tsx`, `PlannerTaskCard.tsx` (compact density), `TaskListSheet.tsx`, `RunningWeek.tsx`; shared `components/MusePrimitives.tsx` (MuseStar, ClipStar, GradientText, MuseButton, ChoiceMenu, EdgeTop) and `components/WeekStrip.tsx` (reuse for Today). Data: the web's own `PlannerStore`/`DailyStore` via `native/src/data/stores.ts`.
- **Theme generator** additions: `planningContainer`, `planningTask`, `planningTaskBorder`, `edge1–3` (hover gradient), `navigationCss`.
- **Visual check:** `EXPO_PUBLIC_MUSE_PREVIEW=1 npx expo start --web` (dev-only; in-memory stores, no sign-in, no backend writes) + Playwright screenshots, compared to the web fixture from `npm run test:layout`. Desktop Chromium via react-native-web is **not** iPhone acceptance. Metro's watcher sometimes misses edits here: restart with `--clear`.
- **Planner remaining:** Board Settings (gear currently opens app Settings; web opens TaskDensityToggle + PlannerOrganizationPanel popover), Spacious density, workspace/tag popovers on task cards (currently open Task Details), Task List rows use the board card instead of `TaskListRow` (Schedule action), Running List cell actions/manual order/filters, drag-and-drop placement, Intentions/Reflections still the earlier simplified `PagesScreen` (embedded as Planner tabs) — need faithful ports of `components/planner/intentions/*` and `reflections/*`.
- **Today (Daily Edit) — all 16 cards ported (commits `0842969`, `3b8e821`, `649755b`):** `features/today/DailyEditScreen.tsx` renders the account's `daily_edit_layouts` phone order and phone-hidden cards (mirror of the pure rules in `features/today/layout.ts`), with an Arrange sheet saving to the same record. Shared shell `DailyCard.tsx` (ring, aura, starfield, CardHeading + twinkle star), `DailyArt.tsx` (drawn empty states), `controls.tsx` (EmojiButton via iOS emoji keyboard, EditableText). Cards in `features/today/cards/`. Rituals cell/editor live in `features/rituals/RitualCell.tsx` for reuse by the Rituals module.
- **Stephanie's Today direction (Dec 7):** use the web's *wider* single-row arrangements when they fit an iPhone (Water: total/goal + Edit + Manage on the title row, five pills in one row; priority actions on the item row). No date pill above the week strip — the strip with arrows is the one date control. Header greeting "You are magic, Name.".
- **Dec 7 follow-ups (done):** Cosmic Forecast bearer auth — `app/api/astrology/forecast/route.ts` now uses `apiAuth` and `proxy.ts` lets a well-formed bearer reach only that route and `/api/journal/ai`; committed `6cc2ffd`, deployed to the `muse-staging` project only (Staging had been on `27eb734`, identical web code, nothing overwritten). Verified on Staging: no auth → login redirect, fake token → route 401, malformed token → proxy redirect, no CORS headers, other APIs still cookie-gated; a real signed-in token is verified only by her iPhone test. Web suite: 1229 pass / 7 fail both with and without the change (pre-existing theme/Daily Edit failures). Google Calendar events + Spaces due line in Today's plan (`8223499`). Her screenshot fixes: Mood numbered 1·2·3 steps (Mood.css counters), Journal card (no glow box, primary Start writing, smaller constellation), tighter Day Pulse; compact pass (card padding 12, gaps 10). `MuseButton primary` = `.button-primary`.
- **Today gaps (older note, partly superseded):** Cosmic Forecast's live reading needs `/api/astrology/forecast` to accept a Bearer token (it is cookie-only today; that is a **web change awaiting Stephanie's approval** — the card shows the web's own error state until then); kept forecast reflections on past days; Google Calendar events and the Spaces "due" line in Today's plan; custom feeling library / favourites in the Mood picker; full-screen celebrations (`celebrate()`), MuseSpark tap sparks; (ritual rings in the week strip are *not* a current web feature — no web screen passes progress). `features/today/TodayScreen.tsx` is the old 4-card screen, now unused (kept for reference).
- **Rituals (week view done, `138a6f9`):** `features/rituals/RitualsWeekScreen.tsx` ports Rituals V2's phone week view (toolbar, week at a glance, group cards with gradient strips/meters/streaks, selected-day orbs via `RitualCell.tsx`, legend). Remaining: Month / Year tracker (`components/rituals/RitualTracker.tsx`), the web's RitualEditor (still the earlier native editor), RitualGroupManager (⋯ → Manage groups currently has no native sheet), lifecycle ⋯ menu per ritual (pause/archive/move), streak moments, milestone star, celebrations, connected-ritual derived values (ConnectedRituals).
- **Routines:** not yet ported (web `components/routines/*`, ~105KB: Routines list, RoutineRunner, RoutineEditor, Practice, SessionSheet, QuickTimer); `/routines` still shows the earlier native screen. Next session starts here.
- **Next (her priority order, Dec 7):** Rituals & Routines → Books → Journal; remaining Planner gaps after those. Then the rest → Journal → remaining modules, same method: read web component + every applying CSS rule, port, screenshot, commit.

## Observatory subtitle follow-up — December 7, 2026

Stephanie superseded the earlier title-star placement: native Observatory stars now share the “Your little corner of the cosmos.” subtitle row. Native-only CSS uses the existing elements in a wrapping flex row, without moving React-owned nodes or changing type, artwork or theme paints. “Local sky. Personal meaning.” and its now-empty experience-header row are hidden once the original Profile action is represented by the existing top-right control. These latest instructions take precedence over older “stars after the title” notes below. Typecheck, 20 unit tests and 111 isolated layout checks pass, including subtitle/star alignment and removal of the empty row at all three phone sizes; iPhone acceptance remains pending. The application changes remain uncommitted alongside the Planner follow-up; this document is committed separately with Stephanie’s explicit approval.

## Final Planner follow-up — December 7, 2026

After the architecture review, Stephanie requested removing the redundant “Dec 7–9” row left behind when the arrows moved beside Monday–Sunday. `native/src/web/mobile-layout.ts` now hides the board's separate period row **only while its week-strip navigation is active**, and moves Scheduled Board / Task List / Settings into grid row 1 so no empty track remains. Views without that strip retain their date toolbar. The week-strip arrow adapter is unchanged. This is native-only CSS; no data, theme or architecture changes. Typecheck, 20 unit tests and 107 isolated layout checks pass; actual updated iPhone rendering remains unverified. The updated fixture includes the original Planner toolbar structure and Agenda CSS. This follow-up and its fixture remain uncommitted. The application-code rollback reference remains `35c95b8`; the handoff-only commit does not include these fixes.

## Final technical review — December 7, 2026 — authoritative continuation instructions

**Preserve the recovered Muse Web design and the existing hybrid architecture. Claude's next assignment is iPhone compactness only. Do not reactivate the simplified React Native screens, redesign modules, switch renderers, change Production, or treat older rebuild instructions below as the current plan.** This review changed documentation only.

### Actual implementation and rollback points

- Branch: `feat/native-ios`. The working tree was clean at review start. Code/design baseline: **`35c95b8`**, Restore full-width Journal constellation proportions. Preserve that commit as the recovery rollback point; do not reset the working branch to it or discard later work to inspect it.
- Stephanie explicitly approved a local commit of **only this handoff document**. The earlier approval-review rejection is superseded by that permission. Three existing modified files are intentionally excluded and preserved: `docs/PRODUCT_RULES.md`, `native/scripts/test-mobile-layout.mjs`, and `native/src/web/mobile-layout.ts`. Therefore the working tree remains dirty after the handoff-only commit; do not discard, stash or silently commit those fixes to claim a clean tree. No push, merge or deployment is authorized. The application-code rollback point `35c95b8` remains in history unchanged.
- **`f96de8c`** introduced the recovery architecture: a persistent `react-native-webview` inside Expo Router, loading the existing remote Staging Next.js app. It did not convert the web components into React Native views or Expo DOM components.
- Subsequent commits: `250ea9f` full-width fixed bottom navigation; `aa8679f` density/export bridge; `cd7c45c` greeting copy; `cc60cfe` shared calendar arrows and restored greeting size; `3ad5a26` screenshot-based module density; `1cb9372` profile/moon/contrast corrections; `1a112cb` Journals label/equal selectors; `ac35c65` matching dropdown insets; `35c95b8` full-width Journal constellation.
- `native/src/app/_layout.tsx` selects `muse` and protects the old `(tabs)`, task, event and journal routes with `guard={false}`. `native/src/app/muse.tsx` exports `MuseWebApp`. The retained `native/src/legacy/LegacyLayout.tsx`, native feature screens, stores and SecureStore auth are reference/integration groundwork, **not the active interface**.
- `native/src/web/MuseWebApp.tsx` imports `WebView`, builds a stable `{ uri: origin + '/' }` source and injects the local adaptation scripts. The Next HTML, web JavaScript, CSS, fonts and web assets are fetched from the deployment. The native export contains the shell/adapters and retained native modules/assets; **it does not bundle a local copy of the Muse website**.

| Boundary | Current owner / implementation |
|---|---|
| Main interface | Original web DOM/CSS/React: Today, Planner, Journal, Books and other modules; original artwork, typography, gradients, animations, editors, dialogs, app tabs and More menu |
| App navigation | Next links/router and `components/AppShell.tsx`; the bottom bar is fixed web CSS, not a native tab bar. One persistent WebView maintains its document/history. iOS back/forward gestures and Android hardware back delegate to web history. External user links open through native `Linking`. Native deep-link-to-module routing is not implemented. |
| Native shell | Expo Router container, RN loading/error/retry UI, splash/status bar, native safe-area measurements, OS external-link handling and Share/Save adapters |
| Web state and persistence | Existing web providers/stores, Supabase/RLS/RPCs and server routes; for example `components/AppShell.tsx`, `components/PlannerStore.tsx`, `lib/journal/persistence.ts`. The shell mounts no parallel domain store and adds no data migration. Durability remains module-specific; unsaved in-memory state is not durable. |
| Authentication | The hosted site's existing Supabase SSR/browser cookie flow (`lib/supabase/client.ts`, `server.ts`, `lib/auth/http.ts`, `app/auth/*`). WebView is non-incognito; cookie sharing with native cookie storage is disabled. No native Keychain-to-web token handoff is implemented. Do not assume Safari/Expo's retained native auth session signs the WebView in. |
| Offline | No implemented service-worker app cache, bundled web frontend, native offline database or durable replay queue. Offline cold launch/page fetch can fail into the native retry UI. An already loaded page may remain visible and existing local drafts/preferences may survive, but server loads, saves, AI and uploads need connectivity. `components/journal/Composer.tsx` has localStorage draft recovery; this is not full offline support or guaranteed recovery after OS storage eviction. |

### Why recovery uses the hosted interface

The earlier RN reconstruction shared domain logic, generated theme values and icons, but independently rebuilt the presentation. Its Planner composition differed from the authoritative `components/planner/Planner.tsx`; matching module names did not preserve hierarchy, CSS materials, variable fonts, artwork or interaction details. Recovery instead executes the actual existing web UI. This explains the improved fidelity without claiming every device interaction is verified.

Future web UI improvements reach this app when deployed to its configured web origin: there is one primary UI implementation. This is **runtime reuse of the deployed app**, not source-level imports of web components into a native renderer. Native adaptations and bridges still require maintenance, and native dependencies require a new binary when changed. The native commit does not pin the hosted web revision.

Expo DOM is **not used**. Switching to it would still render DOM in a web view; it would not turn CSS into native views. Its separate instances do not automatically share state, bridge calls are asynchronous, and it does not transparently package this Next app's server layouts/auth/API routes into an offline frontend. See [Expo DOM documentation](https://docs.expo.dev/guides/dom-components/).

Tradeoffs: WKWebView can scroll and composite smoothly, but complex blur, masks, SVG/canvas, web JavaScript and layout work can still affect responsiveness, memory and battery. Cold start depends on the network/deployment; web rendering and native code have separate runtimes; large base64 exports copy data across that boundary. The injected selectors/MutationObserver/ResizeObserver adapters depend on the hosted DOM and may break after web changes. OS keyboard, touch, backgrounding and browser API behavior require actual iOS testing. No startup/FPS/memory benchmark was collected, so there is no evidence that every surface meets a performance target—or that a full RN rewrite would improve it enough to justify the fidelity cost.

**Recommendation:** continue the hybrid interface for Muse's visual fidelity, feature coverage and single UI ownership. Native HealthKit does not require recreating the screens. Add focused native integrations and profile real release builds; consider a native-rendered surface only if a demonstrated performance/platform problem cannot be resolved at the boundary. This is a viable direction, not a claim that the current preview is release-ready.

### Native capability inventory — code versus verified behavior

| Capability | Implemented now | Remaining work |
|---|---|---|
| HealthKit / permissions | Platform-free interfaces, conversion/deduplication/aggregation/water/ritual logic, mock adapter and 8 tests in `native/src/health/`; `healthAdapter()` currently returns null | Real iOS module/adapter, entitlements, Health usage descriptions, consent UI, revocation handling, anchored-query persistence and a narrow validated bridge. The current bridge has **no Health command**. No Health permission has been requested by recovery. Read denial must not be represented as a knowable read-permission status. |
| Health → Supabase | `native/src/health/backend.ts` contains aggregate upsert/delete helpers; migration `supabase/migrations/20270123000100_health_daily_metrics.sql` is prepared | No live sync or active-shell caller, no migration applied by recovery. Need environment-bound authenticated writes, verified RLS/schema, incremental sync/reconciliation and staging acceptance. Decide one explicit auth path; retained native SecureStore credentials are not automatically the web user. Never add a service-role key to the app or broad SQL bridge. |
| Push notifications | None in the active shell; no `expo-notifications` dependency | Native registration/permission/token lifecycle, backend delivery, routing of notification taps, environment isolation and signed-build QA |
| Share / Save | `share-bootstrap.ts` adapts Web Share and original blob/data downloads; `share-policy.ts` validates origin, per-mount token, sizes and filename/type; `native-share.ts` opens RN Share or Expo Sharing/FileSystem | Implemented and unit-tested, **not device-accepted**. One file, max 8 MiB, supported types only. Temporary file deleted when sheet closes. File-sheet closure does not prove the user saved. Print-to-PDF, large/remote-URL downloads and incoming share extensions are not implemented. |
| Camera / image / file uploads | Original web file inputs/upload flows retained. Camera/photo/mic purpose strings in `native/app.json`; WebView media-capture prompt enabled | No dedicated native picker bridge. Verify file selection, camera availability, permissions, large photos, cancellation and actual Supabase upload on device; add native picker only if needed. Merely declaring permissions does not establish functionality. |
| Voice / microphone | Journal's `components/journal/useDictation.ts` feature-detects browser SpeechRecognition; unsupported engines omit the button. Text fields can use the system keyboard's dictation. | No native speech-recognition/recording bridge. WKWebView API availability and permission behavior unverified; microphone usage description alone is not a Speech framework integration. A native speech feature would need its own implementation/permission configuration. |
| Background / offline | Existing web timers/drafts only; native process-termination callback shows retry rather than silently reloading unsaved work | No native background sync/scheduler, notification completion fallback, reliable offline startup or replay. iOS may suspend web JavaScript; do not promise timers run under lock. Health background delivery requires native OS-supported handling; not perpetual JS execution. |
| Auth / session security | Existing HTTPS web cookie auth and restricted navigation; origin-checked bounded display/share messages. No credentials injected into the page by the recovery scripts | Test login, expiry/refresh, force quit/reopen, logout and account switching. OAuth external browser callbacks, passkeys/associated domains and native deep links require dedicated integration/QA. The retained SecureStore client is inactive in this path; browser session data is not protected by that adapter. |
| Keyboard / gestures / animation | System keyboard for web inputs, WKWebView scrolling/history gestures; CSS/DOM animations and touch handlers; native inset values injected into web CSS | No RN keyboard/composer controller or native animation/gesture implementation for modules. Check focus, selection, viewport resize, keyboard dismissal, long drafts, sheets, reduced motion and VoiceOver on iPhone. |
| TestFlight / App Store | Expo app identity, icons, `app.json` and `eas.json` profiles exist; Hermes export succeeds | Export is not an IPA, signed build, TestFlight submission or App Review acceptance. Need developer signing/provisioning, capability/privacy configuration, production policy/env work, actual builds and review. Current staging profile is internal distribution; production profile is deliberately unusable with recovery's origin policy. |

HealthKit needs an iOS capability/native implementation ([Apple configuration](https://developer.apple.com/documentation/xcode/configuring-healthkit-access)); Expo Go cannot supply a new custom native module ([development builds](https://docs.expo.dev/develop/development-builds/introduction/)). Push also needs a development/signed build ([Expo Notifications](https://docs.expo.dev/versions/latest/sdk/notifications/)). A web interface does not prevent those native capabilities. App Store acceptance is not guaranteed: Apple's [review guidelines](https://developer.apple.com/app-store/review/guidelines/) include minimum functionality beyond a repackaged website and Health-data privacy requirements.

### Staging, Production and environment isolation

- **Verified code and local preview configuration:** `native/src/web/policy.ts` permits only `https://muse-staging-khaki.vercel.app` when `EXPO_PUBLIC_MUSE_ENV=staging`, plus explicitly selected loopback development origins. `native/.env.local` currently selects Staging and that exact URL. No credentials were printed during this review.
- **Verified public deployment:** read-only GET of Staging returned 307 to `/login?next=%2F`, then 200. Its 12 public login JavaScript assets reference `deazpeyomcwjplikbphl.supabase.co`, matching the intended Staging host in `native/.env.example`. No sign-in or data writes were performed. Hosted deployed Git commit and private server environment values were **not independently verified**; no deployment was replaced.
- **Active API selection:** web relative `/api/*` calls go to the loaded website; direct Supabase clients use that deployment's `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` through `lib/supabase/config.ts`. Server auth uses `SITE_URL`/deployment origin validation in `lib/auth/origins.ts`. Privileged and AI keys stay server-side. Native `EXPO_PUBLIC_SUPABASE_*` settings belong to the retained client and do not retarget the WebView's web requests.
- **Production is blocked today:** setting `EXPO_PUBLIC_MUSE_ENV=production` in the existing EAS profile fails `recoveryOrigin()` and shows configuration recovery UI. The retained native client's `hellomuse.life` fallback is **not** active production configuration for the WebView. A later authorized release must explicitly allowlist the reviewed Production origin, pair its public/backend/server settings, configure signing and test a signed build. Do not relax this guard during compactness work.
- Cookie/localStorage data is origin-scoped; staging and production should use separate web origins and Supabase projects. The current origin allowlist restricts page navigation and bridge messages; it **does not inspect every fetch or prove server credentials point to the correct project**. Prevent cross-environment writes with verified deployment settings, separate Supabase/RLS, explicit native-client host checks before future bridge writes and test accounts/records. Do not rely on a URL label or `extra.museEnv` alone.
- Any future staging deployment must first identify its deployed commit and preserve unfinished work, using the existing `muse-staging` project per AGENTS.md. No merge to main as a staging shortcut. This review did not change any Production configuration or environment.

### Claude's compactness-only continuation

**Approved baseline = the recovered interface at `35c95b8`, including the later screenshot fixes.** Compact by reducing unused container space, not by shrinking typography/artwork, replacing controls, removing content or changing information hierarchy. Do not use the earlier native reconstruction as a visual template.

1. Read this section, PRODUCT_RULES, DESIGN_SYSTEM and the relevant FEATURE_SPEC section. Keep `muse` as the active root and old routes protected. No architecture work is authorized as part of the compactness pass.
2. Understand the two styling layers. Existing web Compact preference: `lib/mobile-density.ts` → `components/MobileDensity.tsx` → `<html data-mobile-density="compact">`, with web CSS in `app/design-language.css`. `native/src/web/bootstrap.ts` only defaults `muse.mobileDensity` to compact if unset, preserving later user choice.
3. **Edit native-only adapters:** `native/src/web/viewport.ts` injects `<style id="muse-native-viewport">` and includes `mobileLayoutStyles` from `native/src/web/mobile-layout.ts`. Their injection is guarded to the selected top-level Muse origin; ordinary Muse Web never receives them. Leave root web CSS/components/theme files unchanged for this assignment. `native/src/theme/tokens.ts` styles the dormant RN reconstruction and will not compact this interface.
4. Compact-specific tokens at ≤640px in `viewport.ts`: `--page-padding:12px`, `--card-padding:12px`, `--dl-pad-panel:14px`, `--grid-gap:10px`, `--module-section-gap:14px`, `--module-card-gap:10px`, nav/toolbar/week gaps `8px`, header content gap `12px`, copy gap `6px`. These are dimensional candidates, not blanket permission to reduce all values. `mobile-layout.ts` contains additional ≤760px hardcoded dimensions and local overrides (including section gap 12px), which may win in the cascade.
5. **Important:** most `mobile-layout.ts` rules apply at phone width regardless of the Compact preference. Full-bleed/safe-area fixes are also unconditional phone adaptations. Do not claim all current overrides are Compact-only or that switching to Comfortable fully restores web geometry. Inspect computed styles at both modes before edits; preserve current baseline and ask before changing that behavior.
6. Shared invariants: one full-width fixed bottom nav; `--muse-native-nav-height` includes bottom inset; `--muse-native-dock-bottom` keeps overlays/docks clear; top/left/right native safe areas are combined with browser safe areas. Do not independently change nav height without reconciling actual bar height, dock clearance and measured Planner/Journal heights. Preserve usable touch targets and natural overflow on short screens.
7. Keep the existing `calendar.ts`/`mobile-layout.ts` clones delegated to the live original buttons; never reparent React-owned nodes or duplicate state/data/actions. Mutation/resize observers and rAF measurement must stay idempotent and disposable. Update fixtures if source markup changes; selectors are a compatibility contract.
8. Preserve all theme colors/inks/materials, fonts/weights/sizes, gradients, starfields, animation rules and reduced-motion behavior. Retain the current 220:64 full-width Journal constellation, equal Journal/companion menu widths and insets, ordinary-flow mic/photo/Send, original greeting size, moon/text separation, profile label/modal action and two-across Also reading pager. Existing approved targeted layout adaptations remain; do not introduce new composition/hierarchy changes as compaction.
9. Start with **unaudited surfaces**, not a claim that all remaining components are definitely oversized. Shared spacing already applies widely, but individual phone review is still pending for Today widgets; Planner Task List/editors/other views; Journal History/Insights/guides/studio/settings; Books Library/Atlas/plans/editors; remaining Envision/Astrology views; and Money, Routines, Rituals, Wellness, Mood, Mindspace, Insights, Tarot, Dreams, Fortune & Fun, Stream/Profile and Appearance/Settings. Shared token changes alone previously missed hardcoded dimensions.
10. Compare signed-in Staging and iPhone after each small change. Validate both density modes, multiple themes/materials, keyboard-open/closed, long labels, empty/filled/long-content states, and short screens. Never hide controls or crop content merely to fit one viewport. Use disposable Staging data; keep AI/data semantics unchanged. Run the existing checks and get Stephanie's iPhone acceptance. No Production deploy, merge, migration or push as part of this handoff.

### Review checks, security and remaining evidence gaps

At code baseline `35c95b8`, rerun during this final review:

- `cd native && npm run typecheck`: passed.
- `cd native && npm test`: **20/20 passed** (8 Health core/mock, 5 shell, 7 share).
- `cd native && npm run test:layout`: **101 passed**, isolated Chrome fixtures, original repo CSS, 440×956 / 390×844 / 320×568 and 14-theme paint checks. Chrome initially could not launch in the sandbox; the same suite passed with authorized unsandboxed browser execution. Fixtures are not a signed-in app or WKWebView/device proof.
- `cd native && npm run bundle:ios`: passed, 1,579 modules, 5.2 MB Hermes bundle at `/tmp/muse-native-export`. This compiles JavaScript/assets; it does not build/sign an iOS binary or bundle the hosted website.
- Non-fatal Node module-type and color-environment warnings only. No qualifying Next.js issue arose during this review; no Next feedback candidate retained.
- Credential check: no tracked non-example `.env` files; no private-key, provider-token or Supabase-secret pattern matches in added `main..HEAD` history. Tracked-tree heuristic scan found one synthetic `sb_secret_` rejection fixture in `tests/production-auth.test.mjs`, not a live credential. No live secret found by these checks; **this is a bounded heuristic scan, not a complete historical/security audit**. Never publish local env files, tokens, signing credentials or temporary app data. No push performed.
- Still unverified: real iPhone release performance/startup/memory, signed-in CRUD across modules, force-quit session/draft recovery, keyboard/safe areas in all sheets, VoiceOver, browser voice/picker behavior, native share outcomes, locked/background timers and all-theme device fidelity. Technical checks are not acceptance. HealthKit/push/offline are unimplemented integrations, not test failures hidden by these passes.

Concise brief for Claude: **Keep the one hosted Staging WebView and exact recovered Muse design. Compact native-only container spacing in `native/src/web/viewport.ts` and `mobile-layout.ts`; preserve typography, theme paints, artwork, animations, content and actions. Keep legacy RN screens disabled. Use `35c95b8` as the code/design rollback reference. Run typecheck, unit and layout checks, then verify on iPhone; do not merge, push, migrate or deploy Production. Native HealthKit is separate future work behind a narrow bridge, not a reason to recreate the UI.**

---

## Recovery milestone record — December 6–7, 2026 (historical detail; final review above takes precedence)

Stephanie's recovery brief makes the **actual Muse Web implementation** authoritative. Prior native parity claims and invented layouts are not approval. The later instructions approve removing the native top logo, full-screen theme color/atmosphere, and modest compactness. Web appearance/functionality and Production must stay unchanged.

### Chosen approach and why

**A persistent WKWebView inside the existing Expo Router app**, loading the existing Staging app at https://muse-staging-khaki.vercel.app. The shell now mounts `src/app/muse.tsx` → `src/web/MuseWebApp.tsx`. The original web AppShell owns Today | Planner | Journal | More, all ordinary/nested routes, immersive experiences, module stores, authentication and editors. There is no second native tab bar, auth gate, timer runner or data store mounted over it. All earlier native screens, shared logic and HealthKit core are retained; the former root layout is saved in `src/legacy/LegacyLayout.tsx` for reference. Expo protected routes prevent old native screens/editors from entering the recovery experience.

The audit found structural drift in native Planner (`features/planner/PlannerScreen.tsx`: Day/Week/Month/Tasks and generic Tasks & events) versus `components/planner/Planner.tsx` (Tasks/Intentions/Reflections, original board/running list, date/week controls, Task List sheet, actual day cards). More handwritten ports would multiply the same problem. Sharing tokens alone cannot share DOM layouts, CSS materials, variable-font axes, SVG treatments, artwork or animations. The hosted approach reuses those implementations directly across Planner, Books, Today, Journal and every other route, instead of treating module names/data connectivity as parity.

Alternatives considered:
- **Continue pure RN:** retains native controls/integration access, but recreates the entire visual and interaction layer twice; rejected as the default because it caused the current drift.
- **Expo DOM / bundled static web:** the actual app uses Next server layouts, cookie auth and server API routes; it is not a static bundle that can be dropped into an offline DOM component without additional architecture changes.
- **Per-screen WebViews:** fragment navigation, cookies and state and encourage a second tab shell. One WebView preserves the existing Next layout and its client navigation instead.
- **Selected native capabilities:** keep Expo and the tested HealthKit core as the platform boundary. Add explicit, validated, permissioned capabilities only when needed; the bridge accepts theme display metadata plus bounded, session-scoped Share/Save requests; it cannot invoke HealthKit or domain-data writes.

Sharing implementation references: [Expo Sharing](https://docs.expo.dev/versions/latest/sdk/sharing/) and [Expo FileSystem](https://docs.expo.dev/versions/v58.0.0/sdk/filesystem/).

References used: [Expo WebView](https://docs.expo.dev/versions/latest/sdk/webview/), [WebView reference](https://github.com/react-native-webview/react-native-webview/blob/master/docs/Reference.md), [Apple review guidelines](https://developer.apple.com/app-store/review/guidelines/). SDK-supported WebView 14.0.1 is installed. Its default generic is `undefined`, which collapses JSX props to `never` under TS 6; using `WebView<{}>` fixes type checking without editing vendor code.

### Implemented recovery behavior

- **Journal constellation fidelity:** removed the native 66px height cap, which letterboxed the original SVG into a tiny centered drawing. The week constellation now spans its container at the web’s 220:64 proportions, preserving its original nodes, ring, letters, colors and history. This artwork is intentionally exempt from container compaction. The layout fixture now renders its actual week-art geometry and loads JournalArt.css; width/aspect checks cover all three phone sizes.

- **Journal selector clarity:** the purple journal selector now visibly says Journals alongside its original icon/chevron. Journal and companion selectors share the flexible row width equally, with matching 10px right padding and chevrons aligned to that inset; New entry and preferences keep their touch targets. Only native presentation changes; selected-journal accessible names, menu actions and companion/AI behavior remain the original web implementation.

- **December 7 device-feedback corrections:** Stephanie’s screenshots showed three defects the prior fixture suite did not cover. Cosmic Profile’s full copy did not fit the 94px pill; it is now a 54px zodiac control with a readable Profile label, full original details in its accessible label/title, and the same original modal action. The Observatory signature now flows directly after the final title word instead of sitting at the end of an expanding flex row. Planner’s crescent is an absolutely positioned 50px pseudo-element: restoring 76px of top clearance prevents its overlap with the empty-state sentence. Life Atlas’s formerly transparent empty state now uses the same theme glass-over-background surface as its other panels, with the theme’s card ink and an underlined original action. No palette, theme definition, artwork, AI or data behavior changed.
- **Regression coverage strengthened:** 93 isolated layout checks and 20 native unit tests pass. Fixtures now include the actual Planner empty-state class/pseudo-elements and the original StarCluster/Zodiac CSS rather than omitted decoration. Checks measure the text/art separation, Profile-label containment and delegated action, signature proximity, and Life Atlas body-text contrast in every official theme with both Crystal and Frosted. Very short viewports may scroll so task creation remains reachable. These remain isolated Chromium checks, not new iPhone acceptance.

### Density coverage — scope is explicit

| Area | Current density work |
|---|---|
| Shared app shell, page headers, module tab tracks, cards/panels | Native dimensional rules applied; not every screen/state has been inspected individually |
| Today | Shared rules, greeting and calendar adjustments; every widget still needs an individual phone pass |
| Planner | Shared week navigation, remaining-height day canvas and empty-state clearance tuned; Task List/editors/other views still need individual phone checks |
| Journal | Toolbar, preferences placement, remaining-height workspace and non-sticky composer tuned; history, insights, guides, studio and settings need a dedicated phone pass |
| Books | Current read, two-across Also reading pagination/swipe, shared settings/header tuned; Library/Atlas/plans and all editors still need a dedicated phone pass |
| Life Atlas / Observatory | Reported hero/profile/empty-state issues tuned; remaining Envision/Astrology views still need a dedicated phone pass |
| Money / Routines | Shared panel padding only; not a completed module density review |
| Rituals, Wellness, Mood, Mindspace, Insights, Tarot, Dreams, Fortune & Fun, Stream/Profile, Appearance/Settings | Shared header/tab/card rules only; dedicated density review remains pending |

No claim of a completed app-wide, screen-by-screen compactness audit is made.

### Earlier implemented recovery behavior

- **Stephanie’s screenshot density pass (current):** `mobile-layout.ts` tightens hardcoded header/nav/panel dimensions that the earlier token-only pass missed. It uses the original CSS paints and actions. Planner cards extend to 8px above the nav; an empty Journal uses the remaining viewport, with its settings clone delegated to the original button in the journal/companion/New toolbar. Its mic/photo/Send dock is now ordinary flow, with long drafts growing the page. Module settings occupies the title’s top right. Cosmic Profile moves into that corner with its zodiac/details and a close star signature. Life Atlas’s late desktop grid override is corrected to one phone column and wrapped count labels. Books keeps one featured current read plus a two-across, bounded Also reading page; horizontal swipes call the original previous/next buttons. Original React-owned controls are never reparented; native presentation buttons forward to their live source, so settings and pager behavior remain authoritative.
- **Density validation:** all 54 layout checks pass, alongside the 20 native unit tests, native type checking and iOS Hermes export. `npm run test:layout` uses isolated Playwright/Chromium fixtures composed from representative original markup, original repo CSS and bundled font faces. It runs without auth/backend/network data. Checks cover 440×956, 390×844 and 320×568 layouts; empty Journal has no initial document scroll at the first two sizes, long drafts grow, Send stays reachable on the shortest size, cloned settings/pager actions fire once, Planner reaches the nav, Life Atlas labels fit, two Also reading cards share a row, and Cosmic Profile is top-right without document overflow. All 14 official Journal theme paint/typeface comparisons remain unchanged. These are **fixtures**, not screenshots of a signed-in app and not iPhone/WKWebView acceptance. Artifacts: `/tmp/muse-native-layout-shots/{journal,books,atlas,observatory}.png`. Browser CUA remains unavailable; the isolated test browser uses its own temporary profile and no real account.
- Run the layout suite from `native/` using `npm run test:layout`. It uses installed Google Chrome by default on this Mac; set `MUSE_LAYOUT_BROWSER` for another compatible executable, or install Playwright Chromium. Playwright is a native dev dependency only; web dependencies and Vercel deployments are untouched. Small screens with too little height scroll naturally instead of clipping controls.

- **Calendar controls follow-up:** one previous/next pair now sits alongside the shared Monday–Sunday strip on Today and Planner, with duplicate source arrows hidden. `calendar.ts` delegates taps to the live original React controls (same day/planning-day semantics), preserving the date picker. Original React-owned nodes are not moved. On leaving Planner’s board for a view without the strip, its own toolbar controls return. Manual action-delegation/idempotence/view-switch checks pass; native TypeScript and the existing tests pass. Actual phone layout remains unverified.

- **Dashboard greeting:** Stephanie requested “You are magic, Stephanie.” `greeting.ts` adapts the original Daily Edit greeting in native, retaining the real profile name and inline star element. The original editorial greeting size is restored after Stephanie objected to shrinking it; wrapping is preferable to reducing its size. Web copy and the rotating daily mantra are unchanged.

- **Compaction and platform-export milestone:** shared Compact tokens tighten card padding (12px), panel padding (14px), section gaps (14px), and nav/toolbar/week gaps (8px), without changing typography, controls or section order. A shared bar-clearance variable positions Books' selection bar, More and the Routine dock above the fixed navigation. The later screenshot pass supersedes Journal’s former sticky-composer placement with ordinary flow. Journal sheets/lightboxes and the immersive Routine runner use native safe-area fallbacks.
- **Existing Share/Save actions now reach the native sheet:** `share-bootstrap.ts` adapts Web Share and original blob/data download anchors; `share-policy.ts` validates same-origin, per-mount capability token, fields, MIME/extension, base64 size and single-leaf filenames. `native-share.ts` uses React Native Share for text/HTTPS links, and Expo Sharing/FileSystem for one supported file up to 8 MiB (PNG/JPEG/WebP/PDF/JSON/CSV/ZIP/TXT/MD). This covers the original Books story cards, Atlas keepsakes, Visions images, Library CSV/full ZIP/error exports, account JSON and theme exports. Original generation, auth, AI, import and data-save code stays on the web; native does no authenticated remote file fetch. Files are written to a unique temporary cache directory and deleted when the sheet closes, including errors. If the app is terminated mid-share, OS cache eviction remains the cleanup fallback. Only the person chooses a destination; nothing is automatically uploaded.
- **Sharing limits:** bounded to one file/8 MiB per action; larger exports report an error rather than silently disappearing. Expo's file-sharing API does not distinguish cancellation from completion, so original web “shared/saved” status means the sheet closed, not proof of saving. Text sharing does distinguish cancellation (AbortError). Native rejects concurrent sheets. Print-to-PDF remains separate work; no incoming share extension is enabled. Added camera/photo/microphone usage descriptions for signed builds and explicit WebView media-capture prompts; actual permission/picker/voice behavior still needs device checks.

- **Bottom navigation follow-up:** Stephanie requested a sticky full-width bar. Native viewport styles now fix the existing Today | Planner | Journal | More bar to the screen bottom, remove its floating outer margins/rounded container, keep the themed material and original tab treatments, and pad inside for the home indicator. More sits above the bar; page-bottom spacing keeps content accessible. Web navigation styling is unchanged. Type checking and the existing 13 tests pass; iPhone appearance/scroll/keyboard verification remains pending.

- Original web UI throughout one persistent document, with internal URLs/queries kept inside it. iOS back/forward gestures and Android back use document history; theme updates never change `source` or reload unsaved work.
- Existing web email-code sign-in and cookie session, with no native token/cookie transfer. Safari and old native Keychain sessions remain separate. Journal calls the same-origin server endpoints with the existing model/prompts/context/memory/tagging unchanged.
- Staging-only recovery origin policy; Production, lookalike hosts, URL credentials, path/query payloads, mixed-content and executable/file links are rejected. External HTTPS/mail/tel links use the OS on user interaction. No secrets in injected scripts.
- First visit selects the **existing** `muse.mobileDensity=compact` preference; a later Appearance choice is respected. No copied theme tokens or component CSS.
- **Full-screen atmosphere, no top logo strip** (Stephanie's explicit follow-up): the WebView fills the native screen rather than sitting inside a SafeAreaView rectangle. Native-only injected viewport geometry sets `viewport-fit=cover`, hides `.muse-global-bar`, and pads content, bottom navigation, More, drawers and modals using actual native insets. The web theme paints behind status/home-indicator regions. Theme CSS supplies the native status-bar ink/background. All these adaptations are inside `native/`; no web stylesheet/component changed.
- Connection/process-error recovery requires an explicit Retry rather than silently reloading an editor. No background reload on app resume.

### Cohesion check

1. **Authoritative home:** existing web modules and Supabase tables remain the owners of every record; the shell creates no domain records.
2. **Related owners:** unchanged Planner/Daily Edit, Rituals/Routines, Books, Journal, Money, Wellness, Envision, Mindspace and other relationships.
3. **Duplicates:** no copied native records or parallel mounted module stores; the web performs its existing writes.
4. **Optional connections:** unchanged. No automatic Health import or new cross-module writes.
5. **Patterns:** reuse the actual AppShell, More, Planner, themes, materials, density control, editors and animations.
6. **Cycle:** unchanged; this is a transport/platform boundary, not a new module.
7. **Now/later:** UI reuse and bounded native Share/Save now; HealthKit, notifications, print, larger/remote downloads and offline enhancements remain separate work. Existing name/version/history snapshots remain owned by their existing web code.

### Quality gates — no visual-completion claim

| Gate | Evidence / current state |
|---|---|
| Functional scope | All 35 `app/(app)/**/page.tsx` routes use the hosted original, including nested Books, profile, Astrology/Tarot/Dreams routes. Not exercised end-to-end in WKWebView. Query tabs/editors are owned by the same components, not a new native implementation. |
| Planner proof | Source/architecture proof: uses the actual Planner and CSS, not the previous substitute. Signed-in rendered comparison and iPhone interactions remain unverified. |
| Data/persistence | No schema/migration/backend changes; original web persistence is reused. No Staging write tests run. Cookie persistence across force quit/sign out remains to be tested. |
| Visual fidelity | Actual web DOM/CSS/fonts/assets reused; native-only full-bleed/compact adaptations implemented. No signed-in screenshot comparison or 14-theme device pass performed. |
| Animation/interaction | Original implementations reused. WKWebView performance, reduced motion, touch drag/move, timers under lock/background, keyboard, rich editors, canvas and VoiceOver unverified. |
| Navigation | Expo route discovery confirms all four legacy route roots are protected; only Muse and redirecting not-found remain accessible. Same-origin route/query policy tested; persistent web bottom bar is source-confirmed. Device history/back/immersive behavior unverified. |
| Automated checks | Passed native `npm run typecheck`; `npm test` 20/20 (8 HealthKit-core, 5 shell, 7 sharing tests); iOS Hermes export 5.2 MB at `/tmp/muse-native-recovery-export`. Expo route discovery passed. Live Expo Go manifest reports `exposdk:58.0.0`; its fetched iOS dev bundle includes the full-screen/logo-free viewport adaptation. `npm run test:layout` adds isolated phone-layout and all-14-theme paint checks (see current density milestone); `git diff --check` passed. These are technical checks, not device acceptance. |
| Staging availability | Read-only `/planner` request returns 307 to `/login?next=%2Fplanner`. Existing deployment was not replaced. Hosted deployed commit not independently identified in this session. |
| Actual device | Stephanie’s supplied iPhone screenshots were reviewed as before-change evidence. The new density pass is not verified on an iPhone. Xcode is absent (Command Line Tools only). Browser automation inventory was unavailable and native Chrome acquisition timed out. Local web/Supabase test servers were not running. |

### Remaining limitations and concrete acceptance work

This is a recovery implementation, **not a completed native release**. A hosted first load and server operations require a connection. Web caching/store behavior is retained but full offline launch/edit/replay is not provided. Device verification is essential for WKWebView blur/animation performance, safe areas, theme changes, zoom/accessibility, keyboard, nested dialogs, drag/move alternatives, reading/routine timers and state restoration. Test sign-in → force quit → reopen → sign out; verify writes using disposable Staging records and confirm web sync. Do not create test AI conversations in Stephanie's personal data.

Web Share and blob downloads now have native adapters (automated checks only; not device-verified). Remaining platform gaps include print/PDF, clipboard behavior, actual image/camera/voice pickers, OAuth/passkeys (associated-domain/session work), native URL callbacks, remote-URL downloads and exports beyond the 8 MiB bound. These remain unverified or unimplemented as native integrations. HealthKit remains the retained mock-tested core only; no bridge permission, native adapter or migration was added/applied. App Store readiness also needs native capabilities and review against Apple's minimum-functionality guideline; this wrapper is an acceptance preview, not a claim of approval.

The hosted Staging app can change independently of the native binary. Before any future Staging replacement, identify its deployed commit and preserve unfinished work as AGENTS.md requires. No deploy/merge/push was performed here. Recovery intentionally refuses Production even if configured; enabling Production requires a deliberate later release change after Stephanie's acceptance.

### Continue from here

1. Run `npm run device -- --port 8127` in `native/` if the current preview has stopped. Do not use `CI=1` (it disables Metro watching). The session's Expo Go tunnel is `exp://c-sczapuchlak-05zfos-mxcxokqocn8ann64.on.expo.app`; QR: `/tmp/muse-recovery-qr.png`. Tunnel addresses change on restart.
2. Compare original Staging and the Expo Go experience on iPhone, beginning with Planner. Verify Tasks/Intentions/Reflections, period controls, Scheduled Board/Running List, Task List, filters, week strip, real day cards and composers. Confirm no top logo and atmosphere reaches both screen edges.
3. Follow the same pass through Books, Journal, Today, Rituals/Routines, Wellness, Money, Envision, Mindspace, Insights, Whimsy, Stream/Profile and settings. Fix native platform gaps at the boundary instead of redrawing web modules.
4. Keep the seven quality gates separate. Capture evidence per screen; actual reuse does not imply device verification. Preserve the earlier historical notes below as a gap/reference inventory only.

---

# Historical implementation notes (superseded where they conflict with recovery)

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
- **⚠️ Preview gotcha (found 2026-12-07):** never start the preview with `CI=1` — Expo's CI mode turns off Metro file watching, so the phone keeps getting the code that existed at startup (this is why early previews looked unchanged). Start in the background with `npx expo start --tunnel --go --clear < /dev/null`. No Watchman/Homebrew on this Mac; Node's watcher works. Each restart gets a new `*.on.expo.app` tunnel address, so regenerate the QR code (`npx qrcode -o qr.png exp://<host>`). Check a change is live by fetching `/node_modules/expo-router/entry.bundle?platform=ios&dev=true&hot=false&lazy=false&transform.engine=hermes&transform.routerRoot=src%2Fapp` and grepping for new text.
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
| Journal | `features/journal/*` (header session 7: Journal \| History \| Insights tabs + one controls row — journal, companion, +, settings) | Archive with full-text search (`search_journal`), date/journal/favorite/tag filters; conversation with streamed companion replies via the web's AI route, opening greeting (greetOnNew), companion switching (bottom sheet), keyboard-aware composer, finish + analysis, details sheet (summary, tag add/remove with dismissal, favorite, delete) |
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

## WORK PLAN — three phases (Stephanie, 2026-12-07; supersedes earlier ordering notes)

**Phase 1 — functional parity across ALL modules (current).** Every page, subpage, destination, section/content, CRUD, editor, modal, setting, timer/session, drag-and-drop, search/filter/sort/view, calculation, history, recurrence, cross-module link, and the full Journal (AI unchanged), so nothing falls back to Muse Web. Order: finish Books → Today → Rituals → Wellness → Money → Envision → Journal → Mindspace → Planner → Insights → Whimsy (Astrology, Tarot, Dreams) → Stream, Profile, Future Log, settings. Use the current native design system with sensible theme-aware styling; don't spend sessions on decoration while functionality is missing.
**Phase 2 — visual fidelity, screen by screen against Muse Web** (component compositions, theme gradients, prismatic icons, glows, celestial details, typography, artwork, animations, microinteractions, empty states), compact for iPhone.
**Phase 3 — real-device QA and release** (all modules on iPhone, Staging persistence + web sync, Journal AI, HealthKit, Production isolation, signed builds).

Rules: web code + CSS are the spec (no screenshots required); never mark functionally complete with core screens/actions missing; never mark visually complete without comparing to the web; keep Muse Web/Production unchanged.

### Functional checklist (Phase 1)
| Module | Status | Missing (functional) |
|---|---|---|
| Books | 🟠 | Atlas sections Streaks / Reading DNA / Patterns / Books & Milestones / Year in Review; Library views, filters, sort, pagination, series, curated collections; catalog search + Add Book from catalog (needs `/api/books/*` to accept bearer auth — web change, ask first); book page parity (reads list, read favorites, share card); timer on book page, target minutes, Finish Book from timer |
| Today | 🔴 | Almost everything: audit `components/daily/*` and build every widget + arrangement |
| Rituals | 🟠 | Week grid views, month/year, month review, group manager, connected rituals, categories legend, share |
| Routines | 🟡 | Practice stats view, step templates, images |
| Wellness | 🟠 | Goals editor + glance, weekly meal plan, saved meal library, ideas, nutrition, grocery sections/editing |
| Money | 🟠 | Period selector, spending filters/sort/day-by-day, splits, tags, plan matching, bill links, Debt Lab, No-Spend |
| Envision | 🟠 | Web tabs (Life Atlas · Visions · Bucket List · Inner Compass), Life Atlas planner, Visions boards editor, bucket completion/numbering/add, manifesto, collections |
| Journal | 🟡 | Guides, photos, memories, reviews, companion studio, import, tag manager, redate, continue-from |
| Mindspace | 🟠 | Board layouts + images, Spaces structure editing (sections, blocks, cards, templates, schedules) |
| Planner | 🟠 | Future Log, groups/filters/rail, Muse Marks, recurrence editor + scope, running list |
| Insights | 🟠 | Web panels (Across Muse, per-module insights, revelations, comparison, customize) |
| Whimsy | 🔴 | Astrology (Observatory), Tarot; Dreams encyclopedia/symbols |
| Stream, Profile, Future Log | 🔴 | Not started |

### Visual checklist (Phase 2) — differences recorded so nothing is lost
- RULE (Stephanie, 2026-12-07): containers keep one size; anything that can grow becomes a carousel or pages, never a longer card. Also reading = one book full-width card, otherwise 3 equal cover columns that swipe, max 10, then a See all tile (Library).
- THEMES (Stephanie, 2026-12-07, upset that themes looked nothing like the web): the page environment is generated from the web's own CSS, never approximated. scripts/generate-themes.mjs emits per theme `atmosphere` = {photo, bloom, pool, haze} resolved from themes.css + atmosphere.css (cascade: theme block > atmosphere.css :root), color-mix computed. Photo themes (Midnight Ballerina=astral, Pretty Toxic=nightbloom, Malibu Mugshot=bubblegum-baby, All-American Girl, Hot Summer Nights) show public/themes/*.webp (copied to native/assets/themes). Icon tiles = MuseMark formula (src/theme/mark.ts). Still open: layers are laid over a 3-screen page fixed to the screen (web scrolls them with the document); Disco's reflections/DiscoAtmosphere environment; materials.css card material per theme; star field density.
- Today now opens with the web's DailyEditHeader (greeting + stars, daily mantra, date pill, week strip) The web's "muse ✦" phone brand is intentionally NOT shown on native (Stephanie, 2026-12-07: wastes space).
- Module headers now match MusePageHeader (italic title + prismatic StarCluster + uppercase mantra/description). Number fonts: streak count and Today goal minutes are Fraunces 600 upright (web: font-editorial at type-numeric weight 620), never the italic display face.
- Books: Dashboard matched to screenshots (Recent activity ported from HomeV3: sessions + finished, 6 per page, pager, Note toggle) except the rest of Last 30 days; Library/Plan/Atlas not compared; PlansHeroArt scene missing; CoverCalendar styling; StatusChip.
- Everywhere else: screens use the shared design system, not their web compositions yet.

## CONTINUE HERE — Complete Fidelity & Parity Sprint (brief from Stephanie, 2026-12-07)

Standard: every web module, screen, section, widget, editor, filter, setting, state, animation and relationship belongs in native, visually and functionally faithful, compact by spacing only. Record per feature: Implemented · Automated tests passed · Staging verified · Visually verified · Real iPhone verified · Blocked. Commit each milestone; never push/deploy/touch Production.

Order: **1 Books (finish) → 2 Today → 3 Rituals & Routines → 4 Wellness → 5 Money → 6 Envision → 7 Mindspace, Planner, Journal, Insights, Whimsy (Astrology, Tarot, Dreams), Stream, Profile, Future Log, settings.**

### Session 8 (2026-12-07): persistent bottom bar + Books Dashboard from her web screenshots
- **Navigation shell:** ordinary modules now live in `src/app/(tabs)/` (same URLs), so the floating Today | Planner | Journal | More bar stays visible; More reads active inside modules (web moreActive); `backBehavior="history"`. Immersive screens stay at root (Journal conversation, task/event editors, runner modal). Bottom bar restyled as the web's floating rounded bar with prismatic icons and an outlined active tab with a star. **Not yet verified on device.**
- **Books Dashboard** rebuilt against Stephanie's iPhone screenshots of Muse Web: `ModuleNav` (glass pill section nav with icon tiles, no page title), one-row streak (`StreakPanel.tsx`), Goals card (rows with outlined prismatic icon squares, year cover shelf with dashed slots, month luminous bar, nested Today card), Currently reading (featured Current read + Also reading cards, Continue reading / + / ⋯), Up next (4 slots, NEXT badge, Plan a book), Your last 30 days (range pill + stat tiles + bars). Order matches the web. Still to match from the web below what the screenshots showed: the rest of Last 30 days and Recently finished/sessions styling. **Ask her for screenshots of any web screen before rebuilding it — they are the fastest faithful reference.**
- Metro gotcha: moving many route files can corrupt the running server's graph (500, `nullthrows`) — restart with `--clear`.

### 1. Books — next steps, in order
1. ✅ *Implemented (session 7), not run against a database:* `features/books/ReadingTimer.tsx` — start (auto shelf move via start_book_reading_timer, open read via ensureOpenRead logic), pause/resume, end sitting (finishing), long-stretch keep/trim (confirmedSince / correctStretch), save sitting (finishDraft → session record with its own sessionCommandId → clear timer only if unchanged), discard (restores status); running card at the top of the Reading Desk; Start chips launch it. **Test safely:** on Staging create a book titled "Timer test", Start → wait → Pause/Resume → End sitting → save page → confirm one session on web Reading Atlas and the timer cleared; then Start again and Discard; delete the test book (deletes its sessions). Not yet: timer on the book page, target minutes picker, Finish Book from the timer (web `finishBookFromTimer`), offline pending-command storage (web `storePendingTimer`). Original note: read first: `components/whimsy/Bookshelf.tsx` `timerAction` (start/pause/resume/finish/discard), `ReadingSessionCard.tsx`, `lib/whimsy/reading-timer.ts` (`readReadingTimer`, `startBookReadingTimer(client, bookRecord, bookRevision, timer, commandId)`, `saveReadingTimer`, `discardReadingTimer`, `saveBookReading` with `timer`), `lib/whimsy/books.ts` (`ReadingTimer`, `timerSeconds`, `closeRunningSegment`, `effectiveTimerSegments`, `clockLabel`), and `sittingClock`. Native home: new `features/books/ReadingTimer.tsx` + a store like `features/routines/store.ts` (server row is truth; AsyncStorage copy for offline). Show the running card at the top of the Reading Desk and on the book page; finishing uses `saveReadingPlan(..., sitting)` as the web does.
2. ✅ *Implemented (session 7):* streak card as the web's ReadingStreak (count, week hearts, '✦ N-day streak!' / 'Read today to keep it' / 'Best N'). Still missing: AlmanacWhisper text. Original note: Streak milestones + AlmanacWhisper text (`components/whimsy/ReadingStreak.tsx`, `lib/whimsy/reading-streak.ts` milestones).
3. ✅ *Implemented (session 7), not device-verified:* Reading Roulette (`features/books/Roulette.tsx`, port of `plans/Roulette.tsx`: sources with counts, fanned Tarot card-back deck that shuffles, reel timing 55+i²·2.4ms, card flip reveal with sparks, Keep → addToPlan, Draw again, Skip, empty reasons, Reduce Motion) from Reading Plan and the Dashboard; Tarot card back ported element-for-element (`features/whimsy/TarotCardBack.tsx`, finishes midnight/starry/hologram/rose/emerald; 'Match my theme' finish and the user's saved card-back choice not yet read natively — uses Midnight Gold); season motifs + month inks (`features/books/PlanArt.tsx`). Not yet: `PlansHeroArt` (books + moon + cat scene), StatusChip styling.
4. Atlas: custom date range + cover-calendar styling (`components/whimsy/atlas/*`, `CoverCalendar.tsx`).
5. Library parity (gallery/list views, filters, pagination, series, curated collections: `components/collections/*`), catalog search/add (needs `/api/books/*` to accept bearer auth like Journal — a web change: ask first).
6. Visual pass on all four tabs vs the responsive web.

### 2. Today — scope to audit before coding
`app/(app)/page.tsx` → `components/daily/*` (and `lib/daily-edit-data.ts`, `DAILY_EDIT_STACKS.md`, arrangement code from #241–245: phone and computer arrangements, hide). She named: Daily Edit, Today's Energy, priorities (Three-Star Alignment), intention + emoji, Little Rituals, movement, **water (complete: quick adds, Edit, Manage, Custom, progress, themed styling — `components/*Water*`)**, meals, tasks, events, daily reflection, plus Whimsy widgets, journal card, chapter card, celebrations — not exhaustive; list every rendered widget first.

### Status of this session's Books work (session 6)
Implemented + typecheck/tests/iOS export pass; **not** Staging-verified, **not** visually verified, **not** on a real iPhone: Dashboard (6 sections), Reading Plan, Reading Atlas, GoalSheet, SessionSheet, daily goal via `activeDailyGoal/targetOn`.

## Parity inventory (web vs native) — the rule for all further work

**Stephanie's direction (2026-12-07, durable):** Muse Web is the definitive design *and* functionality spec. Each native screen must carry over every tab, section, metric, carousel, chart, interaction and bit of whimsy of its web counterpart, adapted to iPhone by *tightening space* (padding, gaps, header size, horizontal use) — never by removing content, merging sections into generic cards, or inventing new layouts. Session 1–2 module screens are **scaffolding**: data wiring and writes are reusable, their layouts are not faithful. Method per module: read the web component tree + CSS → list every section → build the native equivalent → compare → update this table.

**Design foundation (2026-12-07, session 3):** card edges now use each theme's exact `--tone-card-border` CSS (angle + stop positions) via `linearSpec`; `src/components/CssGradient.tsx` renders the web's CSS gradients (linear, radial dots, conic); Appearance rebuilt as the web theme grid (`components/AppearanceChoices.tsx`); More is a capped, scrolling bottom sheet. Compiled and bundled only — **not yet seen on a device**; check the 14 previews (especially ISSYA BDAY radial dots and Disco Damage conic) against the web. Session 3b: selected-state gradients (each theme's `--selected-background` on selected chips) and the web's prismatic icon treatment (`<Icon prismatic>`) added. Card edges sit on cards as in `app/surfaces.css`; atmosphere keeps blooms + stars. Still to audit for the foundation: per-component web edge rules in `app/surfaces.css` (which elements get `muse-edge`), `--selected-background` gradients, prismatic icon tones (`components/PrismaticSvg.tsx`) vs native `IconTile`, sky/star details (`app/sky.css`).

Legend: ✅ complete & verified on device · 🟡 implemented, untested · 🟠 partial (data/CRUD exists, screen not faithful) · ❌ missing. Nothing is ✅ yet.

| Module | Web structure (source of truth) | Native today |
|---|---|---|
| Today / Daily Edit (**priority 2**) | Audit the rendered web dashboard + `components/daily/*` before building; she named Daily Edit, Today's Energy, priorities, intention, Little Rituals, movement, water (complete widget: Edit, Manage, Custom, themed styling), meals, tasks, events, daily reflection — list is not exhaustive. Known: arranged widgets (phone & computer arrangements, hide), priorities card w/ Three-Star Alignment, intention + emoji, mood/pulse, water, rituals, Day in Three, journal card, chapter card, Whimsy widgets, celebrations | 🟠 priorities, intention, plan, rituals, water, mood link; no arrangement, Whimsy widgets, journal/chapter cards, celebrations |
| Planner | Tabs Tasks · Intentions · Reflections (Agenda view Day/Week/Month/Future Log); rail, workspaces/groups/tags filters, running list, task cards, timers, recurrence editor with scope, Muse Marks | 🟠 Day/Week/Month/Task list, task & event details, Intentions & Reflections pages; no Future Log, groups, filters, rail, Marks, recurrence/scope editor |
| Rituals | Tabs Rituals · Routines; "The week at a glance", "This week's daily rituals" grid by group (week cells, legend, streaks), periods This week/This month/This year, Month review, Little Rituals, Your ritual groups (manage), connected rituals, categories, share | 🟠 groups list + week dots + detail; ❌ week grid composition, month/year views, month review, Little Rituals, group manager, share |
| Routines | Library, Quick timer, runner, Practice (week/shares/holds), session sheet, editor | 🟡 library, quick timer, runner, builder, recent sessions; ❌ Practice stats view, step templates, images |
| Wellness | Tabs Mood · Goals · Meals · Grocery List. Goals: Wellness goals + glance (water, steps, movement, nutrition). Meals: Weekly meal plan (MealWeek), saved meal library, meal ideas, macros, daily nutrition totals. Grocery: categories, quick-add, item editor, undo | 🟠 Mood (check-ins, pulse, Day in Three); Goals tab = water + movement only; Meals = one day's slots; Grocery = sections list; ❌ weekly meal plan, saved-meal library, ideas, nutrition, goals editor, steps |
| Books | Tabs Dashboard · Library · Reading Plan · Reading Atlas. Dashboard: Reading Desk, currently reading carousel, goals, choose your next read, stats/trends, milestones. Library: My Library (gallery/list, filters, pagination), series, curated collections. Reading Plan (monthly/yearly plans, reorder). Reading Atlas. Book page: reads, sessions, timer, share card | 🟠 Dashboard (year goal, reading, finished) + Library list + book detail/edit/log; ❌ Reading Plan, Reading Atlas, Reading Desk, timer, series, collections, share — tabs exist on web, **not yet in native** |
| Money | Tabs Overview · Paychecks · Spending · Recurring · Cards · Categories (+ Debt Lab, No-Spend). Overview "At a glance", "Coming up soon", "Every dollar is planned"; period Paycheck/Calendar month/Custom; Spending filters/sort/day-by-day; Recurring filters, bills & subscriptions; Cards this month, rates | 🟠 all six tabs present with CRUD; layouts not faithful; ❌ period selector, Debt Lab, No-Spend, splits/tags/plan matching, spending filters/sort |
| Mindspace | Sticky Board · Spaces (· Notes); board layouts (masonry/compact/list/date/tag), images; Spaces blocks/cards/templates/schedules/sections editing | 🟠 tabs present; board cards/checklists/tags; spaces check-off/add/delete; ❌ board layouts & images, Spaces structure editing |
| Envision | Tabs Life Atlas · Visions · Bucket List · Inner Compass (Chapters, Experiences, Collections, Manifesto inside) | 🟠 Aspirations/Bucket/Compass/Chapters segments; ❌ Life Atlas planner, Visions, bucket completion/numbering, manifesto, collections — tab labels not yet the web's |
| Journal | Workspace (conversation, guides, photos, continue-from, redate), archive/search, tags manager, memories, reviews, companions studio, settings, import | 🟡 conversation (greeting, replies, companion switch, finish, tags, summary), archive/search/filters; ❌ guides, photos, memories, reviews, studio, settings, import |
| Insights | Overview, Across Muse, per-module insight panels, revelations, period comparison, customize | 🟠 glance-only screen |
| Whimsy | Astrology (Observatory), Tarot, Dreams (Dreamscapes + encyclopedia), Fortune & Fun (hidden) | 🟠 Dreams log only; ❌ Astrology, Tarot |
| More | Web sidebar groups | 🟡 bottom sheet, icon grid, groups, visibility |

## Books rebuild — spec extracted from the web (start here)

Web entry: `components/whimsy/Bookshelf.tsx` (modes desk/plans/atlas/book; `dash` = Dashboard). Tabs: Dashboard · Library · Reading Plan (`/collections/plans`) · Reading Atlas (`/collections/reading-atlas`).

**Dashboard (`BooksHomeTop`, components/whimsy/goals/BooksHome.tsx + HomeV3.tsx, Goals.css, BooksDashboard.css)**, in order:
1. Reading streak (`ReadingStreak` + `AlmanacWhisper`) — `lib/whimsy/reading-streak.ts`, `daily-goal.ts` (GoalStreakDetail).
2. Up next (`UpNextCompact`/`UpNextCard`): `upNextQueue(entries, books, today, 8)` from `lib/books/up-next.ts`, entries from reading plans (`lib/books/reading-plans.ts`; web hook `use-reading-plans.ts` — port its read), shelf of covers with "Next" badge, month chip, "Spin a book" → Plans, empty state "Plan <Month>".
3. Goals (`GoalsCompact`): year challenge `challengeFor`/`challengeProgress` (`lib/whimsy/reading-challenge.ts`), month `monthProgress` (`reading-goals.ts`), daily goal; `GoalBar` pill ("n of N books · %"), `GoalCovers` row with checks; new/edit goal sheet (`NewGoalSheet`).
4. Currently reading = **Reading Desk** (`ReadingDesk.tsx`, ReadingDesk.css): per book cover, progress, Start timer, Log, Move (status), open book; timer card (`ReadingSessionCard`) when a sitting runs; empty state "Your next chapter is waiting." with **Choose your next read** (modal: To Be Read books → move to Reading).
5. Last 30 days (`Last30`), beside the desk on wide screens; stacked on phone.
6. Recently finished and Recent reading sessions (`RecentActivity`).

Reading Plan: `ReadingPlans` (variant full) — month/year plans, reorder (`reorder_reading_plan`, `move_reading_plan_book`, `add_reading_plan_books` RPCs), spin. Reading Atlas: `ReadingAtlas` (`components/whimsy/atlas/*`) — range, cover calendar by month, selected day, goals, challenge, session editing.

Native status (session 4): **Dashboard rebuilt** in `features/books/BooksDashboard.tsx`, in the web order — 1 streak (streakDetail; week dots), 2 Up next (upNextQueue over plan entries read with readPlanEntries; cover shelf, Next badge, month chip, Spin a book highlights a random pick, empty "Plan <Month>"), 3 Goals (challengeFor/challengeProgress year bar + read covers; monthProgress bar + planned covers; daily goal from a day goal), 4 Reading Desk (cover, page GoalBar, time read, Log/Move/Start, empty state + Choose your next read sheet), 5 Last 30 days (readingByDay bars + totals), 6 Recently finished shelf + recent sessions. Tabs are the web's four (Dashboard · Library · Reading Plan · Reading Atlas).
Gaps vs web in the Dashboard: **Start** opens the book (no native reading timer yet — `lib/whimsy/reading-timer.ts` start/save/discard to port); Spin highlights instead of the web's plans-page spin animation; streak milestones/AlmanacWhisper text not shown; daily goal uses a 'day' ReadingGoal, not the web's DailyGoal record (`lib/whimsy/daily-goal.ts`) — check; goal create/edit sheet (NewGoalSheet) missing. **Reading Plan rebuilt** (`features/books/ReadingPlan.tsx`, session 5): Month/Year with period stepper, plan shelf in order (year view includes that year's month plans, as `planRows`), finished progress bar, status counts, drag-to-reorder (`savePlanOrder`), add from library (`addToPlan`), move to next period (`movePlanBook`), remove (`removeFromPlan`), Spin a book (cycles the To Be Read books with haptics, lands on one, Open). Gaps vs web: spin is a cycling highlight, not the web's animation (compare `components/whimsy/plans/*`); plan art/month inks (`PlanArt.monthInk`) not applied; reordering year rows mixes kinds only for year entries. **Reading Atlas rebuilt** (`features/books/ReadingAtlas.tsx`, session 5): Month / Last 30 days / Year with stepper; totals (minutes, pages, reading days, finished) from readingByDay + completions; month calendar of covers (the day's longest session's book; ★ on finish days); year/30-day bars (tap a year bar to open that month); selected-day sessions (tap to log more for that book, hold to open it); finished in range; the year's reading challenge. Gaps vs web (`components/whimsy/atlas/*`): no session *edit/delete* of an existing session (native logs new ones only), no goal add/remove or challenge editing here, cover-calendar styling and atlas hero/strip not matched, custom date range missing. Books overall remains **partial**. Session 6: goal sheet (`features/books/BooksEditors.tsx` GoalSheet: year challenge via challengeFor, month books goal, daily minutes via the web's activeDailyGoal + withTarget so target history is kept) from Dashboard Goals and Atlas challenge; Dashboard daily goal now reads the web's activeDailyGoal/targetOn (it previously looked up a 'day' goal by date range — corrected); Atlas sessions editable/deletable (SessionSheet → saveWhimsyRecord/deleteWhimsyRecord 'sessions'). Still outstanding in Books: **reading timer** (Start; port lib/whimsy/reading-timer.ts start/save/discard + ReadingSessionCard), streak milestone messages, web Spin animation, Plan month art/inks, Atlas calendar styling + custom date range, device visual check. Verified: typecheck, iOS bundle. Not verified: anything on a device.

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

1. **Journal AI is live on Staging** (deployed 2026-12-07 from this branch; Staging had been on 464d6e7 = this branch's base, so nothing was overwritten; proxy.ts lets bearer requests through for /api/journal/ai only; verified: bogus token → 401 from the route, no token → login redirect). Test in Expo Go: greeting, multi-turn replies, finish → summary/tags, reopen.
2. **Faithful rebuilds — order set by Stephanie 2026-12-07: 1 finish Books, 2 Today (complete Daily Edit), 3 Rituals, 4 Wellness, 5 Money, 6 Envision, 7 remaining modules/advanced features.** Older ordering note: Books (add Reading Plan + Reading Atlas tabs, rebuild Dashboard with every web section), Rituals (web week grid + periods + month review + group manager), Wellness (Goals glance + editor, weekly meal plan + saved meals, grocery categories), Money (Overview sections + period selector, then each tab's web layout), Envision (web tab labels; Life Atlas, Visions), Today (Daily Edit widgets and arrangement). Use the inventory above; never ship a simplified substitute.
2. **Hands-on pass in Expo Go** (`npm run device`): walk every Data-connected row, create → edit → delete on iPhone and confirm on Staging web and back. Mark rows "CRUD verified"; fix layout issues (Dynamic Type, long titles, dark themes).
3. **Health migration (approved for Staging, not yet applied):** the Supabase CLI on this Mac is logged into an account that gets 403 on muse-staging, and the repo's `node_modules` CLI binary is broken (`npm rebuild supabase` leaves only `supabase-go`). Stephanie: `supabase login` with the Muse account, reinstall the CLI, then (`(sleep 20; echo staging) | npm run db:push:staging` — check pending migrations first), then build the HealthKit adapter after Apple Developer enrollment (HealthKit section).
4. Port next: Agenda month + repeat-scope editing; Journal settings (greetOnNew, analysisAuto) and memories; Books catalog search (needs the `/api/books/*` routes to accept bearer auth like Journal); Vision Boards (read-only viewer first); Astrology/Tarot/Dreams.
5. Keep ports in step: `features/routines/store.ts` ↔ `lib/routines/store.ts`, `features/mindspace/SpacesScreen.tsx` ↔ `components/lists/ListsStore.ts`, `features/journal/data.ts` selectors ↔ `components/journal/useJournal.tsx`.

## December 31: Journal rows, themes, Bucket List

- Journal History: search, filter and calendar share one row; the week range and count sit beside ‹ This week ›. Insights uses the same period row. The repeated page headings are gone (the tab names the page).
- `WaitingScene` (shapes in `lib/journal/week-view.ts`, shared with the web) replaces the second week constellation above an unwritten weekly reflection. Month and year keep their skies.
- Life Atlas → Your Year in Motion has "Themes across your words", a port of the web's `Themes.tsx`. It calls the same server route and only on a tap.
- Bucket List has no second box inside the container.
