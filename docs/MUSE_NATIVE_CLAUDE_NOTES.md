# Muse for iPhone: Claude's module-port notes

These notes cover the native modules Claude ported on `feat/native-claude-modules`, a worktree at `Muse-native-claude`. Codex keeps its own handoff in [MUSE_CODEX_NATIVE_HANDOFF.md](MUSE_CODEX_NATIVE_HANDOFF.md). Codex owns Rituals, Routines, Wellness, Money, Mindspace, Insights and Settings/Profile, and none of those modules were edited here.

**The rule for every screen:** copy Muse Web faithfully, from its real components and CSS. The only allowed difference is compactness.

Nothing here has been pushed, merged or deployed. Production has not been touched.

## Commits (oldest first)

| Commit | Module |
| --- | --- |
| `c22f534` | Books: Library V2 and the full Book page |
| `850ff8c` | Journal: settings, the journals manager and Companion Studio |
| `c9b88fc` | Envision: the full Bucket List (classic, cards and timeline views, editor, completion, settings) |
| `6f9b2c3` | Envision: Life Atlas, Design My Year, the aspiration editor and detail |
| `3fde4c4` | Envision: Inner Compass and My Inner World |
| `4d7867b` | Envision: My Chapters and My Experiences |
| `5d0f84b` | Envision: the Visions library, the board renderer and the Book reader |
| `f46faa3` | Planner: Intentions, with read-first chapters, the period guide and the Prompt library |
| `cf0dd64` | Planner: Reflections memory book, the Level 10 wheel, and links between Intentions and Reflections |
| `cf3085d` | Whimsy: Tarot Sanctuary (Reading Table, Interpretation Desk, Grimoire, Study Mode, Reading Journal) |
| `c728585` | Whimsy: Dreamscapes (Diary, Decoder, Symbol Encyclopedia, Atlas), replacing the minimal Dreams screen |
| `2c85246` | Planner: the Future Log (Agenda's year view) with Muse Marks, My Marks and the paint picker |
| `8f0f9db` | Envision: "Show in Future Log" in each Bucket List entry's menu |
| `70b394c` | Whimsy: the Cosmic Observatory (Horoscopes, Birth Chart and chart tools, Astrology Library, Cosmic Calendar, Cosmic Journal, My Cosmic Profile) |
| `0733742` | Envision: the Vision board editor (move, resize, rotate, pinch zoom, multi-select, undo and redo, layers, pages, the library, text presets, the Style inspector and board settings, autosave and a recovery draft) |
| `2f922d7` | Whimsy: Fortunes & Nonsense and Weekly Side Quests. Both stay hidden from navigation, as on the web, but their routes open. |

## How to check them

- Typecheck: `cd native && npx tsc --noEmit`.
- Unit tests: `npm test`.
- Preview without a server: run `EXPO_PUBLIC_MUSE_PREVIEW=1 npx expo start --web`. Every store in these modules has fixtures and keeps its writes in memory, so every flow can be clicked through.
- Never start Expo with `CI=1`; it turns off reloads.

What to look at in preview:
- **Planner:** `/planner` on the Intentions tab shows a filled month. `/planner?view=reflections` shows a filled week; add `&period=month` for the Monthly Edit.
- **Whimsy:** `/tarot`, `/dreams`, and `/observatory?view=forecast|chart|library|calendar|journal|profile`. The Observatory preview uses a real chart computed from `lib/astrology` (`observatory/preview.json`, Lisbon 1994-09-14 07:42) and the web's sample forecast.
- **Envision:** `/envision` with `?view=vision-boards`, `?view=bucket`, `?view=inner-compass`, and so on.

## Deviations from Muse Web

Each of these is deliberate and written down so it can be closed later.

**Uploads and editing that stay on Muse Web for now**
- **Photo uploads.** Native shows saved photos everywhere: Vision boards, Reflections, Bucket List and Experiences. Taking or uploading a new photo happens on Muse Web.
  - Reflections can still add a picture as an https link, which the web also accepts.
  - The app has no image-picker dependency yet. Adding one is the way to close this gap.
- **The Vision editor** is native: Edit on a board opens it full screen. These parts stay on Muse Web for now:
  - Adding or replacing a photo, cropping, making a sticker from a photo, and a photo backing or frame. The Inspector says so. Codex's image picker isn't committed yet.
  - Exporting a board, and converting or combining formats. Details still changes the format.
  - Snapping and guides, copying and pasting pieces, and the compass discovery links.
  - Resizing keeps a piece's centre fixed.
  - The font chooser lists fonts by name instead of drawing each in its own face.
- **Formatted notes.** These are edited on Muse Web.

**Drawing approximations**
- **Board finishes and patterns.** Glossy, holo and the other finishes are SVG light-gradient layers. Built-in patterns tile the 240px `.thumb.webp` raster.
- **Blur and glass.** Where native has no backdrop blur, a translucent surface stands in for it.
- **Cover art.** The conic layers on Experience and Chapter covers are omitted.

**Different controls on iPhone**
- **Modules can't be drag-resized.** Arranging uses move up and move down, as on the web's keyboard path.
- **Garden footer.** It isn't sticky.
- **Manifesto.** It has no print action.
- **Target month.** Where the web shows a month picker, it is entered as text.
- **Bucket List year colours.** They use fixed swatches.
- **Level 10 Life area colours.** The web's free colour picker is a 10-swatch palette. An area keeps its current colour even if that colour isn't one of the ten.

**Layout on a phone**
- **Toolbar.** Intentions and Reflections put the period title, ‹ This … › and the period control on two rows, so the four periods never crowd.
- **Month week guide.** It has two columns, the web's `auto-fit, minmax(130px, 1fr)` at phone width.
- **Level 10 Life bars.** Each area's meter sits under its name, the web's own ≤640px arrangement. The "rising" meter, gradient numeral and glow are kept.

**Whimsy**
- **Tarot card art** is bundled into the app. The face styles are colour matrices over that art rather than the web's CSS filters.
- **AlmanacWhisper and Share to Stream** are not ported (Stream isn't in native yet). The Birth Chart's "Share my signs" is left out for the same reason.
- **Popovers become Sheets.** The Daily Edit display options, the tarot and dream detail popovers, and the Observatory detail panels all open as sheets.
- **Dream intensity** uses 1–5 pills where the web has a range slider.
- **Birth time** is typed as HH:MM, because the native time picker steps in 5 minutes and a recorded birth time is exact to the minute.
- **Observatory density** (Appearance in My Cosmic Profile) is held for the session only. On the web it lives in local storage.
- **Charts are calculated by the server.** `astronomy-engine` isn't bundled into the app, so native calls `/api/astrology/charts`, `/calendar` and `/places`. In preview, only the natal chart has a fixture; the comparison tools say they need the server.

**Fortunes & Nonsense and Weekly Side Quests**
- **Hidden, as on the web.** `lib/module-visibility.ts` hides them, so there's no More entry. `/fortunes` (with `?view=cookie|oracle|prophecy|curiosity|collection`) and `/side-quests` open them, and the Fortune & Fun tab bar moves between the two, as on the web.
- **Copy** opens the share sheet, which includes Copy. The app has no clipboard module, so Copy and Share behave the same. The result text can also be selected.
- **Share to Stream** on keepsakes and completed quests isn't ported, because Stream isn't in native yet.
- **No sounds.** The seal and completion sounds (`lib/muse-sound`) aren't ported. The haptic celebration and the three-star constellation are.
- **The Daily Edit toggle** opens a small sheet, the same pattern as Dreamscapes.
- **Layout on a phone.**
  - The curiosity drawers and the six sealed invitations sit two to a row. The web uses one column at phone width.
  - The trail map runs down the page, with dashed links between stops.
- **The Oracle's charge** is a ring around the crystal ball and a small bar, with no `<progress>` element. The blur-in on the Oracle's verdict is a fade.

**Future Log**
- **Only the Future Log is ported from the Agenda.** The Agenda is hidden from the Planner tabs on the web too. Its Day, Week and Month views aren't in native yet. `/planner?view=agenda` opens `/futurelog`, and the month names don't link to a Month view.
- **Agenda settings** show only the Muse Marks toggle, the key and My Marks. The completed-task and canceled-event toggles don't change the Future Log, so they're left out. The choice is kept per device, as on the web.
- **Popovers become Sheets.** The editors and the "this day" list open as a sheet. There are no hover tooltips on the mini month.
- **Make it an event** opens a compact new-event form: title, dates, all-day or times, location and details. It has no recurrence, status or Google Calendar choice. The native app has no full event editor yet.
- **Times** are typed as HH:MM.

## Changes to shared code

| Change | Where | Why |
| --- | --- | --- |
| `@/components/MuseStar` resolves to `native/src/shims/MuseStar.ts` | `metro.config.js`, `tsconfig.json` | Lets shared `lib/vision-boards` code import the star path. |
| `MenuButton` is exported | `features/books/Library` | Reused by Visions and Inner Compass. |
| `useCelebrate` is exported | | Reused for celebrations. |
| `useRitualView` is used read-only | | Intentions links to rituals; Codex's Rituals store is not changed. |
| New module `features/futurelog/refs.tsx` | | Holds "Show in Future Log" (`FutureLogToggle`). |
| `GradientText` lives in `MusePrimitives` | | Used by Manifesto, Intentions and Reflections. |
| `useBucketEntries()` is exported | `envision/BucketList.tsx` | Intentions reads Bucket List entries. |
| Cover art reads the vision store | `envision/CoverArt.tsx` | A Vision keepsake cover draws the live board. |
| `PageToolbar` takes `todayLabel` | `planner/pages/kit.tsx` | Reflections says "Today", as on the web. |
| Planner reads `?view=&period=&date=` | `planner/PlannerScreen.tsx` | The links between Intentions and Reflections land on the right page. |
| The astrology API routes (`records`, `charts`, `calendar`, `places`, `comparisons`) authenticate with `apiAuth` | `app/api/astrology/*/route.ts` | They were cookie-only. `apiAuth` also accepts the app's Supabase bearer token, the same as the forecast and journal AI routes. Origin checks are unchanged for cookie requests. |
| A JSON `structuredClone` polyfill | `native/src/lib/polyfills.ts` | Hermes doesn't have it, and `lib/astrology/store.ts` uses it. Only installed when it's missing. |
| `zodiacPaths` is exported | `features/today/cards/CosmicForecastCard.tsx` | The Observatory draws the same zodiac glyphs. |
| `JournalKit` | `features/whimsy/JournalKit.tsx` | Shared journal hero, stats, invites and archive pieces for the Tarot, Dream and Cosmic journals. Stat labels shrink to fit rather than truncate. |
| Routes `/tarot`, `/dreams` (a folder with `[symbolId]`) and `/observatory` | `app/(tabs)`, `navigation/destinations.ts` | The More list opens them natively. |
| The icon generator also reads `components/ExtendedMuseIcon.tsx` | `native/scripts/generate-icons.mjs`, `icons.generated.ts` | Mark symbols such as plane, yoga and cake drew as the sparkle fallback. The extended icons Rituals' picker lists now draw correctly too. |
| `?view=agenda` redirects to `/futurelog` | `features/planner/PlannerScreen.tsx` | The web's links to the Agenda land somewhere real. |
| "Show in Future Log" menu action | `features/envision/BucketList.tsx` | The same action as the web's row menu. |
| Routes `/fortunes` and `/side-quests`; `fortune-fun` maps to `/side-quests` | `app/(tabs)`, `navigation/destinations.ts` | Still left out of More by `hiddenNavIds`, exactly as on the web. |
| The Vision store gains `Boards.latest` and `Boards.persist`; BoardPreview exports its piece renderers | `envision/vision/store.ts`, `BoardPreview.tsx` | The editor saves with revision checks and draws pieces with the same code as the viewer. |
| `/intentions` and `/reflections` render the same pages, with a back button | Standalone routes | They previously used the generic `PagesScreen`, which now has no importers but was left in place. |

## Still to do in this sprint

Every module on this sprint's list is ported: Books, Journal, Envision (including the Vision board editor), Planner, Whimsy (including the hidden Fortunes and Side Quests) and the Future Log. What's left is the deviations above, and Stephanie's own pass on a real iPhone.

## Journal: not complete (Stephanie, 2026-12-07)

The blank page (BlankHead, On This Day, week constellation, composer), the section nav and the journal/companion marks were ported in `980634c`. Journal is **not** finished. Open items:

1. **Save and AI reply, end to end.** Verify with the existing authenticated services. In the web preview (PREVIEW mode) creating an entry fails with `permission denied for table journal_conversations`; investigate why, without changing Production permissions or database policies.
2. **Real visuals with fixtures.** The streak flame, lit constellation stars and the On This Day line haven't been seen on screen: the preview's sample data has no entries this week. Check them with suitable test fixtures.
3. **Send stays on the page.** Muse Web writes and receives the companion's reply in the same conversation view. The current native Send opens a separate entry screen with the words: that change was not authorized. Restore the web's single-page behavior unless a real native constraint requires otherwise.

## Books: Reading Atlas (2026-12-07)

- `fc03fb0` Books & Milestones ported from `components/whimsy/atlas/BooksMilestones.tsx`; the Atlas toolbar follows `.muse-atlas-toolbar` below 640px (period chip menu, then the sections in one glass pill bar). `ChoiceMenu` gained optional `chip` and `icon` props (shared component, additive).
- Year in Review ported from `YearInReview.tsx`; Highlights (`Highlights3.tsx` OverviewHighlights) ported and placed in Year in Review and the Overview, whose plain stats card is now the drawn AtlasBand, as on the web.
- **Not ported, blocked:** Year in Review's "Make a keepsake". The web draws the image on a canvas (`lib/whimsy/keepsake` drawKeepsake) and downloads a PNG; native has no canvas and `react-native-view-shot` isn't installed (same blocker as Vision export). The button is left out rather than shown and broken.
- Overview shelves now follow the web: Top rated and Favorites (`TopRated.tsx`, `Favourites.tsx`: four covers a row, paged, each with its CoverGlow) and Vibes (EmojiBoard).
- **Still to rebuild:** in the Atlas Overview, the cover calendar, the reading challenge with Your goals, the four charts (Reading time, Pages read, RatingsByMonth, Books a month) and Reading by period beside Session history are still the older loose port; the Books Dashboard also needs its fidelity pass.

## Functional closeout — December 8, 2026 (branch `feat/native-functional-closeout`, from combined `25fd536`)

Worktree `Muse-native-functional`. Nothing pushed, merged or deployed; no hosted data touched.

- `ee2c628` **Bookshelf in Daily Edit.** Books no longer reads a separate `previewBooks()` fixture in sample mode: `loadBooks` uses `readWhimsy(supabase())`, which is the isolated local adapter in sample mode, so the Books setting "Show my current read on the Daily Edit" saves to and reloads from the same records. `patchWhimsy` writes Whimsy sample patches back to the adapter (`replaceSampleWhimsy`), so a reload keeps them. The generated sample set gains an enabled Bookshelf preference and a varied shelf; only the `whimsy` section of `sampleRecords.generated.json` changed (the generator's random ritual/meal ids were not regenerated). Test: `tests/native-samples.test.mjs` (switch off/on with revisions, stale write rejected, Empty clears Whimsy). Browser check: `native/scripts/check-books-bookshelf.mjs` (PORT=8133): on → off hides the card → on shows it → Empty has none → Populated again. A full page reload resets the in-memory sample set by design.
- `26a9cbb` **Daily Edit cards that said "visible" but never appeared.** Meals had no native card: ported `components/MealsCard.tsx` (slot rows, two editable meals and "+ N more", Add fields, Wellness badge + Manage, compact nutrition). Dreamscapes and My chapter render from samples (widget preference on; Chapter primary + shown on Daily; Chapter now reads the local adapter). Fortune is hidden on purpose by `lib/module-visibility.ts` ("fortune-fun", Nov 18); the web's Arrange lists it too. Cosmic Forecast in sample mode was fetching the hosted Staging forecast route; it now uses Astrology's `requestForecast`, which answers locally.
- `cbce5fd`, `662f3bc`, `a2e10a9` **Ritual orbs and Little Rituals.** Done orbs copy Rituals.css (group-accent completion gradient inside groups, farthest-corner radial shadow/highlight, inset light, wash glow as CSS box-shadows — RN shadow props drew squares on web). Little Rituals stops at 30rem with the list scrolling. Group rows on the Rituals page use `.muse-rg-row` cells (check only, 26px ring without figures).
- `e2bc345` **Card titles** sit 14px from the top (compact phone density) and centre with their actions; actions overlap the padding as `.card-heading` does.
- `17897a6` **Mood.** + Influence opens a small anchored panel (GlassPopover: search, 290px scrolling list, Create/Done), not a full screen; the Why? prompt is .95rem (the more specific Mood.css rule wins on the web).
- `af56294`, `a2e10a9` **Rituals page.** Week glance threads drawn behind the nodes (done = chart-1 → chart-3 gradient), remaining-track rings, today's star at any progress, glows without squares, more room under the score. Groups wear their chosen gradient on the mark and the glowing 7px side border, on the planning-container surface.

- `16938df` **Wellness opens on Mood** (as Nourish does with no view; Goals/Meals/Grocery stay tabs; the Daily Goals card's Open goes to `?tab=goals`). Routines drops the "My routines" heading above Quick start.
- `fe134f4` **Meal ideas and Grocery.** Meal ideas uses the Dec 4 phone layout from Nourish.css: one panel, each meal a small uppercase label tinted by its mark's tone, ideas as a dotted borderless list edited in place, an "Add another…" line. Grocery categories are glass panels with aqua capitals, 19px rounded checks, inline quantity, hairline rows and "+ Add item" opening a small capture (GroceryQuickAdd). The native-only grocery search is gone (Production has none).
- `cf485e9` **Meals day planner** follows MealWeek.css at phone width: strip with meal rings, gradient ring on the selected day, editorial weekday and today star, tinted gradient meal cards with macros and ⋯ (iOS action sheet: Edit, Move, Remove), dashed Add when empty. Not ported: the day's nutrition total under the planner, drag between days, Copy to other days.
- `7d78c48` **Insights** (`features/insights/Glance.tsx`) ports GlanceSections/Glance.css/GlanceGlow.css for week, month and year. Stephanie's two keeps: Year at a glance stays one row of twelve months (now gradient bars with average, days rated and most-chosen emoji, plus Production's key); Feelings across the year keeps its native chips and family bar. Known web-preview quirk: `GradientText` sizes from `onTextLayout`, which RN-web doesn't fire, so a gradient number can sit a little far from its unit in the browser; iPhone measures correctly.

- `90c40d9` **Books reading timer.** Sitting choice ported from BookSittingChoice (Open/Timed, 5–90 presets + custom, today's minutes vs the daily goal, estimated end, gentle haptic preference). TimerRecovery ported (keep / correct by stop time or minutes / discard that stretch only), replacing a hard-coded 30-minute alert. Timed sittings celebrate their target once. The local sample backend now implements the four reading-timer RPCs (revisions, command receipts, discard status restore); before this the timer failed silently in sample mode. Browser-verified at 390px: timed start → End → save sheet; 4-hour stretch → "I read for 40" → 0:40:00 saved; zero external requests.

**Books gaps found by comparing against Production (Dec 8), not yet done:**
- Reading Plan: per-book action menu (Open, Start reading, Move up/down/to top, move to another month), Gallery/List lineup views, Plan another month / Other months, year-by-month strip, Up next and daily-reading/streak rail, Add-books modal with catalog search and "Plan them for". Native has drag reorder, move to next period, remove, add from library and Spin.
- Book search: catalog search, editions and covers from other editions (BookSearch), "Add to a series" (AddToSeries).
- Sessions: "Log several sessions at once" (SessionRows paste/rows), session history paging and editing parity.
- Daily goal card (change/remove, last seven days) and New goal sheet ideas/months.
- Share a book card and Atlas keepsake export need an image-capture module (react-native-view-shot is not installed) — blocked on adding a dependency.
- Soft chime for timed sittings and all Muse sounds: native has no audio module (expo-audio not installed) — blocked on adding a dependency; Routines sound/Quiet shares this.

**Shared files touched (coordinate with Codex):** `native/src/features/wellness/*`, `native/src/features/insights/*`, `native/src/components/ModuleNav.tsx` (current tab = design-language.css radial washes in its NavMark inks; underline unchanged), `native/src/components/Icon.tsx` (IconTile optional `pair`), `native/src/features/today/DailyCard.tsx` (card padding/heading row), `native/src/features/rituals/*` and `native/src/data/sampleBackend.ts`, `native/scripts/generate-samples.mjs`, `native/src/data/sampleRecords.generated.json`. SVG radial gradients now also set `r`, which browsers need (rx/ry are native-only) — other screens using rx/ry alone look weaker in the web preview than on iPhone.

**Verified:** native typecheck; 27 native unit tests; 8 sample tests; iOS/Hermes export (12 MB hbc); local browser checks at 390px with populated samples (Bookshelf round-trip, Meals/Dreams/Chapter present, Mood influence create/select, screenshots of each changed surface; orb and tab compared with the web CSS rendered in Chrome). **Not verified:** a physical iPhone, her own account/theme, and Production side-by-side screenshots of the Rituals page in her theme.

**Not started from the functional brief:** Books Dashboard/Library/Reading Plan/Atlas functional gaps, reading timers and saved settings, Mindspace Spaces card appearance/templates/ordering, Routines paint/runner/sound/Quiet, account/settings actions.


## Stephanie's running list (Dec 8, from her phone review)

- [x] Rituals: "…" opens a small dropdown like Production, not a full sheet.
- [x] Rituals: checked-off state still looks chrome; use Production's gradient.
- [x] Rituals: group/edit screens have an unreadable tie-dye background; match Production's editors (easy to read and edit).
- [x] Rituals: everything behind "…" (settings, groups, edit screens) matches Production.
- [x] Insights: Week/Month/Year and the date picker on one line, as before.
- [x] Insights: subtitle "What grew while you weren't watching?" in the small font under the title.
- [x] All pages: enough top padding; the sample-data bar must not crowd the header.
- [ ] Books: Reading Plan, book search, log several sessions, daily goal card — matching Production exactly.
- Answered: Insights and Meals are React Native components, not web views.

**Done for the running list (Dec 8):**
- Rituals ⋯ (toolbar and each ritual row) and the period picker are small anchored dropdowns (`components/OverflowMenu.tsx`, the twin of MuseOverflowMenu: 230-wide glass popover, `.popover-choice` rows, destructive rows confirm inline). Row menu = RitualLifecycle: Move up/down, Move to a group, Pause/Resume/Archive/Restore from today, Delete permanently… (centered confirm with Archive instead).
- Ritual groups, ritual editor and entry editor open in `components/MuseDrawer.tsx` (the MuseDrawer twin: floating surface, title + ×, divider, no atmosphere) with Production's form pieces (`features/rituals/formParts.tsx`: .choice-button pills, muted legends, .small-label, inputs on --surface-control). Group editor = Production's GroupEditor: name, icon browser (search, categories, 76px tiles), Appearance (accent swatches + hex, collapsible Banner gradient builder with stops, angles, third color, theme mixes).
- Checked-off orbs keep the group-accent gradient but drop the dark radial shading that read as chrome (Stephanie's call; the CSS still lists those layers).
- Insights: the daily Insights mantra (lib/mantras) under the title; Week/Month/Year and the iOS compact date picker on one row, the ‹ period › stepper below. The compact picker is iOS-only, so the browser preview shows the row without it.
- **Shared change for Codex:** `components/Screen.tsx` header top padding is now `max(insets.top + 2, 14)` so headers never touch the Expo sample/account bar (no effect when a real safe-area inset exists). `OverflowMenu`/`MuseDrawer` are new shared components; reuse rather than re-create.

## Books functional pass (Dec 8, after the running list)

- **Reading Plan** (`801ed1a`): the web's `ReadingPlans` (variant full) on a phone — header, Your reading intentions, the year side cards, month lineup (gallery / drag list), Other months, year view by month; Add books, Spin to add, Start reading, Move/Copy/Remove/reorder through the same plan RPCs. Sample mode seeds plans locally.
- **Books dialogs** moved off the atmosphere `Sheet` onto `MuseDrawer` (solid surface). `MuseDrawer` gained an optional Cancel/primary footer (`onDone`, `doneLabel`, `doneDisabled`, `scrollEnabled`).
- **Book search** (`e47237c`): Add a book = `BookSearch` + Quick Add + Which edition? + Add with details (edition row). Account mode calls the web's `/api/books/*` with the bearer token; sample mode uses `features/books/sampleCatalog.ts` (no hosted calls). Series tab and series pages were ported later the same day (see below); Already read now opens Finish Book.
- **Log several sessions** (`565637a`): `SessionRows` + `LogSessionsSheet` (FinishBook's log context) from Log reading. "I finished the book with these sessions" is in Finish Book's log context (see below).
- **Daily goal**: the Dashboard's Today row follows `.muse-dv3-today` (gradient count, ✦ when met, empty "No daily goal · + Daily goal") and opens `DailyGoalSheet` (the web's DailyGoalModal: presets, custom, Remove). Reading Plan's Daily reading opens it too.
- **Shared change for Codex:** `components/DateField.tsx` has an optional `hideLabel` (caller draws its own label; default unchanged). The date itself is Apple's compact picker, which uses the system font on iPhone.

## Fonts, Finish Book, Series, account, Routines, Spaces (Dec 8, late)

- **Fonts** (`47fa2c4`): every TextInput, label and stray `fontWeight` now uses Fraunces (headings) or Plus Jakarta Sans (everything else). No system-font text is left in our screens. The only exception is Apple's compact date picker, which iOS draws itself.
- **Finish Book** (`6d28a04`): `features/books/FinishBook.tsx` ports `components/whimsy/FinishBook.tsx` for every entry point: add, shelf, last page, timer, log and past read. It covers current or past read, dates suggested from sessions, validation, opinion and pages. In the log context, the "I finished the book with these sessions" toggle is there.
- **Series** (`ef384cf`):
  - `features/books/SeriesPage.tsx` and the route `app/(tabs)/books/series/[key].tsx` port `SeriesRoute`.
  - The page has the hero, a progress card, a walnut shelf with fern and fairy lights, and a List/Grid view of the primary series. Quick add offers TBR, Reading and Read (Read opens Finish Book).
  - Also ported: stars, Manage (refresh, correct, remove), additional works, collections and box sets, and the Correct installments drawer.
  - Book search has a Books | Series tab. Series chips, badges and strip entries open the series.
  - Sample mode seeds one populated-only series, `sample-series-anne`. The catalog returns nothing there, so no hosted calls happen.
- **Account actions** (`c4ec0e9`):
  - `features/more/AccountActions.tsx` adds Export my data (share sheet on iPhone, download on web) and Delete account (type DELETE, then sign out).
  - Sample mode exports the local sample data. Delete is disabled there.
  - **Web change, needs Staging deploy before it works in account mode:** `app/api/account/export` and `app/api/account/delete` now accept the app's bearer token. Cookie requests still require a trusted origin.
  - Sign-in methods, Google Calendar and Stream still open the website.
- **Routines** (`7b41f4d`):
  - The runner is the Production one: the bead dial with a leading star, the five-control row, the Coming up card (Wait / Go now), the Up next rail and the step list.
  - The Summary covers results, marks, a note, "Keep it for next time as", Save / Save and keep / Discard, and celebrate.
  - Quiet (moon) is remembered on the device. Cues are haptics only: 3-2-1 ticks and a finish cue. The screen stays awake while timing.
  - Routine paint has a Colours drawer (Theme or PaintPicker, border and accents).
- **Spaces** (`4a071a6`):
  - Information cards draw their saved look: paint and strength, left stripe or full outline, emoji tile, and title style. Ink switches dark or light by luminance.
  - The card editor has Appearance (presets, background, border, emoji tile, title) and Save as card template.
  - Add to this space lists My card templates. Space settings has My card templates (rename, reorder, delete), plus Move earlier and Move later.
  - Sections and blocks have Move up and Move down.
- **Not ported / blocked:**
  - Muse sounds (routine cues, timer chime) need `expo-audio`.
  - Saving share cards and Atlas keepsakes as images needs `react-native-view-shot`.
  - Both need Stephanie's OK for `npx expo install expo-audio react-native-view-shot`.
  - Full Spaces ListView parity (drag reorder, half-width layout editing).
  - The web RoutineEditor's full layout.
- **Shared files touched:** `components/*` is untouched in this batch. Changed shared files: `data/sampleBackend.ts` (series seed), `features/books/sampleCatalog.ts`, and web routes `app/api/account/{export,delete}/route.ts`.
- **Verified:** native typecheck. Browser preview at 390px with populated samples: series page (list/grid, TBR add, Read opening Finish Book, Series search tab), export and delete drawer, routine runner (checkbox steps, timer, summary), and Spaces (settings, add a card from templates, appearance editor, save-template dialog). **Not verified:** a physical iPhone, account mode against Staging, and haptics (they only fire on a device).

## Side-by-side pass (Dec 8, night, after Stephanie's phone review)

**Her phone was on the wrong server.** The tunnel on port 8127 serves Codex's Muse-app tree, which has none of the functional-closeout work. This worktree's tunnel is port 8135. A quick check that you are on the right one: Settings → Privacy shows **Export my data**.

**Method.** The Production references are the real web components rendered with the same sample records and the real CSS and fonts at 390px: `HomeV3` for the dashboard, and `ReadingPlans` for the plan in both gallery and list. Computed styles were read from those renders, then ported.

- **Books dashboard** (`8d9be1c`):
  - Goals, Up next and Recent activity follow DashV3.css on a phone: 32px goal icons on a 14% accent fill, and a plain Today row until a daily goal exists.
  - Up next has month-tinted blank covers with Next and month tags, and light-pink dashed Plan a book slots.
  - Recent rows are surface-subtle with the glass border.
  - The streak strip is slightly more compact than Production's 59px, at her request.
- **Goal sheets:**
  - New goal is the web's NewGoalSheet (ideas, timeframe, period, number, every month) and saves like `Bookshelf.saveGoalDraft`.
  - Goal and daily goal now open as compact bottom panels via the new `MuseDrawer compact` prop.
  - The "undefined is not a function" she hit is on the old server (Codex's tree has a different daily goal sheet). Here, the save works in the browser preview. It has not been verified on a phone.
- **IconTile** (shared): the top hairline moved inside. On iOS, a top-only border on a rounded gradient drops the rounded clip, which showed square corners on the tab icons.
- **Reading Plan** (`16ae5fd`):
  - Cards use the theme's gradient edge and Production's two radial washes, so the lineup is mostly white, not green.
  - Blank covers take the status colour. The Add a book tile and the Other months rows follow the month ink.
  - List rows put the drag handle on the left via the new `DraggableList handleInRow`.
  - The This year / streak / reads row is removed (her decision: the Atlas has those numbers).
- **Mindspace** (`39b5998`): `MindspaceArchive`, `SearchPlus` and `FilterPill` put Sticky Board and Spaces each in one archive container: hero, search with + beside it, filters, tools, then the cards.
- **Book page:** the progress numeral is no longer clipped (no nested 24pt Text in 14pt Text).
- **Packages:** `expo-audio ~58.0.12` and `react-native-view-shot 6.1.1` are added to `native/package.json` and copied into the shared `node_modules`. The lockfile is not regenerated (no `npm install` was run against the shared tree). Neither package is wired up yet.

**Shared files touched:** `components/MuseDrawer.tsx` (compact), `components/Icon.tsx` (IconTile highlight), `components/DraggableList.tsx` (handleInRow), `native/package.json`.

**Still open from her list:**
- Library and Reading Atlas (the book details under each cover) have not had the side-by-side pass.
- Book details is close but not compared line by line.
- Sounds and image saving are not wired yet.
- Sample mode searches only the small sample catalog; live catalog search needs account mode.

## Dec 10 (Claude)
- Stream of Consciousness ported (4610906). Sample mode uses a local social backend (native/src/data/sampleSocial.ts); account mode keeps the hosted RPCs.
- Money follow-ups (bfebb0a): OverflowMenu stays on screen and scrolls; ChoiceMenu matches MuseChoiceMenu (search, colour dots, small chip); Paychecks heading removed; Recurring details open in place with Production's ⋯ actions; Recurring summary is an even 2×2.
- Open: Spending header numbers clipped; transaction category chip beside the name; Cards 2×2 + carousel; Debt Lab Progress/Payments/Insights; My Profile and Friends.
