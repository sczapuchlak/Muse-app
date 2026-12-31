# Muse product rules

Approved product direction. Implementation status lives in FEATURE_SPEC.md.

## Native recovery — approved direction, December 6, 2026

Muse iPhone preserves the actual existing web application's hierarchy, layouts, features, themes, artwork and interactions. It is not a redesign or simplified companion. Compact spacing is permitted; compactness must not remove or reorganize content. Stephanie explicitly approved omitting the top Muse logo in native and extending the theme atmosphere across the whole screen; controls still respect device safe areas. The native Daily Edit greeting is “You are magic, {first name}.” (Stephanie’s requested copy: “You are magic, Stephanie.”), with the existing editorial style, original greeting size and inline stars; do not shrink it to force one line. Native calendars that pair a date picker with the shared Monday–Sunday strip place one pair of date-step arrows alongside that strip instead of repeating them around the date. Native bottom navigation stays fixed while scrolling and spans the full screen width, with its home-indicator padding inside the bar. These adaptations are native-only; Muse Web and Production remain unchanged. Technical implementation and verification status: [MUSE_NATIVE_HANDOFF](MUSE_NATIVE_HANDOFF.md).

### Native mobile density refinements — approved from Stephanie’s screenshots

- Keep Muse’s themes, glass, gradients, typefaces, artwork, section names and data behavior. Use the Riot Club screenshot as a density reference only, never as a replacement visual language. Tighten container padding, navigation tracks and unused header space; keep the dashboard greeting at its original size.
- Planner day cards use the remaining viewport down to the persistent nav, with a small gap. More tasks may grow the document; do not crop them to force a fixed height.
- Journal preferences belongs in the same full-width toolbar as journal, companion and New entry. The purple journal selector visibly says Journals; journal and companion selectors share the available row width, instead of an icon-only journal selector beside an oversized companion dropdown. An empty workspace fits the remaining phone viewport; longer writing/conversations grow naturally. The Journal week constellation keeps its full-width web proportions; do not shrink the drawing with a height cap to make the container compact. Mic/photo/Send stay in normal card flow, not sticky over earlier words. Very short viewports may scroll rather than hide content or controls.
- Other module settings belongs across from the title at top right. Cosmic Profile is a compact top-right zodiac control with a readable Profile label; full details remain in its accessible label/title and original profile modal, and the header stars sit directly beside “Your little corner of the cosmos.” The extra “Local sky. Personal meaning.” line and its empty row are omitted on native.
- Books keeps one featured Current read and two Also reading cards side by side in the existing paged carousel, with swipe and previous/next access. The card must not grow taller as the reading list grows. Life Atlas’s phone hero stacks its copy, constellation and three count cells so labels never overlap.

“Be the muse of your own life.”

“Your plans, your rituals, your feelings, your future.”

“A little space to keep growing, exploring, and becoming.”

“Elegance in the structure. Magic in the details. Joy in the experience.”

## Philosophy

**Structure first, whimsy second.** Muse is structured like a premium productivity application, personal like a paper journal, and magical through atmosphere and interaction details. It is sophisticated, feminine, colorful, expressive, editorial, and delightful to use without sacrificing hierarchy. Whimsy decorates information architecture; it never replaces it.

Avoid generic AI dashboards, arbitrary floating cards, random gradients on generic controls, muted-purple-everything, purposeless decoration, and disconnected mini-apps. Deliberate grids, alignment, hierarchy, spacing, responsive behavior, and reusable components are required.

## Ownership

Daily Edit is an orchestration/surfacing layer, not the canonical owner of everything it shows.

| Owner | Canonical concepts | Daily Edit relationship |
| --- | --- | --- |
| Planner | Tasks, planning dates, due dates, scheduling, organization | Bounded preview for selectedDate |
| Nourish | Meal planning/assignments, saved meals, groceries, optional nutrition | Assigned meals and known totals for selectedDate |
| Rituals | Habit definitions, recurrence, history, streaks | Relevant daily rituals (planned) |
| Mood | Emotional check-ins, vocabulary, influences, emotional history | Daily check-in and independent Day Pulse |
| Money | Paychecks, allocation intent, spending, bills, card snapshots/payments | Future relevant summaries |

Never create disconnected duplicates because information appears on multiple pages. Planner owns plannedDate; plannedDate and dueDate are separate. Rescheduling is not failure, does not change dueDate, and does not duplicate a task. Events remain distinct from tasks.

## Planner context

Planner is a planning environment: **global Muse navigation → Planner planning rail → rolling three-day planning canvas**. The secondary rail is a staging/source area, not “Day 0” or a second app navigation. Desktop uses a bounded 260–320px rail beside a flexible day canvas. The rail is visibly named **Task List** and is the board's pinned source (approved #79 §12 redesign, 2026-11-06): its own header (title, count, workspace switcher, search, Filters, and To plan / Overdue / Scheduled / All scopes), dense grouped rows with a Schedule action, and bottom-anchored quick task creation. Search and Filters apply to the list and the days. New workspace/organization management lives inside the workspace popover; no persistent Unscheduled label/count, helper copy or standalone New workspace action. Today/previous/next and Board Settings live in a secondary toolbar below the shared header; search and Filters live in the Task List header (superseding the earlier toolbar placement). The workspace menu includes existing contexts, counts, selection and New workspace/organization management. Workspace answers “Which world am I planning from?” Groups/tags classify/filter within that context. Selected workspace scopes the source pool and canvas. Secondary group/tag/status filters live behind one compact Filters control in the secondary planning toolbar; compact search and filters refine the relevant task set. Workspace selection lives with the task pool, never as a permanent board-toolbar filter. The canvas divides available width between three useful columns, reducing to two when needed. Mobile focuses one day and opens Task List in a sheet with the same source semantics; never stack an oversized desktop rail above microscopic day columns.

Planner customization (#87): Muse Marks are visual metadata on dates and records. Custom Marks (colors, gradients, meanings, saved styles) never change task status, scheduling or completion. Custom Checklist, List and Notes sections are Planner-only content: they are never tasks, habits or other module records, and checking one off completes nothing elsewhere. Hiding, restyling, removing a section from the layout, or deleting a Saved Section template never deletes written content; only an explicit, confirmed "Delete section and its content" does. Decoration (stickers, dividers, header styles) stays separate from functional Marks.

Planner → Tasks offers two views of the same records, Scheduled Board and Running List (#81). In the Running List, a task needs no date and the week strip shows the real completion day (×) separately from the planned day (○). Any day up to today can be marked done, and its × reopens the task. The Running List's manual order is its own and never changes dates or the board's order. Tasks can be captured unscheduled from the rail or planned directly in a day; both workflows create the same canonical task type. Today returns the rolling window to today; previous/next shift by one day, independent of calendar weeks. Moving or reordering a task preserves its ID, due date, and completion. Daily Edit continues to surface a bounded subset of the same Planner-owned records. Planner now uses the approved fixed page mantra “THE ART OF GETTING SH!T DONE” below its title; the old eyebrow/support pair is retired.

## Ritual semantics

Rituals owns user-created groups, definitions, recurrence, dated logs and streak/adherence semantics. Checkbox, numeric, duration and weekly-target rituals are distinct measurement types. Recurrence supports daily, one weekly weekday, or selected weekdays. A Monday/Wednesday/Friday schedule ignores Tuesday/Thursday for adherence and streaks. Dates before a ritual starts are not applicable.

Ritual daily states are durably distinct:
- **Complete:** target met, including a checked checkbox or a numeric/duration value at or above goal.
- **Partial:** positive recorded progress below the target; meaningful progress, not failure.
- **Missed:** explicitly recorded not done; never inferred merely because a day ended.
- **Unknown / not logged:** a past scheduled opportunity without a record; missing data, not confirmed failure.
- **Not scheduled:** neutral/not applicable, excluded from adherence and streak opportunities.
- **Upcoming:** scheduled in the future, not yet an outcome.

Today may also show an open/unlogged entry point. Historical cells remain editable: complete, enter partial quantity/duration, explicitly mark missed, or clear a log back to missing. Saving zero is an intentional record of not done; clearing removes that record. No background process converts unknown days to missed.

Full-completion streaks count confirmed goal completions on scheduled opportunities. An open or partial current day remains in progress; an explicitly missed current day closes confirmed continuity. A past unknown or partial day cannot establish a confirmed full-completion streak, but is not reclassified as failure. Separate state counts remain available for future analytics; do not silently treat unknown as zero in rates or averages.

Weekly targets accumulate dated quantities across a week. Eligible days are logging opportunities, not separate daily obligations; missing eligible days must not become seven individual failures. Weekly-target streaks count consecutive qualifying weeks; other rituals count consecutive scheduled opportunities. Weekly goals and daily completions must not be collapsed into a misleading completion rate.

Schedule, goal and measurement changes must preserve historical meaning. The current Rituals MVP freezes these while logged history exists; effective-dated schedule/goal changes are planned. Milestone celebrations occur only on meaningful recurrence-aware threshold crossings, not every completion, and do not replay after undo in the same streak.

## Daily Edit

A date-based command center: What matters? What am I doing? How am I caring for myself? How am I feeling? selectedDate controls priorities, tasks/events, movement, water, meals, mood, and eventually rituals. Backdating is intentional. Dashboard collections must be bounded: movement/emotion/tag libraries use overflow and management surfaces. Planner preview limits are configurable (initially three events/five tasks), with accurate totals and links into Planner.

## Mood and insight semantics

Mood is a top-level pill inside Wellness, alongside Plan, Saved Meals, and Grocery List; Wellness remains the sole main-sidebar destination. The existing Mood experience and date/period records stay canonical. Legacy `/mood` links redirect to the Wellness Mood view with their date query preserved. **Mood is the first Wellness section and the default landing view** (approved by Stephanie, superseding the earlier Plan default); meal links (Daily Edit Meals, Insights) name `view=plan` explicitly.

Feelings answer “What am I feeling?” Influences answer “What might be shaping it?” Day Pulse answers “How am I doing?” Keep them analytically separate; never collapse them into one score. Energy, stress, and overall day are independent optional 1–10 values. Missing is not zero or negative. Relationships between mood, influences, habits, and movement may be compared statistically; correlation never establishes causation.

Capture structured data when useful: movement frequency, adherence/streaks, weekday emotions, influences, energy/stress/day trends, spending categories, plan versus actual, custom periods. Analytics should be colorful, satisfying, and statistically honest, supporting week/month/custom ranges where appropriate. Most Insights should use deterministic analytics. Muse does not require an AI product integration.

## Technical direction and privacy

Approved stack: Next.js, React, TypeScript, Tailwind CSS, Supabase PostgreSQL/Auth/RLS, Vercel, PWA, private GitHub repository. The local database foundation and private authentication are implemented; domain UI persistence, hosted deployment and PWA installation remain planned. Independent private accounts are the ownership model; never treat the fictional Stephanie UI profile as the authenticated identity.

Preview/staging uses test databases/data; production uses real databases/data. One codebase/repository, separate environment variables/databases. No account numbers in Money. No persistence of prototype domain records yet; Muse Magic, Notes pane and optional Cosmic Forecast preferences may use localStorage. Theme, glass material and an applied Theme Atelier remix sync to the signed-in account (`appearance_preferences`), with this browser's copy kept for instant first paint and offline use.

## Evolving decisions

Update these documents for approved durable decisions. Label implemented versus approved/planned versus future/exploratory. Do not promote brainstorming to product requirements. Preserve approved behavior unless explicitly changed.

## Bounded movement shelf

Selecting an overflow movement promotes it into the fixed quick shelf and demotes a least-recently-used unselected choice where possible. This never adds a chip slot or clears another selection. If selections exceed shelf capacity, their names remain visible in the compact summary; a More count alone is insufficient. Explicit pinning/preference controls are future direction, not a reason to grow the dashboard.

## Visual system decisions

Crystal and Frosted are shared optical materials, not layouts. Both preserve geometry and component hierarchy across Daily Edit, Planner, Rituals and Nourish. Atmosphere is system-wide and strongest in open/header regions, while dense data stays calm. Neon Hangover! is near-black neutral charcoal/graphite with vivid LED-like pastel light, never a navy/teal base. Reusable interaction feedback respects reduced motion and never changes task/ritual semantics.

## Nourish ownership and organization

Nourish owns dated meal assignments and a separate reusable saved-meal library. Daily Edit reads and edits those same assignments, filtered by selectedDate; it must not maintain a separate meal list. Assignments support breakfast, lunch, dinner and snacks, including more than one entry per slot. Quick free text is a first-class meal, with an optional note and optional saved-meal reference. Nourish has three related but separate experiences: Plan (what and when to eat), Saved Meals (ideas intentionally kept for reuse), and Grocery List (what to buy). A saved meal is a lightweight reusable name, multiple meal types, optional note/link and optional nutrition defaults, not a recipe. Breakfast/Lunch/Dinner/Snacks are reusable metadata; one saved meal can belong to several types without duplication. Recent Meals reflects recent occurrences regardless of whether saved; it is not the intentional library.

Moving preserves assignment identity and changes date/slot/order. Copying creates a new assignment identity for every target date. Assigned names/notes/nutrition are snapshots: changing or removing a library item does not silently rewrite or erase an existing plan. Library deletion clears its references while retaining planned content. The initial week is Monday–Sunday; mobile focuses one selected day rather than compressing the full desktop view. Domain records remain session-local. Recipes, pantry inventory, automation and external food services remain future/exploratory. Manual groceries and optional nutrition are now part of the prototype.

## Daily Edit actions and fixed routes

A source badge identifies ownership and is informational; Manage is the separate action into broader module/category management. Edit changes a particular record, while Settings is configuration. Apply these roles where meaningful, without forcing a badge or Manage action into every card. Today's Plan uses a Planner badge and date-specific Manage link; Meals uses Nourish. Movement has Manage without a redundant badge; Water has Manage for goal/quick amounts and Edit for the day's quantity. Mood and Day Pulse gain no invented management action.

Navigation destinations use dedicated fixed routes. Implemented modules have their own page; future destinations reuse the clearly labelled placeholder presentation. The former generic `[module]` URL-param route is obsolete and removed. Unknown paths return 404; do not retain dynamic routing merely to render a finite navigation registry.

## Optional nutrition and shopping

Nutrition tracking in Muse is optional context, not the center of the experience. Calories (kcal), protein/carbs/fat (g) may be entered independently; none blocks meal creation. Accept finite nonnegative decimals. An entered zero is known; blank is unknown. Saved Meal macros are reusable defaults copied to a specific occurrence. Occurrence edits never silently change the template, and template edits never silently rewrite historical meals.

Daily totals sum known values across all entries and disclose incomplete data, including per-field coverage. No data means no summary, not a row of zeroes. Daily Edit retains a compact summary; full Nourish displays four fields. Do not infer calories/macros from names or add lookup, barcode, micronutrients or diet scoring. Insights may describe known planned nutrition with explicit coverage; this is never confirmed intake. Targets are FUTURE/EXPLORATORY.

Grocery List is a manually maintained shopping companion with stable item and section IDs, item name, optional quantity/note, completion and removal. Group by shopping section; checked items remain visible and recede until explicitly cleared. A future optional Saved Meal → Grocery List connection is APPROVED/PLANNED; no ingredients are required, generated or inferred. Custom section management is planned; pantry/inventory is not part of this feature.

## Vivid color and Pretty Toxic! balance

Muse is not a muted productivity product. Its structure is sophisticated and restrained, but its color identity is vivid, luminous and joyful. Atmospheric color may be soft and dimensional; interactive and magical accents use deliberate high-chroma pops, like small sources of light. Sophistication comes from controlled distribution, never automatic desaturation or globally lowering accent opacity.

Pretty Toxic! combines BOTH teal/peacock/emerald and wine/black-cherry/garnet/raspberry/rose. Its header composition is cool left → dark dimensional center → prominent warm upper-right → cool lower-right, with subtle rose bleeding toward the center. Warm light must also appear in functional accents. Avoid tomato/orange-red, brown-maroon, Christmas blocking and monochrome green. Midnight Ballerina! is electric blue/cyan cosmos; Curses! keeps blue/violet/fuchsia refraction; Neon Hangover! is almost-black neutral graphite with intensely luminous aqua/mint/lilac/periwinkle/hot pink/peach points, without genre-specific cyberpunk UI.

## Celestial heroes and stable pickers

Every primary Muse module uses a distinct abstract cosmic environment. Shared theme-aware nebula, aurora, haze, refracted light, cropped oversized forms, distant particles and occasional official MuseStars overlap/fade through the whole hero. Copy and controls inhabit the cosmos; never enforce copy | centered illustration | controls or draw literal constellations, maps, atoms, vines, currency or module clip art. Variation comes from composition/scale/direction/density, not a new literal object for each module. Readability and functional hit areas dominate.

Approved atmospheric composition: Daily Edit is a personal morning sky; Planner is directional light; Rituals is rhythmic circular haze; Nourish is organic replenishing light; Mood is a multicolor emotional aurora with morning/evening check-ins shared with Daily Edit; Money is agency/momentum through refraction; Notes is the functional tag-first writing workspace with sparse surrounding thought-like light. Insights is the shared, deterministic reflection layer over those canonical sources, not another record owner. Primary module supporting copy uses a personal mantra, never a product description.

Theme is global app configuration: the fast picker belongs near Appearance/Settings in the sidebar, with a compact orb when collapsed. Mobile reaches the functional Appearance page through More. Desktop switching stays within the current module; there is no duplicate top-bar picker. Daily Edit’s three-star flourish has a normal-flow safe zone beside the header copy, separate from the date/week column. No theme picker or literal profile constellation occupies hero space. Cosmic Forecast is an optional full-width Daily Edit content card immediately after The Daily Edit heading and before Priorities, with manual zodiac settings; live horoscope retrieval remains unconnected. Broader zodiac personalization remains FUTURE/EXPLORATORY. Sidebar logo stars stay independent, with no connector through branding or collapse control.

Substantial searchable pickers use persistent search/filters, one scrolling results region and persistent confirmation. The Mood feeling picker is a responsive native modal; no scrolling header, whole-dialog scrollbar or second vertical results scrollbar. Preserve vocabulary IDs, quadrant meaning, selection and focus accessibility.

## Ritual completion presentation and daily progress

Progress visualization answers “How far did I get?” Completion answers “Did I finish?” Partial quantity/duration uses a ring/value. Completed quantity/duration uses a luminous theme-gradient orb with the achieved value centered and a small high-contrast neutral badge with a white check. Binary completion uses the same orb with a centered white check. Completion is richer than partial progress, without a full/double ring. Preserve actual values and accessible goal/completion labels. Missed uses ×, unlogged/unknown an open indicator, not scheduled a neutral dash, and upcoming the subtle future affordance. Underlying log states/history do not change.

The Ritual week strip shows full completed scheduled daily goals / scheduled daily goals. Partial remains a separate state and does not receive full completion credit; no new fractional-adherence model is introduced. Future days and days without daily obligations have no 0% bar. A day with at least one daily obligation and all such goals met earns a golden AchievementStar; undo removes it, and initial loading does not celebrate seed history. Weekly-target logging days are not daily obligations: weekly goals and their completion remain separately visible. Unknown past records remain Unknown, never reclassified as Missed by this progress view.

## Compact Planner interaction rules

Desktop Task List and dated containers have a stable shared structural height, independent of workspace or task count. Source tasks stack naturally from the top and scroll within their own area; workspace controls remain at the top and quick capture stays anchored at the bottom. Do not resize the shell or grow the whole page when switching contexts. Mobile uses the sheet/focused-day composition rather than inheriting the desktop height.

A shared task card has two default scan rows: completion/title/stopwatch, then clickable workspace/group classification with tags alongside/right where space permits. Estimates, due dates and other scheduling/subtask facts remain in Details rather than separate card rows. A future display preference may opt due-date preview back in; no preference UI is implemented yet. Timing expands inline with tracked/estimated time clearly separated and reuses the one canonical running timer; collapse never resets it. Workspace and Group remain distinct; reclassification preserves task identity and clears incompatible group references. Native/system select menus do not belong in primary Muse UI; use shared labelled, keyboard-accessible Muse controls.

Tasks remain draggable from non-interactive card areas, without permanent drag handles or Move links. Buttons, checkboxes, classification and timer controls do not activate drag. Full Task Details retains deeper fields, manual date/Move/return-to-Inbox and keyboard reordering. Rescheduling never implies failure.

## Multicolor functional palettes

A theme’s secondary and tertiary colors must participate in functional interactions, not just backgrounds. Allocate deliberate semantic roles to primary actions, secondary filters, information/links, active navigation icons, completion, progress, focus/hover edges and decorative points. Do not make every control rainbow or stamp one accent onto every interaction. Curses! combines cyan/blue navigation/information, violet actions/filters and fuchsia completion/progress accents. Pretty Toxic! combines teal/emerald selection/information with rose/berry actions, links and filter states. Preserve their established atmospheric backgrounds.

## Nourish capture and density

Saved Meals is a compact reusable library, with visible Edit and secondary link/removal in an overflow menu. Search combines with overlapping meal-type filters. Macros appear only when recorded, including explicit zero; notes stay short. Grocery List is category-first, not a large form: scoped Add opens a focused name field and Enter captures it into that category. Global quick capture defaults to Unsorted; quantity, notes and reassignment are optional secondary editing. Checked items remain until explicitly cleared. Starter shopping categories are replaceable sample organization, not a required personal taxonomy.

## Money ownership and accounting

Money is a manual, paycheck-centered system: income event, allocation intent, spending transaction, bill obligation, card snapshot, card payment, category/subcategory, contextual tags and reusable paycheck templates are distinct canonical concepts. Six sections—Overview, Paychecks, Spending, Recurring, Cards, Categories—share one store. Bills remain integrated into Overview/Paychecks; Recurring is the sixth Money subview, not a global navigation destination. No budgeting ideology is imposed; allocation groups are user-owned.

Update 2026-11-17 (approved by Stephanie): paychecks are planned by category and optional subcategory; planning (allocation) groups are retired from the app but their stored records are preserved. Categories and subcategories can be deleted; records that used them stay, without that classification (archive remains the way to keep a category for history).

Update 2026-11-17 (Stephanie's reconciliation spec): one transaction ledger, several views. A paycheck plan's Actual is computed from recorded transactions (linked, bill-funded, or matched by category within the paycheck period) or is a manual amount, never both. Bills are occurrences of a one-time bill or of a Recurring definition shown in Bills; each date has its own paid/partial/unpaid status from linked payments or an explicit Mark paid. Recurring definitions, bills and Mark paid never create spending. Transfers between your own accounts are not spending.

Paycheck periods may cross calendar months and are distinct from month/custom reporting. Periods filter dated spending and relevant charts; card balances reconcile independently from the explicit dated opening balance and recorded purchases/payments. Expected income is never presented as received income. Blank optional amounts/APR/limits/actuals mean unknown; entered zero remains known. Unallocated money is valid, overallocated money is explicit and nonjudgmental. Only a positive fully assigned income basis earns a golden AchievementStar.

A card purchase is an expense once. A later card payment is debt settlement/transfer, **never another expense**. Card payments have separate records and never enter spending/category totals. Each card requires a user-entered opening balance at the start of an explicit local date. Purchases/payments on or after that date affect its current recorded balance; earlier records remain history without another balance effect. Editing/removing records or the opening basis recomputes from authoritative records; no bank balance is inferred. Bill paid status alone does not manufacture a transaction. Allocation actuals use explicitly linked records or an explicit manual amount; do not silently guess links from category names.

Transaction splits preserve the original total: underassigned money remains visibly Unassigned; overassignment is rejected, never silently altered. Categories/subcategories classify spending; multiple tags describe its context. Archive categories/tags to preserve stable historical references. Paycheck templates copy allocation intent and optional expected income, not actuals or dated outcomes. Editing an instance never edits its template; saving back is a deliberate action. Money records are authenticated, user-owned Supabase records using exact USD cents. Accounts start empty; sample fixtures are never imported. No account numbers, credentials or bank integration. See [MONEY_PERSISTENCE](MONEY_PERSISTENCE.md) for the implemented scope and limits.

## Achievement hierarchy

MuseStar is the theme-aware signature used for identity, atmosphere, navigation and ordinary magical moments. AchievementStar uses the same canonical elongated four-point geometry but keeps a cross-theme gold/champagne/amber identity: “You did it.” Reserve it for defined meaningful targets, never ordinary checkboxes, purchases or recurring charges. Water earns it at/above its positive goal while retaining the true amount above target and capping only the bar at 100%. All scheduled daily Ritual goals and a positively fully allocated paycheck also qualify. Rendering already-earned history does not celebrate; a first earned transition may glint briefly, respecting reduced motion. Priorities may adopt it for all-defined-complete later; not added to every task.

ISSYA BDAY’s only celebration exception is 5–8 tiny transient candy pieces near a first earned AchievementStar; they disappear while gold remains. This is local feedback, not falling confetti, a full-screen party or everyday checkbox animation.

## Birthday theme family

ISSYA BDAY! (Frosting) and ISSYA BDAY XXX! (After Hours) form one family, implemented as two related registry entries without a new theme framework. CANDY COATED REALNESS: frosting-white versus genuinely near-black environments, shared deterministic bubblegum/cherry/tangerine/lemon/lime/aqua/cobalt/grape semantics, vivid control/progress/chart accents and purpose-designed light/dark Crystal/Frosted surfaces. Cosmetic sprinkle capsules/dots/diamonds/dashes are sparse and composed, never repeating wallpaper or literal cake/balloon imagery. Existing six identities remain intact. Gold never becomes rainbow.

## Assigned meal scan hierarchy

Weekly meal tiles prioritize title and compact known Cal/P/C/F values; Move/Copy (with Edit and Remove) live in the tile's ⋯ menu (APPROVED Nov 30, Meals V2). Omit unknown fields; recorded zero remains visible. Notes/source/saved provenance remain in details/data, not the default tile. Saved and one-off assignments use identical display rules; saved macros remain snapshots when scheduled. Daily totals remain a separate known/incomplete summary.

## Recurring expectations

Recurring tracks expected repeating obligations of all kinds, not just subscriptions: services, insurance, memberships, utilities, annual renewals and custom schedules. Stable records include optional known amount, fixed/estimated behavior, existing category, interval/unit recurrence, a manually editable anchor/next-charge date, billing source, existing card OR safe payment-method label, active/paused/cancelled status, notes and optional cancellation/end/manage information.

Billing source answers who manages/bills the obligation; payment method answers where payment comes from. Preserve both. Card references reuse the existing record; non-card labels are shared Money payment methods, also usable by actual transactions. No account numbers or credentials.

Recurring expectation is NOT an actual transaction. Creating, editing, advancing expected dates or cancelling a recurring item never creates spending, moves card balances or earns achievement. Paused/cancelled/ended items retain history and leave future totals/upcoming lists. A cancelled expectation does not erase an explicitly recorded unpaid bill. Matched linked bill dates are deduplicated in dashboard reminders; bill status and recurring status remain distinct.

Expected dates derive from an anchored calendar schedule, retaining month-end/leap-day intent; manual date edits reanchor. Monthly, yearly, weekly, fortnightly, quarterly, six-month and custom positive intervals are supported. Real charge amounts/frequency stay primary; monthly-billed totals, normalized monthly equivalents and annualized estimates are separately labelled, with variable/unknown coverage disclosed. Recurring category analysis is expected cost, not actual spending. Dashboard preview is bounded; full tracker owns compact filtering/history. Confirming/matching charges, durable occurrence history, paycheck automation and calendar/timeline remain planned rather than fabricated.

## Continuous atmosphere and decoration safety

One shared document-height atmospheric plane spans variable-length Muse pages without restarting gradients or creating header/content seams. Upper theme identity uses viewport-relative anchors; soft lower fields extend through the full page without repeated tiles. Glass preserves readable content. Hero art fades to transparent at every edge and reserves a measured safe region around date/week/toolbar controls; stacking order alone is insufficient. Decoration hides/reduces before controls crowd. Theme palettes, especially Curses!, are preserved.

Daily Edit keeps its large personalized greeting and The Daily Edit section heading. A separate smaller sans-serif supporting mantra rotates from the approved module library once per profile-local calendar day, remains stable within that day and across refreshes, and avoids consecutive-day repetition. It never replaces or competes with the greeting.

## Compact Planner filters

Search, single-choice Group, match-all Tags and all/open/completed semantics remain. The secondary filter popover uses compact labeled radio/checkbox rows with semantic markers, a search field, Show completed visibility, Timeboxed only for tasks with an existing scheduled time, and clear/done actions. Workspace remains in Task List. One internal results region scrolls; controls/footer remain available. The active count includes nondefault status/group/tags/timebox criteria.

## Money dashboard and ledgers

Money Overview uses content-sized dashboard cards in independently flowing, intentionally authored desktop columns. Card heights are not artificially equalized. Current paycheck → Recorded spending → compact Recurring form the left stack; Coming up → Plan/actual form the right. Consistent token gutters separate cards; full-width Recent Spending starts after both stacks. Narrow screens stack these authored groups in reading order, with no masonry or reordered focus flow. Navigation/period controls share a tighter coherent rhythm.

Paychecks keeps a bounded Previous/Current/Next shelf anchored to the actual current recorded period, plus searchable Past paychecks for older records. Selecting history changes the same canonical paycheck, never copies it or grows an unbounded pill list. Allocation rows use readable names/dates/numbers, a separate inline semantic-color category selector, planned and known actual/variance, and compact actions. Editing category preserves allocation identity, amounts, links and template independence; incompatible subcategory is cleared. Older fictional seed periods demonstrate the selector without inferring historical allocation data.

Bills use the same ledger hierarchy: name/cadence, due date, amount, explicit text payment status, payment action and edit menu. Paid, overdue, upcoming and unpaid/today remain distinguishable without color alone. Marking paid changes only the existing bill status, never creates an expense or conflates a dated bill with a recurring expectation.


## Emotional Observatory and editorial voice

Mood owns ONE shared check-in per local calendar date and morning/evening period. Daily Edit feelings read/write that same record. The current prototype also stores Day Pulse signals on it; this is a legacy mismatch with the approved day-level model, not the target ownership. Either period or both are optional; editing/backdating updates identity rather than appending duplicates. Feelings, up to three exploratory influences, independent optional Energy/Stress/Overall Day (integer 1–10), reflection and update time are distinct fields. Missing is never zero, low mood or failure. An entirely cleared entry returns to missing. No fabricated history or causal conclusions. Current records/favorites/custom influences are session-local; browser refresh resets them, clearly disclosed.

The Emotional Observatory provides emotion-family browsing, multi-select chips, favorites, available definitions, searchable/custom influences, date navigation, reflection, history editing and confirmed deletion. History summaries count actual known values only. Mood Meter family energy is NOT the independently logged Energy signal. Descriptive cross-module comparisons are now available in Insights when sample requirements are met. Durable private history and production persistence remain APPROVED/PLANNED.

Seven named modules use fixed approved uppercase page mantras; Daily Edit and Insights retain their five-line daily editorial collections. Standard page headers have no introductory eyebrow; the Daily Edit personalized greeting remains. Voice is warm, clever, occasionally cheeky/poetic, never clinical, corporate, preachy or relentlessly positive. No quote API required. Deterministic module-specific rotation uses the profile-local civil date; open apps update at local midnight. Server hydration uses a stable fallback before local-time selection. Remote libraries, favorite/custom mantras and seasonal content remain FUTURE/EXPLORATORY. Whimsy has a lightweight implemented landing page; its feature engines are not implemented.

Cosmic Forecast is optional, compact Daily Edit content, not a new module. A user can disable it or explicitly select a zodiac sign in Settings; no birth data is required or inferred. Forecast visibility and zodiac preferences now use the authenticated profile; browser values do not override saved account choices. The provider boundary carries sign, local forecast date, attribution, text, retrieval time and status. Successful responses can be cached for that date/sign. No live provider is connected: current copy is explicitly an illustrative preview/unavailable state, never represented as a fetched prediction. No client secret, new service, horoscope API or database has been introduced.

## Continuous galaxy and compact ledgers

The main scrollable canvas is one cosmic environment, including header, content, lower viewport and extended pages. Upper/middle/lower overlapping non-repeating feathered light, sparse deterministic stars/dust and depth coexist with quiet text regions. Do not place the only atmosphere inside a rectangular hero. Birthday themes use distributed irregular candy accents, never an isolated circular confetti/spinner graphic. Three official elongated MuseStars form the reusable signature; golden rewards stay separate. Decorative density never changes layout, intercepts controls or competes with information. Curses!'s established palette/base remains a benchmark, not a replacement palette for other themes.

Grocery List retains a curated category skeleton when empty, relevant categories when populated and an explicit reveal-all. Quick-add supports name, optional quantity and category in one desktop row, deliberately stacked on mobile; its category persists between adds. Notes remain in item details. Pencil/trash actions are labeled, focusable and touchable; removal/clear-completed offers Undo preserving original item identity, quantity, note and checked state. All existing section IDs remain available.

Paycheck allocation names and color-coded category dropdown chips share one horizontal identity line. Optional relevant due dates use readable labels; category text is not repeated below. Planned/Actual and actual variance remain aligned numeric columns, with overflow at the far edge. Bills share readable dates, explicit text status chips and compact payment/edit actions. Category edits and bill status changes do not alter financial calculations or create transactions. Workspace/group financial semantics and template independence remain intact.


## Notes ownership and reliability

Notes is now implemented as a tag-first writing workspace, owned by one authenticated, user-scoped persistent library. A note has a stable identity, structured editor JSON, title/plain-text search projection, archive/trash/pin state, timestamps and revision. Tags have independent stable IDs and normalized nested paths; note-tag relationships are many-to-many, never a folderId. Parent filtering includes descendants without duplicating notes. Rename preserves identities; confirmed branch deletion removes only tags/links, never notes.

Creation is one action and permits untitled content. Context may supply a tag or pin without requiring a creation form. Archive and Trash are system views; archive search is explicit, Trash is reversible, permanent deletion is confirmed. Duplicate creates a new record from the latest draft, not an outdated saved body.

Drafts enter the authenticated Notes owner immediately and persist with a short debounce, preserving the target note identity. A library revision covers content, metadata and tag-graph edits atomically; a stale save must not overwrite another edit or selected note. Pane visibility, focus, search and selection never discard drafts. Saved records survive refresh/restart; pending drafts stay tab-local until acknowledged. Errors retain reviewable drafts, network retry is idempotent, and conflicts require explicit latest-load recovery. Pane preferences remain browser-local. Durable version-history UI remains planned. Inline hashtag parsing is deferred; ordinary hashtag text is never modified.

Use a mature structured editor (Tiptap/ProseMirror in this implementation), not homemade HTML manipulation. It owns formatting, paste, selection and undo/redo. Cross-module links remain exploratory. Notes should remain a calm serious writing tool inside Muse's surrounding cosmic environment.

## Shared header/date identity and nine-theme naming

Every primary header uses a shared normal-flow copy/signature/context grid and semantic spacing rhythm. Daily Edit keeps its large personalized serif greeting and a single rotating mantra; greeting and date share a top edge, with week immediately below date. Functional controls own their track; stars own a safe decorative slot beside copy. No constellation line, theme picker or illustration intersects them. Daily Edit widgets and data remain unchanged.

Global selectedDate and Money's reporting/paycheck period are separate. Money date navigation must not silently change the selected financial period/paycheck. Themes change visual tokens, never this layout or domain behavior. Sidebar quick selection remains; mobile uses Appearance via More.

Theme names are display metadata, not saved identifiers. The six renamed labels are Glitter!, Midnight Ballerina!, Pretty Toxic!, Sunburnt & Sinful!, Curses! and Neon Hangover!; both birthday labels remain. Existing eight IDs, palettes, material settings and saved preferences are preserved. Disco Damage XXXTRA! is a new ninth theme, stable ID `disco-damage`, not a replacement. Its maximalist chrome/pink/cyan/violet/gold identity stays controlled, readable and reduced-motion friendly.


## Insights ownership, evidence and periods

Insights reads canonical Planner, Rituals, Mood, Money, Nourish and recorded Daily Edit state. It never creates replacement domain records or fills sparse history with demonstration events. The prototype explicitly discloses fictional starter data and session edits. Empty inputs stay empty. Normalization, period metrics, deterministic revelation rules and chart presentation are separate boundaries; future imported/manual sources require provenance and cross-source deduplication before aggregation. No analytics tracking, AI API or external health service is required.

Daily logs retain their local YYYY-MM-DD identity; actual timestamps are converted with the profile timezone. Periods are inclusive, comparisons use the immediately preceding equal-length range, and missing or zero baselines never yield invented percentage changes. Known zero differs from missing. Edited/deleted source records change the derived picture, not a separate analytics cache. Units, subjective signals and unrelated activity counts never become a single life score.

Planner's completion-rate denominator is tasks currently planned in the period, using their current completion state. Completion-over-time uses recorded completion timestamps instead; legacy completed records without a timestamp have no guessed date. Rescheduling preserves identity/completion and is not failure. Captured actual timer minutes are cumulative task snapshots, never manufactured daily time sessions.

Ritual analytics preserve complete, partial, explicitly missed, unknown/open, unscheduled and future states. Counts of full daily goals disclose all elapsed scheduled opportunities and separate unlogged coverage; observed full-goal share excludes unknown. Weekly goals use whole-week quantities and their own denominator, including explicit overlap labeling when the selected period cuts through a week. Confirmed streaks reuse recurrence-aware semantics, can begin before the chosen period, and disclose their as-of date. Quantities from different ritual units are never pooled.

Energy, Stress and Overall Day remain independent optional signals. Emotion/quadrant/influence frequencies count the applicable selections/check-ins, not diagnoses or a happiness score. Descriptive cross-source relationships require actual paired dates, sufficient samples and variability, show sample counts, and never imply causation. A missing movement entry is not evidence of no movement. Daily Edit movement is an intention, not a completed workout. Sleep/Apple Health comparisons remain FUTURE/EXPLORATORY until a real integration exists.

Money spending derives only from recorded transactions, respecting split amounts. Card purchases count once; payments, bill status, recurring expectations, planned allocations and savings allocations are not extra expenses. Paycheck allocation snapshots and known/manual actuals remain explicitly separate from period-filtered spending. Expected recurring dates are not predictions of actual charges. Nourish assignments remain meal plans, not confirmed consumption; aggregate planned nutrition describes only a known subset with per-field coverage and no inferred values or dietary targets.

## Forecast hero and Disco signature

Cosmic Forecast appears once, directly below the Daily Edit week strip in the right hero track. The left personalized greeting/mantra and right date top-align. Content determines height; disabling Forecast leaves no empty dashboard slot. Manual sign/visibility preferences and unavailable/illustrative preview remain; no live provider is implied.

The latest Session 2 Disco direction removes the literal mirrorball and supersedes earlier spherical-art approval. Disco Damage XXXTRA! is intentionally maximalist through holographic foil, prismatic reflected light, chrome and abundant official-star glitter. Keep copy/controls legible and noninteractive decoration pointer-transparent. Other themes stay unchanged; Quiet and reduced motion disable unnecessary motion without erasing Disco's color identity.


## Icon hierarchy and Water milestone refinement

Prominent navigation/featured icons may use shared vivid theme-aware SVG gradients; everyday utility/action icons remain crisp single-color. Optional small glass jewels are for meaningful highlights, not automatic boxes around sidebar icons. Preserve recognizable paths, stroke consistency, existing icon sizes and accessible control labels. Official three-star signatures keep canonical geometry and safe layout; achievement gold is a separate milestone semantic. Motion is restrained, never required, and respects reduced motion.

Water completion is attached to the progress finish line. Only a genuine threshold crossing celebrates; already-completed history renders calmly. Going below goal removes/rearms Water's state, and changes to the goal use the same threshold rule. Quantities remain true beyond goal, while only the visual bar caps at 100%. This explicit Water reentry behavior does not change other milestone replay rules.

Disco's approved holographic direction uses smaller neutral silver mirror facets with colored light reflections, not a giant opaque rainbow checkerboard. Most intensity lives in full-page refracted light and controlled glass edges. Header controls/copy have measured decoration exclusions and take priority; no decorative element can determine functional sizing. Other eight theme identities/backgrounds remain intact apart from their approved shared icon-paint roles.


## Universal layout and contextual management

Primary modules share one normal-flow two-line header: title/official star signature and one supporting mantra left, a consistently sized and top-aligned date track right where applicable. Module-specific filters/navigation/actions live in a secondary toolbar below. Date-less modules keep the same identity grid without an invented date control. Responsive stacking preserves reading order. Daily Edit's editorial exception uses its personalized serif greeting/mantra left and date → week → one compact Cosmic Forecast right; the complete header precedes The Daily Edit and dashboard. Forecast is never a dashboard-grid child or visually pulled upward with positioning.

Simple named-item management edits the selected row, with local Save/Cancel and Escape cancellation. Creation stays separate. Complex ritual/task/financial editors may remain intentional details drawers anchored to the originating item. Reusable icon actions supply names, tooltips, focus and touch targets; explicit overlay closing uses the shared glass X. Destructive overflow actions confirm locally, and protected workspace/group deletion restrictions remain.

Custom item colors are validated actual six-digit hex values when saved, independent of subsequent theme changes. Legacy theme-role presets remain readable; new preset choices resolve to concrete values on explicit save. Custom gradients support two/three validated colors and a restrained direction, with readable foreground content over subtle banner washes. Customization never edits the global theme. Icon selection uses a curated searchable/category library; extra geometry loads separately rather than loading an entire third-party catalog. The official MuseStar remains the only decorative sparkle geometry.

Mood's canonical date/period record continues to own feelings, influences, Pulse and committed reflection. Reflection typing edits a separate session draft only, never emotional history. Explicit Save updates the same logical record; Discard restores saved text. Drafts survive client route/date/period navigation and are labeled unsaved, not cloud saved. Blank draft saves do not create empty check-ins; deleting a check-in also clears its associated draft. Daily Edit and Mood use the same state source, not datasets synchronized with effects. Domain records/drafts still reset on refresh.

Money's Paychecks ledger is the reference for financial typography, category chips, amounts and compact actions. Spending permits direct category/subcategory and split-classification edits without altering amounts, splits, accounting links or balances. Recurring window totals enumerate expected occurrences in half-open local-date windows: next seven days includes today through +6, next thirty through +29. Expectations never create spending/payments. Active monthly equivalents normalize weekly to 52/year, fortnightly to 26/year, calendar month/year schedules by their cadence, daily by 365.2425/year; unknown amounts and variable estimates are disclosed. Paused/cancelled/ended items are excluded from active windows.

## V1 expression, emotional capture and delight

The personalized Daily Edit greeting is stable. Only Daily Edit and Insights retain their approved five-line daily rotation, with their existing sequence and deterministic actual profile-local calendar-day cadence; navigation, selected-day changes and rerenders never advance it. Planner/Rituals/Nourish/Mood/Money/Notes/Whimsy instead use fixed approved identity strings from `lib/page-header.ts`, listed in DESIGN_SYSTEM.md. This supersedes their former rotating copy and introductory eyebrows. The permanent brand headline remains separate.

Daily expression belongs to one local calendar date: editable intention, optional native Unicode intention emoji, and zero–three ordered Day in Three emojis. The latter is optional expression, not a Yale emotion ID, diagnosis, score or morning/evening session. Draft emoji selection, replacement/removal and confirmed order preserve that separation; cycling/reorder arrows are not displayed. Dayprints project those fields and existing Morning/Evening records into one compact daily history summary; missing dimensions are omitted, never fabricated or copied into a parallel store.

New emotional capture defaults to Morning before 15:00 and Evening from 15:00 in the configured profile timezone. The cutoff is centralized and configurable in code. A date's initial capture default is frozen; manual session choice wins. Historical editing keeps the record's explicit session, local date, stable ID, original creation timestamp and capture timezone; only updatedAt changes. Legacy unknown creation times stay unknown. Energy, Stress and Overall Day averages each have independent recorded-value denominators. Feeling-family totals count emotion selections, which may exceed check-in counts; the Yale four-quadrant capture model remains unchanged.

Muse Magic is a browser-local preference: Quiet, Magical (default), Extra. Decoration is separate from domain state. Small Spark / Orbital Glint and meaningful shooting-star/group-glint transitions use official MuseStar geometry, never confetti. History load, remount, refresh and ordinary rerenders do not celebrate. One mounted milestone scope does not repeatedly celebrate undo/recomplete. Operating-system reduced motion always wins. Water's existing goal sparkle and Ritual completion orbs remain the reference interactions. No special celebration for high Stress, low Overall Day, routine financial activity or a meal week without a reliable definition of completion.

Whimsy is a genuine Life navigation destination with Coming Soon previews for Horoscopes, Dream Diary and Tarot Journal. Those experiences remain unimplemented. Cosmic Forecast follows The Daily Edit heading as a full-width content card before Priorities. Login preview is isolated and honest: no access gate, account, token, email request or authentication success. Its demonstration confirmation states are explicitly labelled previews. The separate live `/login` now implements private invite-only Supabase sign-in through the local email inbox; hosted delivery remains planned.

## Writing-space and compact editing refinements

Notes actions live inside the workspace, not an external toolbar: tag collapse in navigation, search in the list, Focus/New note/pin/archive/overflow in the editor. Focus hides existing panes without remounting the editor or changing its note, selection, content or scroll. Restoration and search remain discoverable. Default desktop space favors writing (roughly 15/22/63), with usable pane minimums and progressive mobile navigation. Independent scrolling and a viewport-bounded workspace reclaim the old disclaimer/footer area; removing explanatory copy does not imply persistent notes. Preserve stored pane preferences and existing rich-text behavior. Drag-resizable panes are not implemented and were not removed.

Planner classification applies workspace/group changes immediately; closing/Escape does not roll them back. Groups remain scoped to workspaces, and incompatible references clear. Full Task Details remains compact, with manual Move beside Planned Date, and retains all deeper fields. No native organization selects, bottom instructional paragraph, or redundant Done confirmation in the quick classification menu. Birthday primary action colors are vivid readable candy pink rather than burnt orange; other theme palettes are unchanged.

Every meaningful field Muse collects needs a purpose, a place to review it, and a way to edit or delete it. A chart is optional; meaningful review and control are not. Never collect speculative data merely because it could be stored. Intention emoji expresses an approach, Day in Three expresses a day's experience, and Yale vocabulary expresses specific feelings; they remain distinct user/local-date relationships.

## Compact headers and future connected Whimsy

Standard headers show only title/official star signature plus one small uppercase mantra underneath. Existing date controls top-align with the title and stack at narrow widths. Remove obsolete eyebrow/subtitle copy and artificial minimum header height; preserve actual content spacing, functional controls, Daily Edit's editorial greeting/Forecast, all themes and module behavior. Approved fixed strings are maintained once in code and documented in [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md#compact-page-headers--current-approved-standard).

**PLANNED / NOT YET IMPLEMENTED:** Whimsy is a personal cabinet of curiosities, not another productivity dashboard. Detailed Cosmic Forecast, Tarot Study & Journal, Dream Diary, Unhinged Fortune Cookie, Fun Fact of the Day and Personal Book Diary/Reading Tracker are approved roadmap directions. Optional Daily Edit widgets, Evening at a Glance, connected Insights questions and weather are future work. The complete feature/persistence/audit intent is centralized in [WHIMSY_ROADMAP.md](WHIMSY_ROADMAP.md), not implemented by these declarations.

Durable boundaries for that future work: intentional private journal/draw/reading/save records have explicit user ownership, stable identity, original local dates/timezones, review and edit/delete. Reference content uses appropriate retrieval/caching: no personal history by default for forecast/facts/weather, and no saved-fortune record merely because a fortune appeared. Canonical reference text is not copied into every user record. Derived daily summaries read existing sources, omit missing fields and link back; saved snapshots require an explicit later need. Sensitive excerpts need deliberate product controls. Interpretive entertainment, personal reflections and empirical measurements remain distinct; associations never imply causal, clinical or spiritual scientific findings.

The upcoming repository/Supabase audit prioritizes current functional modules. Accommodate future source relationships without speculative tables, catch-all JSON stores, a duplicate universal event log, indefinite API response archives or analytics pipelines for features that do not exist. Muse doesn't just remember what happened. It helps users make sense of it.

## Final layout / expression corrections and rating integrity

Planner rail/day surfaces fill the actual remaining desktop workspace after measured surrounding chrome/gutters; no content-driven resize or arbitrary maximum height. Long source tasks and dated schedule/tasks scroll internally, while quick capture remains at the bottom. Small available heights/mobile flow naturally. Classification is compact with deliberate search/category spacing, not compressed controls.

Mood's desktop left stack contains the check-in and a **separate Day in Three card**, with Day Pulse independently sized on the right. Day in Three remains one per-date source shared with Daily Edit/history. Its continuous picker edits a temporary draft of zero–three emojis, supports explicit replacement/removal and commits only on Done; Cancel/Escape/outside/X preserve confirmed values. Displayed emojis have edit/remove actions, without cycling arrows.

Dayprints distinguish date-level intention/emoji/Day in Three from explicit Morning/Evening emotional sessions. **Important current mismatch:** Energy/Stress/Overall Day are still stored per session in the prototype. The UI now attributes each set in the right summary; it never fabricates a single daily score or combines values. The approved future model is one separate daily Pulse per user/local date. A lossless transition/conflict policy and coordinated Insights changes must be resolved during the upcoming audit, before production persistence. See [LAYOUT_MODAL_EMOJI_DAYPRINT_PASS.md](LAYOUT_MODAL_EMOJI_DAYPRINT_PASS.md#day-pulse-integrity-mismatch-deliberately-preserved). No automatic conversion or new score store is implemented here.

Development-only storage disclosure may live in Settings, not permanent working-surface footers. Removing prototype notices never authorizes a false persistence claim. All existing in-session data behavior remains.

## Architecture audit and daily ownership — approved target, not migrated

[ARCHITECTURE_AUDIT](ARCHITECTURE_AUDIT.md) records actual owners, lifecycle gaps and the Daily Edit data-flow matrix. [DATABASE_BLUEPRINT](DATABASE_BLUEPRINT.md) proposes the Supabase schema/security/synchronization sequence; implementation requires explicit approval. No backend/auth/storage migration is implemented by the UI correction.

One authenticated user/local calendar date must eventually own intention text/emoji, ordered maximum-three Day in Three and independent nullable Energy/Stress/Overall Day values. Morning and Evening retain distinct emotional sessions, influences/reflections and stable capture identity. Current session ratings are preserved until an explicit lossless transition decision; neither newest-session selection nor averaging is an approved consolidation. Daily Edit and Mood share their presentation layout; removing session labels from the Pulse header does not imply that underlying storage has migrated. Dayprints continue to attribute legacy observations. Current Insights daily means must be replaced deliberately when the approved daily source is implemented.

Enter once, update anywhere, see everywhere: dashboard projections must consume canonical module owners. Tasks/meals already share prototype owners; priority strings and Water ownership gaps need explicit decisions. Ritual/Money Daily widgets are absent and must not be claimed as connected. Do not silently import demonstration fixtures, reconstruct missing history or save transient UI/animation state as domain measurements.

## Approved daily records and historical presentation — architecture contract

**Approved/planned, not migrated:** one authenticated user/local date anchors daily intention text/emoji, independent nullable1–10 Pulse values, ordered0–3 Day in Three and related records. Morning/Evening retain feelings/influences/reflections/session identity, not independent Pulse sets. No merging/discarding prototype session values without an explicit lossless policy.

Priorities are up to three **dated Planner task designations**. New priorities create canonical tasks automatically; retained detached rows are inactive history. Keep stable ID, ownership/date, original text, display order, standalone completion or canonical task linkage, and creation/modification timestamps. Create a real Planner task atomically for each new priority; never auto-promote ordinary Planner tasks. While linked, task completion is the only authority; a priority completion action updates that task. Preserve historical commitments when a linked task moves/archives/deletes; the implemented Pass B lifecycle materializes the appropriate completion evidence when unlinking/deleting; see [PLANNER_PASS_B](PLANNER_PASS_B.md).

Dayprint is the unified historical presentation of a day, derived from its actual sources, not duplicated snapshots. It must eventually include intention, priority text/status/count, Day in Three, daily Pulse and separate Morning/Evening emotional sessions, including days with no Mood entry. Current intention/emoji/Day in Three sharing already works; priority history and optional links are now implemented locally in Pass B. Intention must persist independently of priorities, ratings or evening participation.

Nourish Water is an approved **future focused UI task** reusing the existing experience and one hydration owner. Adding/editing/removing quantities or changing a dated goal must update both Nourish and Daily Edit; never manufacture drink events from an aggregate. No Water widget is added to Nourish in this architecture cleanup. Rituals/Money Daily widgets are intentionally optional and are not needed for completeness.

Future Insights may query actual intention/Day in Three emoji usage, priority completion and daily Pulse/hydration relationships with honest sample sizes, original local dates and null handling. Emojis are descriptive expression, not validated psychological outcomes. Shared records must work across web/PWA/future native clients without relying on a page being mounted. See updated audit/blueprint matrices for actual versus target connections.

## Approved Phase 1 and local foundation checkpoint

**Approved:** discard existing memory-only prototype scores, not real persisted records. One daily nullable Energy/Stress/Overall Day set; separate Morning/Evening emotional sessions; no fictional personal-record imports. Standalone priorities remain daily commitments. Later Planner-linked live completion synchronizes with the task, but historical Dayprints preserve the end-of-associated-day state; late completion never silently rewrites history. Archive retains the link; unlink/delete preserves original text/date/order and completion facts. Targeted history and edge cases are specified in the blueprint before later integration.

**Approved:** private admin-managed invitations and magic links, no unrestricted registration; USD-only initial Money scope with integer cents and explicit user-established opening balance/effective date; records retained until explicit deletion; working export and confirmed account deletion/cache clearing before real-data use. Stable intentional profile timezone, no automatic device-zone travel changes or historical date shifts.

**Implemented locally:** project-local Supabase CLI/SDKs, development stack with loopback-only ports, private Auth configuration/local email inbox, Phase 1 relational schema/RLS/commands, canonical emotion vocabulary, generated types and typed client/data boundaries. Synthetic database/API tests verify the foundation. No hosted project was created/linked. **Application authentication is now implemented locally:** live login reusing the approved standalone design, verified callback, Proxy refresh/private route protection, invite-only issuance and logout/session cleanup. See [AUTH_LOCAL](AUTH_LOCAL.md). **Not yet implemented:** provider/UI persistence cutover, cross-module browser save feedback, user-facing export/account deletion or production deployment. Existing app views remain explicitly prototype state until the next stage. See [PHASE1_LOCAL_SETUP](PHASE1_LOCAL_SETUP.md).


## Persistent daily experience — current Phase 1 checkpoint

**Implemented locally:** authenticated Daily Edit intention text/emoji, up to three standalone priorities with stable identity/order/completion, ordered Day in Three and independent nullable daily Energy/Stress/Overall Day. Mood persists separate Morning/Evening feelings, custom influences and reflections; sessions never own Pulse ratings. Dayprint derives daily values/priorities plus optional emotional sessions and includes no-Mood days. Existing Insights numeric reads consume canonical daily observations once/date. No fictional personal records are imported.

One user-scoped typed cache and revision-checked commands own editing. Pending/error/conflict states preserve drafts; conflicts require explicit resolution rather than silent overwrite. Ordered priorities save atomically. Cross-module navigation shares the cache; refresh/browser restart reads Supabase; other tabs/focus/reconnect refetch. The authenticated profile determines default local date/timezone; intentional dates remain URL-addressable and historical capture dates/zones never shift with travel. Earlier history loads in explicit bounded batches.

**Still prototype/planned:** other module domains and hydration; user-facing profile/export/account deletion controls and hosted production readiness. Appearance, themes and established UI are preserved. [PHASE1_DAILY_PERSISTENCE](PHASE1_DAILY_PERSISTENCE.md) gives actual ownership, validation and remaining limits; this checkpoint supersedes earlier statements that application daily integration was pending.


## Planner Pass A — current persistence checkpoint

**Implemented locally:** one authenticated task source across Planner and its existing Daily Edit preview; CRUD, standalone task completion/reopening, planned/due dates, rescheduling/order, organization, subtasks, existing event/timer behavior and retained completion history. No fictional task/workspace seeds. Database timestamps and capture-time IANA timezone/local date preserve actual completion facts through reopen, move, delete and travel. Delete hides the task from active views while retaining history; unused organization archives. RLS and a validated owner-scoped transactional command protect writes; stale/failed/uncertain edits retain drafts and require explicit recovery. The saved timezone is displayed, with an explicit UTC-default reminder and no mock-zone fallback.

**Subsequent Pass B implemented locally:** optional priority links, canonical task completion synchronization and original-day historical completion/materialization; see [PLANNER_PASS_B](PLANNER_PASS_B.md). Other module migrations, production/privacy rollout and calendar-time ambiguity integration remain deferred. [PLANNER_PASS_A](PLANNER_PASS_A.md) records the actual schema, timer/history semantics, conservative aggregate revision scope, validation and scale limits. The established Planner UI is preserved.


## Planner Pass B — priority authority and history

**Implemented locally:** optional links preserve each daily commitment's ID/text/date/order; max three, no task auto-creation. Planner alone owns linked live completion. Historical Dayprint reads the latest task state strictly before next midnight in the original daily timezone, with creation as known-open baseline and pre-creation history unknown. Late completion and later reopening do not falsify earlier days. Past linked checkbox displays day-end history; its link menu provides explicitly current-task actions. Unlink/task soft deletion materializes the appropriate true/false/unknown result and actual evidence timestamp, preserving the commitment. Rescheduling and organization archives retain links. Owner-safe atomic commands, revision conflicts, idempotent retries and shared daily-cache invalidation are implemented. Future priority Insights must use historical results and honest unknown handling; no new metric exists in this pass. Details and validation: [PLANNER_PASS_B](PLANNER_PASS_B.md).


## Notes persistence — current checkpoint

**Implemented locally:** the standalone Notes library, rich-text documents, existing note metadata and nested many-to-many tag organization persist in owner-protected Supabase tables. No sample import and no Planner task-note changes. Atomic revision-checked saves cover content and organization; failed/uncertain writes retain drafts, retry uses a stable receipt, and conflicts require explicit latest-load recovery. Only confirmed data is described as saved. Permanent deletion remains confirmed and Trash-gated; branch deletion preserves notes. Pane preferences remain browser-local; unsaved content is tab-local until acknowledged. See [NOTES_PASS_A](NOTES_PASS_A.md) for validation and bounded-library limits. Other prototype domains and future Notes features remain deferred.


## Settings — current local checkpoint

Account timezone is explicitly selected and confirmed, never inferred from travel. UTC defaults prompt for confirmation. Confirmed changes reach shared date-sensitive consumers without discarding draft owners; historical local dates/zones and completion evidence remain unchanged. Forecast enabled/sign preferences share that profile authority; the card remains an illustrative preview. Appearance stays browser-local in the sidebar dropdown, without an Appearance navigation item or duplicate Settings controls.

Four Settings sections retain Muse cards and typography. Save/error/conflict feedback belongs below all sections and never treats pending choices as confirmed. Scoped saved-data JSON export lists included persistent sources and excluded prototypes/browser preferences/drafts. Account deletion remains unavailable pending a security-focused destructive-flow pass. About uses the exact approved core statement; an approved longer paragraph remains pending. See [SETTINGS_PERSISTENCE](SETTINGS_PERSISTENCE.md).


## Automatic task-backed priorities — current checkpoint

The approved post-Settings brief supersedes optional standalone creation/independent live priority titles from Pass B. A new Daily Edit priority atomically creates a task planned for its selected date. Planner owns current title/completion; either surface edits that task, preserving richer details and historical completion evidence. Removal only drops the dated top-three designation; task deletion retains an inactive recoverable historical priority and never silently recreates it. Existing standalone commitments backfill once by stable source ID, preserving original date/order/text/state without fabricated completion events. The limit remains three designations/date, never a limit or automatic promotion of Planner tasks. Details, workspace policy, backfill evidence and read-only Movement findings: [PRIORITY_TASK_CURATIONS](PRIORITY_TASK_CURATIONS.md).


## Nourish / Wellness MVP — current persistence checkpoint

**Implemented locally:** owner-protected saved meals and dated assignments, optional existing nutrition snapshots, hydration totals/goal/unit snapshots and preferences, movement types/shelf preferences and dated **intentions**, plus explicit recorded completions. Movement's existing Mark Done popover records one actual activity per owner/type/local date; Undo removes completion while preserving intention. Merely selecting movement never completes it. Users can correct a wrong completion by Undo and marking the intended type/date. No workout tracker, new activity editor, Wellness navigation rename or Planner activity link was added.

The existing single Grocery List is now persistent in owner-scoped categories/items, retaining item IDs, name, optional quantity/units text, notes, category, insertion order and checked state. It is not date-scoped, and checking an item is not evidence of purchase or consumption. No separate unit field, multiple-list feature or meal-to-grocery connection existed; none is invented. Removal/Clear completed retain the current Undo, implemented as a revision-checked restore with the original ID and metadata. Old receipts cannot replay a stale list over newer edits; conflicts require explicit recovery. No fictional or unattributable session history is imported.

Daily Edit/Nourish use one typed confirmed Wellness owner with atomic revision-checked saves, retry receipts, draft/conflict recovery, RLS, stable local dates and captured IANA timezone. Settings export includes groceries and all other saved Wellness records. Dayprint has no existing Wellness section and no new widgets were added. Existing Insights reads keep their established semantics without new derivations. This checkpoint supersedes earlier prototype-only/deferred-grocery statements for these sources. See [WELLNESS_PERSISTENCE](WELLNESS_PERSISTENCE.md) for migrations, validation and remaining scope limits.


## Rituals MVP — current local persistence checkpoint

**Implemented locally:** authenticated groups/customization/order/collapse, habit definitions and scheduled dated outcomes now persist without sample imports. Checkbox cells directly cycle Not Logged → Completed → Explicitly Missed → Not Logged; numeric quantities, minutes and weekly session quantities retain their existing progress/correction/clear sheets. Actual values stay uncapped by goal; weekly 6 / 4 explicitly shows Goal reached and 2 above goal. Missing, partial, missed, future and unscheduled remain distinct; streaks and Monday-first weekly totals derive from canonical observations.

The shared typed Rituals owner uses RLS, owner-safe revision/receipt commands, stale-response protection, preserved drafts and explicit retry/conflict recovery. The server enforces local dates/schedules using the saved profile IANA timezone, retaining original capture context through travel. Existing logged history locks type/goal/unit/schedule/start date; editable names/groups remain live. Effective-dated schedule editing and new tracking modes remain deferred; pause/archive/delete are now implemented by the lifecycle addendum below. Empty-group deletion remains supported and history-safe. Settings export includes saved Rituals.

Daily Edit currently has no Little Rituals surface. Shared authoritative access is ready, but no widget/redesign or automatic Planner/Wellness completion was added. See [RITUALS_PERSISTENCE](RITUALS_PERSISTENCE.md) for the additive migration, existing capabilities, scale limits, validation and readiness. This checkpoint supersedes earlier session-only Rituals statements; the future blueprint's effective-dated version model remains planned rather than falsely claimed as implemented.


## Ritual lifecycle — implemented MVP completion

Pause/resume and archive/restore are explicit actions from the compact ritual overflow menu. Changes start on **today in the saved IANA timezone**, not a selected historical date. Dated inactive intervals preserve original earlier schedules and observations. Paused/archived unrecorded dates are not due, missed or streak opportunities; resume/restore never backfill outcomes. Existing recorded measurements, including the transition day, remain meaningful and correctable. Entire inactive weeks have no weekly goal obligation and do not break a confirmed streak; partial active weeks retain the original whole goal without invented prorating. Historical summaries continue to include real archived observations. Active tracking hides archived rituals, while View archived offers historical review and Restore.

Permanent deletion requires a dedicated confirmation that explains dependent-history loss and prioritizes Archive instead. It removes the ritual, its observations and inactivity periods; only an owner-protected minimal ID/timestamp tombstone remains to prevent stale/retried snapshots recreating it. Lifecycle commands share the established owner revision, idempotency receipts, RLS, draft/retry and conflict recovery. Measurement/schedule history locks are unchanged. No new dashboard, tracking mode or gamification is added. See [RITUALS_PERSISTENCE](RITUALS_PERSISTENCE.md#lifecycle-mvp-completion) for rules, migration and validation.

## Daily experience UI — Session 1

Daily Edit now uses the approved wider Forecast/Priorities stack and narrower Little Rituals surface. Little Rituals is a dated projection of authoritative Rituals, not a new checklist/log owner; preserve recurrence, lifecycle intervals, ordering and shared completion/recovery controls. Weekly sessions remain separate from daily completion denominators.

Dayprint is one selected day with The Day, Morning, Evening and far-right Day Summary. Intention, actual dated movement/hydration, independent sessions and daily Pulse/Day in Three remain with their existing owners. Priorities remain stored with historical links/evidence but no longer appear in Dayprint. Never substitute planned movement or current hydration preferences for historical records. See [UI_SESSION_1](UI_SESSION_1.md). This supersedes earlier no-widget/no-Wellness-Dayprint presentation notes only, without altering their data ownership rules.

## Wellness identity and UI Session 2

Approved user-facing identity: **Wellness**, Lucide heart-pulse icon, exact mantra **Take care of yourself. You've got places to be.** Preserve legacy `/nourish`, domain/table/storage IDs and existing behavior; this is not a new module or migration.

Status labels must describe actual acknowledged owner state, with errors/retry/drafts preserved and successful sync feedback in unobtrusive footers. Money's approved UI now aligns Spending with Plan / Actual and places Recurring full-width afterward; natural heights and unchanged financial semantics remain required. Disco's approved maximalism uses holographic light/glitter/chrome instead of a literal mirrorball. Session 3/Insights remains deferred. See [UI_SESSION_2](UI_SESSION_2.md).

## Daily Edit final card placement

The approved daily progression is expressed only through placement: Forecast/Priorities + Little Rituals, then Movement/Water/Meals beside Today's Plan, then Mood/Day Pulse followed by Day in Three. Reuse each existing owner and component exactly once; no new grouping functionality, records or persistence rules. Ritual list length never determines the top-row height, and Plan grows naturally with its existing bounded preview. Mood's dedicated page and Dayprint are not redesigned by this refinement.

## Insights MVP engineering

Insights is a read-only projection of authoritative module owners. Gate unconfirmed/failed/loading sources; never substitute prototype history. Count linked priorities through Planner once, distinguish completion transitions from distinct tasks, preserve captured historical local dates, and reuse Ritual recurrence/lifecycle/weekly helpers and Money calculations. Actual movement is separate from intention; meal assignments remain plans; daily Pulse is never session-specific. Current recurring expectations and allocation plans are not historical charges. Sparse evidence/unknown values must not become negative outcomes, invented patterns or accomplishment praise. Full definitions and implemented limits: [INSIGHTS_PERSISTENCE](INSIGHTS_PERSISTENCE.md). No independent writable analytics records or UI Session 3 work.


## Insights UI Session 3 — implemented presentation boundaries

The general Overview reflects personal life; recorded financial totals and financial revelations are grouped in Insights → Money. This is presentation routing over the same owner records/calculations, not a second financial engine. Inspector selection uses civil dates and the saved profile timezone for Today; historical selection remains unrestricted by chart range. Evidence disclosures remain available. Session 3 also supersedes the final Daily Edit equal-height Rituals rule: independent authored columns, natural card heights, bounded Ritual scrolling, standard gutters and proportional Day in Three. No persistence/ownership rules change. See [UI_SESSION_3](UI_SESSION_3.md).

## Disco Damage XXXTRA identity correction

Approved Disco-only direction: near-black/neutral charcoal foundations with concentrated blacklight neon and liquid-chrome reflections, rather than a purple/pink dark-mode wash. Color belongs mainly to localized atmosphere, semantic accents, selected states, progress and fine edges. Preserve all layouts, owners, functionality, theme IDs and the other eight themes. See the current [design-system direction](DESIGN_SYSTEM.md#disco-damage-xxxtra--blacklight-identity).


## Final Daily Edit / birthday-light repair

Daily Edit's independent left track is Forecast/Priorities/Movement/Water/Meals; right is Little Rituals/Plan/Mood/Day Pulse/Day in Three. Reflection must not sit after the shared tallest-column boundary. Preserve natural card sizes, one grid-gap token, existing owner captures and no duplicated records. Mobile order (approved November 2026, superseding the earlier mobile order): Horoscope, Book, Plan, Priorities, Rituals, Water, Movement, Meals, Mood, Day Pulse, Reflection, Day in Three. Dreams and fortunes are not Daily Edit cards today; their placement is future/exploratory. The dedicated Mood page is unchanged.

Only ISSYA BDAY! light receives stronger pearl surface separation and neon frosting accents. ISSYA BDAY XXX! dark, Disco and other theme tokens are protected. See [DAILY_EDIT_BIRTHDAY_REPAIR](DAILY_EDIT_BIRTHDAY_REPAIR.md) for validation and existing protected-theme test limitations.


## Daily Edit restoration and final theme-picker copy

The right-only reflection experiment is superseded: restore broad side-by-side Mood/Day Pulse with Day in Three directly below Mood. Preserve upper card placement and natural heights with existing gaps; do not relocate Wellness/reflection to fill space. Approved theme descriptions are centralized metadata, never theme appearance changes. See [THEME_PICKER_LAYOUT_RESTORATION](THEME_PICKER_LAYOUT_RESTORATION.md) for actual verification and the missing-reference limitation.


## Explicit reference arrangement — current Daily Edit

This supersedes the previous reflection-row/right-only experiments. Left is Forecast, Priorities, Movement, Water, Mood, Reflection, Day in Three; right is Little Rituals, Plan, Meals, Day Pulse. Reflection is an independent card with the same Morning/Evening selection and date/period records as Mood; each period keeps its own draft and saved text. Each card is in an independent natural-height stack with the same shared gap. Content growth moves only later cards in its own stack; preserve Ritual scrolling and all existing data/controls. There is no shared reflection row or nested reflection grid in Daily Edit. [DAILY_EDIT_STACKS](DAILY_EDIT_STACKS.md) records the earlier layout verification before the Reflection card was added. Theme-picker copy and all palettes are unchanged by this correction.

## Production readiness Phase 1 — authentication and self-deletion

**Implemented and verified locally:** explicit canonical HTTPS application/Supabase origins for staging/production; paired loopback development endpoints; no request-derived or localhost fallback for missing configuration. Magic links remain invite-only (`shouldCreateUser:false` plus Supabase signup prohibition). No hosted environment was created or changed.

Settings now supports authenticated, same-origin, explicitly typed DELETE confirmation for the current account only. A server-only Auth admin hard delete invokes existing owner/dependency cascades in one Auth database transaction; no piecemeal domain cleanup or new migration. Success requires an acknowledged matching user or a verified missing-user response after uncertainty. Failed/unconfirmed operations do not claim success. Confirmed deletion clears project auth/PKCE/return cookies and HTTP cache, broadcasts a transient logout signal and fully navigates away to dispose private providers/drafts/router memory. Appearance preferences remain. Outstanding JWTs may remain cryptographically valid until expiry; server identity checks deny the removed account and owned records are gone.

These decisions supersede earlier phase statements that self-service deletion was unavailable. Export is offered before permanent deletion; backups follow the eventual deployment retention policy and are not promised immediate erasure. Storage/attachments are currently disabled; introducing them requires revisiting deletion orchestration. Hosted email, invitation administration, TLS/proxy behavior and actual deployment retention still require staging verification. See [PRODUCTION_READINESS_PHASE1](PRODUCTION_READINESS_PHASE1.md).

## Mindspace — separate notebook and thought board

The latest critical correction supersedes the earlier shared-record proposal. Notes keeps knowledge; Constellations catches thoughts. They share Mindspace navigation and appearance, never content records, IDs, tags or save commands. Existing Notes are preserved in place, including anything captured during the prior shared implementation; no automatic migration or speculative classification occurs.

Constellations has independent owner-scoped cards, hashtags, private image assets, revision checks and idempotent commands. Mindspace opens directly to Constellations without a view selector. Notes is temporarily hidden from normal navigation, while its implementation and records remain intact; an explicit `/notes?view=notes` URL retains compatibility. Remember Constellations layout choices. Search and hashtag-board controls precede the board results and one bottom sync footer. The single quick-capture composer is hidden by default and opens below search; closing preserves an unfinished draft. Add/Edit Tags live in anchored floating popovers, not the page flow. Titles and tags are optional. Support text, directly interactive checklists, mixed images/text, pinning, optional dated reminders and confirmed deletion. Hashtag boards filter one canonical card collection; a card can belong to multiple boards without duplication. Tag color is canonical and changes associated chips/edges automatically. The first attached tag in stable order supplies the card's subtle edge; legacy card accent data remains stored but is not offered in the UI. Deleting a tag detaches it without deleting cards. Multiple selected hashtags use AND matching, and Lists/Reminders compose with search. Reminders are in-app dated markers, with no notification delivery. Default created ordering stays stable on ordinary edits; recently-updated sorting is an explicit choice. Mindspace has no global date navigator in either view, though individual card/reminder dates and date sorting remain. Notes shortcuts must not alter notebook records while Constellations is active.

## Whimsy foundation status (local)

The five Whimsy experiences have separate owner-owned persistence and versioned curated references in the local database. Capturing an assignment is an explicit write; merely reading a page never creates history. Source-backed Insights and optional widget/habit projections use actual saved records, omit missing values, and never expose private journal excerpts by default. Weekly Side Quests now has a local complete UI and a published 200-quest reference library. Tarot is now implemented locally with a separate daily draw, 78-card library, and private journal. Dreamscapes is now implemented locally with an original 36-symbol starter library and an off-by-default Daily Edit preview. The later Fortunes local section below supersedes its foundation status. Bookshelf full UI, other Daily Edit widgets, and automatic Ritual completion are not implemented. See [WHIMSY_FOUNDATION](WHIMSY_FOUNDATION.md). This checkpoint does not alter the approved Daily Edit layout or themes.

## Weekly Side Quests (implemented locally)

Each saved Monday-to-Sunday week has one owner-scoped draw. Users draw six distinct possibilities, reveal at most three positions, select exactly three, and explicitly seal the week; reading or opening the page never creates a draw. Individual rerolls preserve other cards and append draw history. Sealed selections do not change when the preferred draw experience changes; later swaps require an explicit confirmation and preserve a dated swap record. Completion is an explicit owner-owned record, reversible without penalty. Prior weeks remain visible. The preferred draw mode and vibe are saved per user with revision checks. Quest references are immutable catalog versions. The full experience is local only until its migrations are separately reviewed for hosted environments.

## Tarot data and interpretation (implemented locally)

Tarot is reflective, not deterministic prediction. Core card identity is stable across future decks, while each reading keeps its deck, spread, exact cards, orientations, local date/timezone, optional question/mood/tags, and original reflection. Exploratory readings enter the Journal only through an explicit save. The daily draw is owner/date unique and persists separately. Personal meanings never overwrite curated reference meanings; follow-up reflections append to history. Reversal preferences persist. Insights use actual saved readings only. All Tarot migrations in this slice are local-only and require separate hosted approval.

## Dreamscapes interpretation and privacy — approved / locally implemented

A dream's date is the date of the sleep experience selected by the user, distinct from the UTC timestamp when it was captured. Short fragments are valid. Dream emotions use the shared Mood vocabulary but never become waking Mood entries automatically. Encyclopedia associations are possibilities and reflection prompts, not predictions or diagnoses. A personal symbol meaning is private and remains separate from immutable shared symbol content. Recurring dream series are linked by the user, never asserted from a matching symbol alone. The Atlas and cross-module Insights count only saved records and leave missing days unknown. Dream text is not sent to third-party interpretation services. Account export and deletion cover private Dreamscapes records. The Dreamscapes Daily Edit preview is independently opt-in, off by default, and shows no private dream excerpt. It reflects only saved dreams for the selected date. Other Whimsy widget surfaces remain planned.

**Fortunes local implementation (hosted rollout pending):** A daily fortune is one immutable assignment for the user's intended local calendar date; an additional opened item is a separate recorded draw and never changes the daily assignment. Reading the Whimsy page does not create a draw or a saved discovery. Explicitly saving preserves a historical content snapshot and, for the Oracle, the question only if the user chooses to save it. Curiosities require verifiable primary source links and original summaries. Oracle/prophecy content is entertainment, never advice or a factual prediction. Optional Daily Edit placement is off by default; Insights uses persisted activity only. See [WHIMSY_FOUNDATION](WHIMSY_FOUNDATION.md).

### Bookshelf and Whimsy editorial integrity — approved, local implementation

Bookshelf tracks reading as explicit owner-owned books and completed sessions. Only one timer may be open per user; an unfinished timer is separate from completed history and survives refresh. Active reading time excludes pauses and is allocated by saved IANA zone across midnight. Pages logged through sessions, current book position, and total pages are different measures. Updating position does not fabricate logged pages; moving backward cannot generate negative pages. Session edits/deletion recalculate derived statistics. Bookshelf's optional Daily Edit widget is off by default, and a reading habit may consume source-derived daily duration only after explicit opt-in in a future Ritual integration. No automatic Ritual write is implemented. Curated Whimsy content keeps stable IDs and versions; newly written content remains draft until editorial approval and source verification where factual.

## Whimsy MVP navigation — approved local behavior

The base `/whimsy` route opens a five-experience overview hub. The Cosmic Observatory opens Horoscopes by default. My Cosmic Profile is a settings modal opened from a clearly labeled header button, not a primary section or Whimsy landing page; closing it preserves the current Observatory section. Explicit `?view=` links to Observatory content sections remain stable across refresh and browser navigation. The shared Whimsy tabs are ordered Observatory, Tarot, Dreamscapes, Fortunes, then Weekly Side Quests. Bookshelf is presented under Collections using its existing records and services; `/whimsy/bookshelf` redirects to `/collections?view=books`, and the saved widget preference remains valid. The five experience cards on the Whimsy overview lead directly to their existing destinations.

**Cosmic Observatory 2.0 (#28, approved local direction):** Keep the five existing Observatory sections and My Cosmic Profile modal. Charts & Calculations is an expandable area within Birth Chart, preserving the existing `?view=` links. Temporary natal, synastry, composite and selected-date transit calculations use the local Astronomy Engine and do not save another person's birth details. Relationship context is optional and does not change calculations. The composite uses shorter-arc planetary midpoints; opposite pairs have no unique shorter-arc midpoint, and composite houses are omitted until independently validated. Unknown or approximate birth instants never produce exact inter-chart aspect orbs. Journal reflection actions use the existing private Cosmic Journal. Historical or category-specific forecast content remains source-gated.

## Cosmic Observatory forecast decision — approved scope, provider unresolved

The Cosmic Observatory is an approved sixth Whimsy experience. Real daily, weekly and monthly horoscopes for all twelve zodiac signs remain required; the earlier choice to continue independent features while leaving the provider unselected was temporary sequencing, not permanent deferral. The current provider investigation must prioritize FreeHoroscopeAPI and must not introduce a recurring subscription. Local natal calculations remain the approved independent calculation authority; do not duplicate them through a hosted provider or send private birth details for public sign forecasts. Daily Edit and Observatory must share one forecast service and canonical sign preference. Only verified provider categories may be exposed. Provider freshness, licensing, cache/saved-reading rights and authenticated web/PWA compatibility must be reviewed before activation. See [provider research and actual-response evidence](ASTROLOGY_PROVIDER_RESEARCH.md). No provider is activated by this decision record.

**Current local Observatory implementation:** The protected sixth Whimsy destination, local profile/chart/library/calendar/journal, shared unavailable forecast contract, and actual-record Insights/recap projections are implemented. Temporary sign browsing remains separate from the saved canonical sign. The 58 original library entries are functional editorial drafts pending approval. Real horoscopes are still required and blocked by provider freshness/rights decisions; no live content, paid service, hosted migration or deployment is implied. See [implementation and QA](COSMIC_OBSERVATORY_IMPLEMENTATION.md).

## CosmyDay forecast MVP — approved November 2026

CosmyDay is the approved no-cost source for the three overview horoscope periods. The earlier provider-unselected language above describes the previous implementation state. Daily Edit and Cosmic Observatory share the same authenticated server route. Only a forecast whose provider period covers the reader's current local date may be displayed. Source text is cached in server memory for at most 15 minutes, with no stale fallback, durable snapshot, account export or offline copy. Display a visible CosmyDay link with every forecast. Other life-area categories remain unsupported. Production release requires a separate approval.

## Sidebar navigation and Collections placement — approved

The desktop sidebar has one viewport-bounded vertical scroll region containing the brand, Everyday (Daily Edit, Planner, Rituals, Wellness, Insights), Life (Envision, Money, Mindspace, Collections — Envision added by #117), Whimsy (Astrology, Tarot, Dreams, Fortune & Fun), then the Themes, Settings and Sign Out utilities. There is no Reflect group. Each sidebar label is the page destination: Astrology opens the Cosmic Observatory on Horoscopes, Tarot opens Tarot Sanctuary, Dreams opens Dreamscapes, and Fortune & Fun opens Weekly Side Quests by default, with one tab row for Weekly Side Quests, Fortune Cookie, The Oracle, Tiny Prophecies, Curiosities and Your Collection (approved November 2026; the earlier Side Quests / Fortunes & Nonsense switcher and nested fortune tabs are retired, and existing links still resolve). Weekly Side Quests is not a separate sidebar destination, and Whimsy pages do not repeat a cross-experience navigation row. On tall screens the utilities rest toward the bottom; on short screens every control scrolls with the rail. The main page scroll remains independent. Expanded utilities are labeled rows; the collapsed rail shows icons with accessible labels and native tooltips. The mobile bottom navigation keeps Today/Planner/Rituals/More; More lists the remaining destinations under the same group headings.

Collections is the approved future top-level Life destination between Mindspace and Whimsy. Its planned sections are Overview, Books, Movies, TV Shows, Games and My Collections; series details belong within the relevant media experiences and overview. The current Bookshelf remains in Whimsy until Collections has a functional destination and a separately reviewed move preserving all book records and deep links. Do not expose a placeholder Collections route as working navigation.

## Tarot Grimoire manuscript status — approved integration, local draft

The owner-supplied 78-card JSON manuscripts are the primary editorial source for the six-chapter Grimoire experience. The original files and their draft statuses remain version-controlled source material. Canonical Muse card IDs, artwork, private interpretations, saved readings, and dream records retain their existing identity and persistence. Swords court manuscript IDs are aliases to the four existing numeric card IDs. A local preview is not publication approval; editorial review is required before deployment. The Dream Encyclopedia page architecture reuses the 36 existing entries and creates no unsupported interpretations.

## UI Polish Batch 2 — approved navigation and Planner terminology

Daily Edit priorities and Planner task cards use the same task completion record. The Daily Edit plan preview omits tasks designated as priorities for that date; the full Planner retains every task. Planner's primary organization language is Workspaces and independent Tags. Earlier workspace-scoped Group records are retained as editable legacy tags so existing names, colors, and task associations are not silently deleted; new tags use the independent Tag model. A later data migration may remove legacy Group storage only after its associations are safely converted. Persistent bottom save-status footers are hidden when there is no error or unsaved draft; save behavior and recovery remain intact. Primary module navigation uses rounded pills, while within-module navigation uses the Fortune Cookie inset selected marker.

## UI Polish Batch 3 — approved Collections arrangement

Books presents Reading Desk and My Library on the same screen. Reading Desk features every Currently Reading book from the canonical library record; My Library retains the complete collection, filters, sorting, and status movement. Reading Atlas remains a separate Books view. Movies, TV Shows, and Games may feature records with their existing Watching or Playing status above the complete category catalog. These featured areas create no separate records or statuses. Dreamscapes keeps its diary view controls with search and filters. Observatory keeps the sign summary card and places Explore Sign above Change Sign beside it; My Cosmic Profile remains a header button opening the existing settings modal.

## UI Polish Batch 4 — approved display behavior

The Daily Edit Bookshelf widget displays one explicitly chosen Currently Reading book, saved in the existing owner-scoped widget preference. A missing or no-longer-active choice falls back to the first current read without changing the saved choice. Collections retains every active book. Featured Reading, Watching and Playing shelves use a bounded horizontal carousel with three desktop, two tablet and one mobile cards visible; the full library remains below. The carousel does not truncate or duplicate saved records. Unsupported emoji remain valid saved Unicode but display a clear fallback on devices without the glyph.

## UI Polish Batch 5 — approved control behavior

Collections overview date filters use the existing Muse calendar and allow a selected date to be cleared. Filtering changes no collection records. Planner task cards show the workspace icon in its saved color beside independently editable tags. Workspace and tag pickers stay separate; older Group records remain available as legacy tags under tag management until their associations can be safely converted.

## Collections consolidation — approved by issue #9

Collections opens on its existing Overview with Board and Library modes; media chips are the primary category selector. The former top-level media row is hidden, while its routes remain valid for detail, creation, Reading Atlas, Series, and My Collections. Advanced filters are collapsed initially and retain their values when hidden. Per-user opening mode, media category, and In Progress shelf visibility are saved in Supabase Auth user metadata without a new table; temporary browsing choices do not change those defaults. The compact In Progress shelf projects the same canonical books and media, linking to their existing tracking flows. Genre selection adapts to existing comma-delimited Book text and media genre arrays without deleting unfamiliar saved values. One to three optional Book emojis use the existing review field.


## Library pagination — approved, implemented

The Collections Library (Library and Board modes) and the Series library show one page of cards at a time: 12, 24 (default), 48 or 96 per page, with identical controls above and below the list showing the visible range, total and page. Only the current page's cards are mounted. Search, sort, status, genre, rating, tag, Series and date filters always run over the entire Library in memory; pagination only slices the result, never decides what matches, and ties sort by title then id so no book repeats or skips between pages. Any change to search, a filter, the category or the sort returns to page 1; changing the page size keeps the first visible card on screen. Page, size, search, filters, category and sort live in the URL (replaceState), so opening a Book and coming back, a refresh or a shared link restores the same page, and the reader's scroll position is restored on return. The last chosen page size is a per-device convenience. This adds no table, column or migration: `readWhimsy` and `readCollections` still load every record for complete statistics, and server-side paging or virtualization remain future options only if measurements justify the cost to cross-record filters and all-time totals. Cards keep one fixed structure (cover, status line, two-line title, one-line creator, one metadata row) so long titles, narrow columns and missing metadata never change card height; the full title stays in the DOM and tooltip. The Reading Desk's Currently Reading carousel still shows every current book.
## Book and TV series organization — approved

Book series group canonical book records in a user chosen reading order. Each book retains its own reading, rating, review, and session history. Series progress counts finished released mainline books; announced or unknown installments remain visible without being treated as read. A series is Caught Up when all known released mainline books are finished and its conclusion is ongoing or unknown. Completed requires an explicit concluded state and no announced installment. Book detail links to the series detail; the Series route remains contextual, without a new permanent navigation level.

Series Discovery (#136) keeps catalog membership separate from personal Library ownership. Opening a book may lazily resolve its series through saved Muse data, Hardcover, Wikidata, then Open Library. Ordered catalog references create lightweight ghost installments only; Google Books edition search runs when the reader chooses Add. Selecting an edition links or creates one canonical Library book and keeps all reading history on that book. Manual titles, order, associations and removals take precedence on refresh; removing a book from a series never deletes it from My Library. The existing Books searches show reliable series metadata as clickable badges on individual book results and show clearly labeled Series catalog results for series-name matches; both open the same contextual Series detail used by Book detail. A separate Series navigation or management entry is unnecessary, while existing deep links and non-book franchise support remain. Source counts and release data are shown only when supplied and must not be treated as proof of a complete series.

**Books & Series pages (#136 completion; on feature branch, awaiting Staging acceptance):** Collections is the only Books home. The standalone Books page (Reading Desk / Challenge / My Library tabs) is retired: Reading Desk and the Reading Challenge appear on Collections › Books, Reading Atlas lives at `/collections/reading-atlas`, and Library browsing (search, status incl. Archived, sort incl. author, genre, series) is the Collections toolbar. A book has its own page at `/collections/books/<id>`; a series has `/collections/series/<saved id>` or `/collections/series/<source>-<catalog id>`. Viewing a catalog series never saves it; the first Add or star saves it. Quick Add saves the chosen edition and its confident series membership; "Which edition?" is asked only when editions differ in format, length, publisher, year or language. Catalog enrichment fills only empty book-level fields (synopsis, first publication, genre, missing artwork) and never page counts of a saved book or any reader edit. Back from a book or series returns to where the reader came from (search, book, series or Collections); legacy `/whimsy/bookshelf` and `?view=books` links resolve to these pages. Series completion counts **primary books only** (whole-number catalog positions); prequels, novellas and companions are Additional works tracked separately, collections and box sets are never counted, and edition formats (adaptations, split editions) are not shown. Ambiguous catalogs are flagged on the page rather than silently classified.

TV shows remain the parent records for optional season summaries and episode records. A season can be marked watched or tracked with simple manual counts; episode activity remains optional and independently preserved. Released seasons and episodes determine current progress; announced seasons and episodes do not reduce the available progress count. A TV series is Caught Up when all known released seasons are watched and its conclusion is ongoing or unknown. Completed requires an explicit concluded state and no announced season. Unknown conclusion never implies completion. Existing manual show status, series memberships, episode records, and viewing activity remain intact.

## Installed app — approved

Muse opens standalone when installed. Offline caching and service workers are not part of this decision and need separate approval. On iPhone, an installed app keeps its own session separate from Safari: email code and Google sign-in work inside the app, but an emailed magic link opens in Safari and signs Safari in, not the installed app. User-selectable themes are unchanged; only the status-bar color follows the active theme.

## Book lookup — approved

Book lookup only assists manual entry; saving a book never depends on an outside service. Imported values fill only empty fields or fields a previous import filled, so the reader's own entries are never overwritten; "Clear imported details" removes only imported values. Existing books are never changed by lookup; any future metadata refresh requires explicit confirmation. Missing information stays missing: page counts come only from edition-specific records (never work-level medians), formats map only when clearly stated, and genres map only onto Muse's existing book genres. Imported page counts set Total pages only, never the starting or current page. External text is stored and rendered as plain text, and covers must be HTTPS. Every book write (editor save and shelf status moves) carries the optional lookup fields so they are never silently dropped. The Google Books key is server-only and never exposed to the browser. Lookup uses free services only.


## Reading tracker integrity and statistics — approved

Muse is the reader's primary reading tracker, so reading records are never reset, replaced or silently removed.

- **Timer.** The running timer lives on the server and survives refreshes, closed browsers, app updates and device switches. An uninterrupted stretch longer than 3 hours is never saved without the reader's answer: on return (open, refresh, resume, other device) or at Pause/Finish, Muse asks "Were you reading the whole time?" and offers keep, "I stopped at", "I read for" and "discard this stretch". Long reads are valid; earlier reading in the session is never removed, and a corrected timed session stays timed. A confirmed stretch is not asked about again.
- **Offline.** A timer change that cannot reach the server is kept on the device with its original time and shown as "not synced yet"; it is never presented as saved. On reconnect the identical command is retried once; if the session changed elsewhere, the server copy wins.
- **Pages.** Pages read and current position are separate. A reread records the pages read (pages 100–120 is 20 pages) and never moves the current place; changing the current page in the book editor never counts as pages read. Pages are never negative.
- **Completions.** Every finished read is a completion. Rereads add a completion and never erase an earlier one; starting a reread opens a new reading cycle. Books completed counts completion events, unique titles counts distinct books, and annual "books" goals count completion events. Earlier reads can be corrected or removed explicitly in the book editor. An existing finish date counts as one completion; no completion is invented.
- **Archive.** A book with reading history is archived rather than deleted: it leaves the shelves, Collections and the Reading Desk, while its sessions and completions keep counting. Archived books are restorable. Permanent deletion of a book with history requires an explicit acknowledgement that states the sessions, time and pages being removed.
- **Statistics.** Calculated only from saved records, always live (no stored totals), so edits and deletions apply everywhere immediately. Active time excludes pauses and is split at local midnight in each session's saved timezone; pages stay on the session's saved date. A reading day is a local date with time or pages, counted once. The current streak counts consecutive reading days ending today, or ending yesterday until today is read. Pace = pages ÷ active hours using only sessions with both. Average session uses timed sessions only. Completed-read averages use only reads that have the measured value. Calendar completion time is inclusive. Time-left estimates need at least two timed sessions with pages (20 minutes total) for that book.
- **Scale.** Every Whimsy record is read page by page with no ceiling, so all-time statistics stay complete.

## Reading cycles, per-read opinions and Finish Book — approved

One library book, many reads. Book-level metadata (title, author, cover, genre, edition details) and Book in Three Emojis are shared by every read; each read keeps its own dates, sessions, time, pages, pace, rating and review.

- **Read ids.** Every read has a stable id. A finished read is a completion whose id is that read's id; the read in progress is the book's `cycleId` until it finishes. A new id is created only when a read starts (from Finished back to Reading/Paused, or the first time a read needs one), deterministically from the book's revision so retries reuse it. Starting a read never edits earlier reads; finishing closes exactly the read in progress, and a retried finish never adds a second completion. Finishing and restarting on the same day are two distinct reads.
- **Sessions.** New timed sessions take the read id the timer recorded when it started (it follows the timer across devices); new manual sessions default to the current read and offer "Which read?" when a book has more than one. Editing keeps a session's read unless the reader changes it.
- **Older sessions.** Sessions saved before read ids are never rewritten automatically. They belong to a read only when unambiguous: the book has a single read, or the session date falls after the previous finish and on or before this finish, and is not a finish date that a later read could share. Otherwise they are "not linked to a read": counted in every period total, listed in book details for the reader to assign, never guessed. Removing a read leaves its sessions in the totals as not linked.
- **Ratings and reviews.** Each completion may carry its own `rating` and `review`. Finish Book and the editor write them to the read being finished; a reread starts with none so earlier opinions are never overwritten. Older book-level values are copied onto a read only when the book has exactly one finished read; with several reads they are preserved as `unassignedRating`/`unassignedReview` until the reader assigns them, and a save can never drop them unless a read now holds them. Book-level `rating`/`finalThoughts` mirror the latest rated/reviewed read for cards and Collections.
- **Book dates.** Book-level start/finish describe the current read only (the server requires finish ≥ start). While a book is not finished, earlier finish dates live only in its completions.
- **Book in Three Emojis.** Optional, zero to three emojis per book from the shared picker, counted by grapheme, one set shared across rereads.
- **Statistics.** Completed reads, unique books and rereads stay distinct; each completion counts in the year it finished; sessions, pages and time count on the days they happened. Per-read statistics use only that read's sessions and update immediately after edits. No migration: all of this is optional fields inside existing book, session and timer records. A past read recorded later is marked `historical` and, like an imported completion, owns only sessions linked by id (see “Finishing a book, now or in the past”).

## Finishing a book, now or in the past — approved 2026-11-20 (historical reading, bulk sessions, half stars)

One Finish Book workflow (`components/whimsy/FinishBook.tsx`, engine `lib/books/completion.ts`, save `lib/books/finish.ts`) serves every entry point: Add Book's **Read** choice (already read), the status menu (and Edit book's status menu when nothing else changed), a session reaching the last page, the live timer's **I finished this book**, the reading log's **Log several sessions at once**, and Your reads' **Add a past read**. Every entry point uses the same date rules, half-star rating, emojis, favourite and final thoughts; there is no second completion or review system.

- **Nothing changes until Save.** Choosing Finished opens the sheet; Cancel leaves the status, sessions and timer exactly as they were. Already read saves the new book only together with its finished read. Book, sessions and (from the timer) the cleared timer are written in one transaction (`save_book_reading`); a failure writes nothing, and retries reuse command ids derived from the exact command, so a read or session is never recorded twice.
- **Dates.** A finished read needs a book and a real finish date, never in the future; the start date is optional and an unknown start stays unknown. Only a read finished now defaults to today (status menu, last page, timer); Already read and Add a past read start with no date. With sessions, the first session suggests the start and the last session suggests the finish only when it reaches the last page; suggestions are labelled "From your sessions", and the reader's own dates win. A start the book already knows and that is earlier than the first session is kept.
- **Two ways to record.** *Start & finish dates* creates the completion and no sessions: no minutes, pages per day, streak days or pace are invented. *Reading sessions* enters many rows at once (date, starting page, ending page, optional minutes, optional note); each becomes one manual session linked to the read by id. A blank starting page continues from the row above (cumulative progress needs only the page reached). Minutes become active time placed in the first free stretch of that local day (never overlapping another session, never crossing midnight); manual sessions are already excluded from time-of-day patterns, so that placeholder clock time is never read as a habit. Rows without minutes keep pages and dates and record no time.
- **Validation, never silent repair.** Real, non-future dates inside the read; whole pages within the edition; ending page not before starting page; rows in the order shown must be chronological (Sort by date is offered, not applied); overlapping progress and repeated rows are rejected inline; several sessions on one day are allowed; minutes 0–1440. Pages already logged for the same read need explicit confirmation. A current read cannot finish before its own logged sessions or before the previous read's finish.
- **Reads.** Finishing closes the read in progress under its own id (existing sessions stay linked). An earlier read added later ("An earlier read", Add a past read, Already read for a book already finished) is another completion of the same book, marked `historical`: like an imported completion it owns only sessions saved with its id and never takes older unlinked sessions by date. It may not overlap another read (or the read in progress), and the book's status and current read are untouched.
- **Timer.** I finished this book is available while the timer runs and at the check-in; the sitting closes, the sheet shows its time and starting page with the ending page prefilled from the book's length (asked for when unknown). The sitting keeps its own date; the completion defaults to today. Cancel returns to the check-in with the sitting intact.
- **Half-star ratings (Books).** 0.5 to 5 in halves; unrated is its own state and is never stored as 0. Saved ratings are kept exactly (an imported 4.25 is not rounded unless the reader changes it). Every Books rating input uses `StarRating step={0.5}` (tap a star twice for its half; a mouse can click the star's left half; arrow keys move by half a star); every display uses `RatingStars` (half fills, exact number in its label). Collections media ratings stay whole stars (their column is `smallint 1–5`). The Library rating filter lists half steps.
- **Statistics.** Completions count in the month and year they finished, never the day they were entered. Date-only reads contribute completions, goals, genres, calendar days (when both dates are known) and ratings only. Session-based reads contribute exactly their recorded pages and minutes on their own dates. The book ritual plays only for a read finished in the last week; historical entries get a quiet confirmation.

## Living Library (#135) — approved 2026-11-09, local implementation

Books is the reading hub inside Collections. Opening a canonical book should bring its cover, reading action, progress, series context, sessions, journal, read history and edition information together. The Reading Desk, Library and Book detail remain views over the same book, session, timer and series records. A completed distinct book remains completed for series progress while a reread is in progress; rereads do not create another series book. Current reading status and historical completion remain separate facts.

Quotes and thoughts are book-owned private journal entries. Capture needs no timer. An entry may optionally reference a read or session; deleting a session clears the optional link and keeps the writing. Session notes, per-read reviews and independent Mindspace Notes retain their own meanings. A book's permanent deletion removes its journal with the book; archiving preserves it. Journal entries are included in account export.

Starting a timer from a planned or finished book may transition it to reading, preserving read history. Discarding the unsaved timer requires the named Muse confirmation and restores the previous book status only if the automatically changed book has not since been edited. Saved sessions remain separately editable and deletable. The book atmosphere is local to its detail view and never changes the global theme. Cover-derived colors have a theme-aware fallback; covers remain optional. Large-library controls browse complete canonical records while visible covers render in batches.

The book's existing recoverable timer offers an open sitting (count up) and an optional timed sitting (count down to a chosen minute target, then count overtime). Reaching the target never stops or saves the session. Actual active segments, excluding pauses, are the only source of saved time, daily goal progress and streaks. A target celebration occurs once per sitting on the device while Muse is visible; sound follows Muse's independent sound preference and reading haptics have their own off-by-default preference. Browsers may suppress background sound or vibration.


## Reading DNA, milestones and Year in Review — approved

Reading Atlas has five sections, chosen with a compact segmented view selector (not page tabs): **Overview** (core statistics, Reading Challenge, goals, activity charts, rhythm, calendar, per-book progress, session history), **Reading DNA** (personality, favorite genres, genre breakdown, habits, book emojis), **Patterns** (see #50 below), **Books & Milestones** (superlatives, milestones, completion history with per-read ratings) and **Year in Review**. The period selector (today/week/month/year/all) applies to the first four; Year in Review has its own year selector listing only years with reading. Every figure is calculated live from saved records (`lib/whimsy/reading-dna.ts`); nothing is stored as a snapshot.

- **Periods.** Completions belong to the period of their finish date; sessions to their saved local date.
- **Genres.** A book counts fully in each of its genres, so shares can add up to more than 100% (the breakdown says so). Names group case-insensitively and show the most used spelling. For statistics only, common aliases resolve to the preset genre (sci-fi/SF → Science Fiction, YA → Young Adult, non-fiction, lit fic, memoirs…; `canonicalGenre` in `lib/collections/genres.ts`); the saved text is never rewritten. "Books finished" counts unique books; "reads" counts completions. Genre time and pages come from that period's sessions of books with the genre. Books without a genre are noted, not guessed.
- **Favorite genre** is three separate answers: most finished reads, most active time, most pages. Ties go to the most recent activity.
- **Book emojis.** Emojis belong to each read (0–3 per finished read; a reread starts empty). Older book-level emojis count once, at the book's latest read. Each book counts each emoji once; the same emoji with or without its emoji-style selector is one, skin tones stay distinct. Only books with a finished read in the period count, and each book counts once per period even if finished several times. Ties: more recent finish, then the slot it was chosen in. **Year in Three Emojis** is the top three for books finished that year, with partial and empty states.
- **Habits.** Weekday and month use reading days (time split at local midnight). Favorite reading hour uses timed sessions only (manual entries have no reliable clock time), split at local hour boundaries in each session's own time zone, and needs three timed sessions. Most consistent month is the highest share of its days with reading, needing at least 14 eligible days (the current month counts days elapsed).
- **Superlatives.** Longest/shortest use books with a page count (shortest needs two); fastest finish uses inclusive calendar days of a read with a start date; most time/sessions use the period's sessions; highest rated uses each read's own rating and reports ties.
- **Personality.** Genre label from unique books finished in the period, needing at least 5 with a genre: one genre in ≥50% → that genre's persona; ≥5 genres and none above 30% → The Genre Explorer; top two genres covering ≥70% → The Two-World Reader; otherwise The Curious Reader. Behavior traits (at most three, fixed order) need their own data: Night Owl / Early Bird (≥10 timed sessions, ≥5 timed hours, ≥40% between 9 pm–3 am / 5–9 am), Weekend Reader (≥10 reading days, ≥60% on weekends), Steady Reader (≥30 eligible days, reading on ≥60%), Long-Haul Reader (≥10 timed sessions averaging ≥60 min), Little and Often (≥10 timed sessions and ≥10 days, averaging ≤20 min), Comfort Rereader (≥2 rereads, ≥20% of finished reads). Each result shows its evidence. Playful copy never claims content the data does not show (dragons appear only when 🐉 is on at least two books).
- **Milestones.** A fixed ladder (first book, 100/1,000/5,000/10,000 pages, 10/50/100 hours, 30/100/365 reading days, 100/500 sessions, 7/30-day streaks, 10/25/50/100 finished reads, rereads included), each reached on the first date the saved history crosses it and recalculated after edits. Celebration state (`readingMilestones: {seen, since}`) is stored on the account's Bookshelf widget preference, so it syncs across devices without a migration; every writer of that preference carries it. The first visit records everything already reached as a silent baseline (no flood); afterwards only newly reached, never-shown milestones celebrate once with a quiet Star Shimmer. A milestone removed by an edit and reached again is not celebrated twice. Celebration is never written before data has loaded.
- **Year in Review.** The numbers (finished reads, unique books, rereads, pages, active time, reading days, sessions, longest streak within the year), personality, books, Year in Three Emojis, a monthly timeline and milestones reached that year. Annual figures never mix with all-time ones.

## Bookshelf & Reading Atlas final polish (#50) — approved November 2026

- **Reading Challenge.** A challenge is a yearly books goal in the existing goals store, never a second store: a goal pinned to one year (`recurs:false`, Jan 1–Dec 31) wins; otherwise a repeating yearly books goal applies. Every finished read counts in the year of its finish date, rereads included. Pace wording is encouraging and never judgmental; reaching the target celebrates once per year and target. Bookshelf shows a compact card; Reading Atlas Overview shows the full card with a year picker and a shelf of finished covers with numbered empty slots.
- **Patterns.** Ratings per read (unrated reads noted, not averaged); weekday × hour rhythm from timed sessions only, in each session's own time zone, split at hour boundaries (midnight-safe), with a table alternative; formats with "Not recorded" kept visible; finish speed in inclusive calendar days of each read's own dates (reads without a start date are excluded and counted); authors with co-authors split, reads vs unique books, and new vs returning for a period ("new" = first finished read by them falls in the period); series progress uses Collections' own `seriesProgress` rules; emojis by genre and by year. Every figure opens the books behind it.
- **Keepsake.** Year in Review offers "Make a keepsake": a PNG of a year or of all time, drawn in the browser and saved only to the device (nothing uploaded or stored). The person chooses each section and the shape (4:5 post, 9:16 story); reviews are private writing and stay out unless ticked. Covers are not drawn. Sections that do not fit the shape are named, never silently dropped.
- **Living Universe.** `challengeSignals` and the pure `lib/whimsy/atlas-insights.ts` outputs are the factual inputs for the future Living Universe engine; no editorial copy is generated from them yet.

## Aspirations (#54) — approved November 2026

~~Rituals has two tabs: **Habits** and **Aspirations** (`/rituals?view=aspirations`).~~ Superseded by #117: Aspirations now lives in **Envision** (`/envision`), unchanged; old links redirect. There is no separate Goals destination.

- **One authority per number.** An aspiration owns its own target, milestones and journal. Connected progress is read at display time from the authoritative module through the shared progress engine (books finished, reading time, pages, tasks completed, workouts, workout minutes, water) or the Reading Challenge, never copied. The Reading Challenge shows in Aspirations automatically; its target is edited only in Bookshelf, so every place agrees.
- **Progress kinds.** Milestones (equal weights by default; optional weights), a number (latest dated journal value), a percentage, done or not yet, and from Muse. Each has exactly one calculation. Unknown progress is shown as unknown, never zero.
- **Savings.** Money has planned allocations but no confirmed savings balance, so savings aspirations use recorded numbers, labeled "Updated by you".
- **Supporting habits and tasks.** Links are ids only. A habit shows its own consistency (last 30 days, current streak) beside the aspiration and never moves its progress. Linking a Planner task never changes it; unlinking or deleting an aspiration never deletes habits, tasks, books or transactions.
- **History.** Journal entries are added, never edited; completing a milestone adds an entry. Completing asks for an optional reflection. Archiving keeps the completion date; reopening clears it.
- **Celebrations.** Milestones, quarter thresholds and completion use `celebrate()` with the person's Muse Magic and sound settings; each threshold is stored on the aspiration so it celebrates once across devices. A new aspiration records thresholds it already meets as a silent baseline.
- **Living Universe.** Aspirations speak through the Almanac (milestone done, past halfway, finished, moving again after 3+ quiet weeks); quiet stretches are never counted out loud.
- **Privacy.** Owner-only tables; nothing is shared or shown on profiles.
- **Milestone details.** Each milestone can have a target date (it appears in "Coming up" within 30 days), a description, notes, a weight (how many steps of progress it counts as; default 1) and one of the aspiration's linked Planner tasks.
- **Renewal.** Monthly, quarterly and yearly aspirations can be renewed for the next period. Renewal creates a new aspiration linked to the earlier one (`renewed_from`), with the same name, measure, habit and task links and milestone steps (unchecked, without old dates or notes), a fresh journal and fresh celebrations; a Reading Challenge connection moves to the next year's challenge. The earlier period keeps its progress, journal, completion and reflection unchanged, and the detail view lists every period. Open-ended goals continue instead (edit the target date). Each aspiration can be renewed once; deleting an old period never deletes a newer one.
- **Your order.** With "Your order" sorting, no timeframe filter and no grouping, cards can be dragged into place or moved with Earlier/Later buttons (keyboard and touch). Only cards whose position changed are saved; the order syncs across devices.
- **Insights.** Insights → Plans & Rituals shows Aspirations for the selected range: on-time completion (finished by the target date, among aspirations due in the range; open-ended and archived-unfinished goals are not due), aspirations finished, milestones reached, monthly milestones and finishes, a category table and recorded progress. The Aspirations page keeps the day-to-day view.

## The Muse Almanac and Living Universe voice (#53) — approved November 2026

Stephanie approved the #53 discovery recommendations on 2026-11-06 and delegated line-level copy approval ("I don't need to approve every one"); she reviews by exception.

- **Architecture.** Signals (facts from existing module functions, never recalculated) → the Almanac (versioned words in `content/almanac/`) → a pure, deterministic selector → surfaces. Signals carry no prose; entries carry no math. No generative AI or external text service at runtime.
- **Formats.** Whispers (one line in context), Little Revelations (cards with evidence), Field Notes (weekly/monthly, the Recaps presentation), Constellations (rare, opt-in cross-module comparisons). New formats can be added without restructuring.
- **Mantras.** The seven fixed module mantras stay as module identity. Daily Edit and Insights keep their once-per-local-day rotation, and their collections may grow to 20+ lines. The rotating, personal voice lives in Whispers. The eight-hour rotation stays retired.
- **Defaults.** Sensitive observations (mood, money, body metrics) are off until the person turns them on. Cross-module observations default on only for non-sensitive pairs. Nothing is shared automatically.
- **Storage.** The library lives in repo JSON, reviewed in PRs. Settings will live in auth user metadata (the Insights precedent). Impressions and dismissals will use a small owner-only table (ids and dates only), approved for P2 and released staging first.
- **Little Revelations.** The existing Insights cards move onto the Almanac with the same facts, thresholds, caveats, basis and record links; only the words gain variants.
- **Voice.** `docs/ALMANAC_VOICE.md` is the guide; `lib/almanac/voice-rules.ts` enforces its checkable parts for both Almanac lines and celebration copy.
- **Surfaces (implemented).** Whispers on Bookshelf (also when embedded in Collections), Rituals, Dreamscapes and Tarot; reading persona and record observations at the top of Reading Atlas Overview; Little Revelations on Insights in rotating Almanac words; Field Notes for the last completed week and month on Insights Overview; Constellations beside the existing comparisons in Insights → Mood & Energy. Nothing appears on Daily Edit.
- **Sensitive setting.** It governs new, proactive observations (Whispers, Field Notes, Constellations). The existing Insights cards for mood and money were already shown before the Almanac and keep showing; only their words gain variants.
- **Quietness.** Quiet shows only Insights (cards and one Field Note); Balanced allows one line per page; Chatty a little more. Off shows nothing and keeps the original Insights wording.
- **Dismiss and mute.** "Don't show this again" retires that entry for the person; "Fewer like this" mutes its family until brought back in Settings. "Start fresh" clears the impression history but keeps settings.
- **Field Notes honesty.** A note is shown only when Insights has loaded data for its whole period; a section whose source is missing or zero is left out.
- **Mantras.** Daily Edit and Insights collections grew to 21 lines each, still one per profile-local day.

## Dream symbol library and credits — approved November 2026

Stephanie approved importing the HeartYearning Dream Symbols Dataset with attribution (its stated terms: research and educational use; commercial use requires attribution with a link to tool.heartyearning.com). If the owner asks, it is removed. Muse’s own 36 entries stay as written and take precedence; an imported interpretation is always shown with its source and link, presented as a possibility rather than a fixed meaning. The Encyclopedia footer and entry pages credit HeartYearning. Settings → Open Source & Credits lists every third-party content source and software library with its license and required attribution; adding a library or content source means adding it there.


## Mobile polish (issue #5) — approved November 2026

- Mobile More lists Appearance (before Settings) once, under a single popover title; no second label repeats it.
- Dialogs size to their content by default. Editors and pickers that scroll inside (book and media editors, feeling picker, dream picker) opt into the `tall` size. Mobile dialogs stay centered and within the safe area.
- Week toolbars (Rituals, Nourish) use one joined ‹ This week › control without date-range text; the board itself shows the dates.
- Money shows the reporting/paycheck period as a readable range (for example “Nov 1 – 30, 2026”), never raw ISO dates. Period and selected date remain separate.
- Collections remembers the last chosen sort on the account with the other view preferences. On mobile, Status and Sort sit behind Filters.
- Planner keeps the Task List button and day controls in one compact toolbar row on mobile; search and Filters are inside the Task List sheet.
- Dream Diary and Tarot journal filters fold behind Filters on mobile; active-filter counts include type and non-default sort.
- Cosmic detail dialogs (placements, aspects, library entries) name the place in the dialog title (“Your birth chart”, “Astrology Library”) so the hero heading is never repeated, and the summary appears once.

## Wellness goals and Connected Rituals (#30) — approved November 2026

- **Track once, reflect everywhere.**
  - A workout, water log, reading session, finished book or completed task has one owner.
  - Connected Rituals, goals, Daily Edit and Insights derive from it and never copy it.
  - Derived Ritual values are read-only; change the source record instead.
- **History is preserved:**
  - Goal changes apply from the current period.
  - Pausing or retiring is a dated state, never a failure or a deletion.
  - Ending or changing a Ritual connection stores exactly what was shown.
  - Hydration days keep the goal that applied that day.
- **Unknown is not missed.**
  - No record means unknown.
  - A recorded zero is real.
  - A missing duration or nutrient makes the measurement incomplete, never zero.
  - Copy is non-punitive: "Below target", not "Failed".
- **Supported scope only.** Sleep is not tracked, steps are typed by hand, and external health connections need separate approval.

### Weekly Wellness V2 — approved November 2026

- Wellness keeps its four tabs. Goals is one page: the goals band (the week on screen), the Monday–Sunday week, then Progress & Trends.
- The week is a view. Workouts are the existing planned movement, completed records and outcomes; water is the Daily Edit total; steps are the existing step days. Nothing is entered twice.
- Several workouts share a day and complete independently. Only today or earlier can be checked off. A rest day is an outcome: never a workout, never a miss. One workout of the same name per day (the existing rule).
- Moving a plan never moves a completed record. "Repeat last week" copies plans (never completions) to today onward, with undo. It is a copy, not a recurrence engine, and is the approved way to repeat a routine; rule-based recurrence is not planned.
- Nutrition is optional and hidden until shown. Daily totals are typed (`nutrition_days`), separate from planned meals; with no entry, a planned-meal total may show, labelled "planned". Nothing is copied from meals unless asked. Nutrition goals keep measuring planned meals as before.
- Workout streak is weeks in a row with at least one completed workout; an open week never breaks it. (The earlier page had no streak; this is new and derived.)
- Workout kinds and macros use charts 1–3, the only inks distinct in every theme.

## Insights 2.0 — Life at a Glance (#97) — approved November 2026

- Insights is one page with a Day / Week / Month / Year selector over Daily Edit, Dayprint and Bookshelf. The detailed module Insights are hidden behind `CLASSIC_INSIGHTS` (lib/insights/flags.ts), not deleted.
- The Dayprint's home is Insights → Day. Mood keeps all check-in logging, editing, deleting and sharing, with a compact history that links to the Dayprint.
- Insights is read-only and derives everything from canonical records; it never stores summaries.
- Missing days are never zeros; averages state how many days they rest on; water units are never mixed; priority outcomes keep done / open / not recorded apart.
- "Now reading" is a current snapshot and is labeled as such; period reading stats only use sessions and finishes dated in the period. Reading time is never shown as completion.

## Unified Insights (#32) — approved November 2026

- **Macro figures:**
  - Each stays in its own unit, links to its owner and explains how it is counted.
  - Nothing is combined into a score.
  - A module without records is omitted, not shown as zero.
- **Cross-module comparisons:**
  - They are descriptive only, on shared local dates, with sample sizes.
  - They are suppressed below five days per side.
  - They never imply causation.
  - They use completed records, not intentions.
- **Personalization:**
  - Overview always shows; other sections can be hidden without affecting data.
  - The Daily Edit goals glance appears only with an active goal and can be turned off in Customize Insights.
- **Recaps:** factual aggregates exist; any presentation needs separate approval.

## Wellness goals follow-up decisions — approved November 2026

- **Nutrition goals are planned, not consumed.**
  - Protein, calorie, carb and fat goals measure meals in the plan.
  - Every surface labels them "(planned)", and results read "Plan meets target" or "Plan below target", never "Met".
  - Muse does not record confirmed intake.
- **One completed workout per movement type per day.** `movement_records` is unique per account, date and type. Several sessions in a day are supported across different types; a second session of the same type is not recorded separately (its minutes can be combined in the duration). Supporting repeated same-type sessions is an open, separate decision that would need a data model change.
- **Recaps.** The factual engine (`recapFacts()`) stays. No Recaps UI is built; it will be integrated into the broader Living Universe editorial experience later.
- **Wellness → Goals vs Aspirations.** Wellness Goals are measurable wellness targets computed from Wellness records (workouts, minutes, planned nutrition; hydration via its tracker goal). They are not life goals, intentions or qualitative aspirations. The future Aspirations feature under Rituals owns those, and must not duplicate Wellness targets. It may reference them, reusing the shared progress engine rather than a second copy.

## Invited-user onboarding (#29) — approved November 2026

- Muse stays invite-only and passwordless; onboarding never creates or exposes another account's data.
- Only accounts the server marks as not onboarded see onboarding. Existing accounts are never forced through it, and finishing it is one-way.
- Onboarding saves only the person's own name, timezone and completion. Theme and glass are chosen with the existing pickers; once signed in they follow the account across devices (see Theme Atelier).

## Muse Social & Personal Profiles (#16, #26) — approved November 2026

- **Private first, optional social.** Nobody is discoverable until they choose to be; discovery is by username only (exact, or a prefix of at least three characters) and there is no public directory or public profile. Friendships are mutual. Pausing social keeps friendships but shows friends nothing.
- **One social identity** (`social_identities`) serves Profiles now and Stream (#27) later: unique case-insensitive username, display name, illustrated avatar, discoverability and participation. People are addressed by a separate public id; auth ids and emails never reach other people.
- **Avatars are bundled illustrations.** A person chooses one of Muse's own illustrated characters (magical, everyday-life and creature styles); only its id (`avatar_id`, e.g. `reading-dragon`) is stored. No photos or image data are uploaded. Custom uploads may come later as a separate option without changing friendships. Banners are gradient presets.
- **Revocation is immediate and database-enforced.** Every cross-person read checks current friendship and blocking at call time; removing or blocking a friend ends access on the next read. Future selected-friends audiences keep their original membership and never grow automatically.
- **Profiles are curated museums, private by default.** A new profile is private; new Showcases start as drafts. Friends see a profile only when it is shared with friends, and only Showcases marked for friends.
- **Profile theme is page-scoped.** While *someone else's* profile is on screen the whole page wears that owner's chosen theme; leaving (by link, Back or reload) restores the visitor's own theme. The visitor's Crystal/Frosted preference and any applied Theme Atelier remix are never changed. (Approved November 2026, #64.)
- **Your own pages keep your theme.** My Profile, Friends, Showcase Studio and first-time setup wear the person's app theme. Their profile theme appears only in "Preview as a friend" and in Customize's live preview. A full page load paints the saved theme before first paint (no flash of the default theme).
- **Personality badges** are self-selected, hyper-specific confessions (about 60, six categories: Books & Fictional Crushes, Theater & Entertainment, Creative Pursuits, Pets & Everyday Life, Mystical & Cosmic, Gaming & Personality), never earned or tracked, at most six, shown in the identity area beside the name and tagline. Each keeps its icon; the pill border carries its category colour. Stored ids never change; retired wording resolves through aliases. Collectible pins (Pin Cabinet) are a separate future feature.
- **Showcase items are frozen, approved snapshots.** Each item references its source record plus only the fields the owner approved (enforced by a database allow-list). Source changes never alter published content; the owner sees **Update from source** with a before/after preview and must confirm. Items whose source is deleted are hidden from friends. Removing an item or deleting a Showcase never deletes source records.
- **Safe adapters, module by module.** Books, movies/TV/games, curated lists (name, description, count), tarot cards (card only), dream symbols (symbol only), ritual streaks, completed side quests and written little victories. Money milestones are words only, checked for amounts, never linked to Money records. Planned extensions kept in scope: selected tarot readings, dream moments with approved excerpts and approved note excerpts, each with its own adapter.
- **Navigation.** My Profile lives in the sidebar's account area (and mobile More); Customize, New Showcase and Friends open from My Profile.

## Theme Atelier — approved November 2026

- **A theme remix studio, not a design-system editor.** #57 owns typography, component shapes, radii, border widths, spacing, sizing, layout and interaction structure; these are identical in every theme. Theme Atelier changes only per-theme colour, gradient, glass and atmosphere values (the token set in `app/themes.css`, plus the atmosphere layer lists and multipliers).
- **One theme engine.** A remix is an official base theme plus sparse changes. Applying it keeps `data-theme` on the base and adds one generated, scoped rule (`data-atelier`), so materials, Disco light, birthday confetti and every theme-aware rule keep working. No parallel engine.
- **Official themes are never modified or stored.** Editing an original always creates the person's own copy; "Back to original" removes every change.
- **Experiments are isolated.** The editor previews in its own frame; the real app changes only on an explicit Apply of a saved theme. Choosing an official theme leaves any applied remix. Undo/redo, unsaved indicator, reset, drafts, save-as-new and comparison are standard.
- **Applied appearance syncs across signed-in devices**; the newest change wins.
- **Direct manipulation of glow spots**: + Add Glow creates a bloom on the preview canvas; handles (move, resize) show only while editing. Glows support colour and opacity, reach and softness, circle/ellipse, blending, duplicate, hide, delete and reorder. CSS radial glows cannot rotate; angled light uses linear/conic layers.
- **Limits**: up to eight of the person's own layers on top of the editable, hideable, always-resettable built-in layers; six stops per layer; 200 saved themes per account.
- **Mood colours** stay in Advanced and keep their semantic meaning.
- **Disco Damage XXXTRA!** is unchanged; its first-shipped light and atmosphere are restorable inside a remix.
- **Safety**: themes are private (owner-only RLS). Imported files are versioned JSON; only typed, allow-listed values are accepted and no CSS or script is ever executed.
- **Readability** warnings (WCAG, measured on composited glass) never auto-correct creative choices.
- **Handing themes to Muse**: Stephanie exports a file and hands it to Claude. A *new official theme* gets its own id, name and description, and inherits special theme effects (Disco light, glitter, foil; birthday confetti) only when explicitly chosen. An *update to an official theme* keeps its id and name. Before an update, the remixes built on that theme are frozen and today's version is kept as a frozen theme, unless she opts out; unfrozen remixes show a warning when their base has changed. Frozen themes keep every token, layer and glow; effects that belong to a theme id itself (e.g. Disco's glitter stars) still follow the official theme.

## Stream of Consciousness (#27) — implemented on feature branch, awaiting review

- **Optional and private first.** Stream needs a social identity; new posts are Only me until the author chooses Friends or Selected friends. Nothing is ever posted automatically.
- **Chronological only.** No ranking, trending, follower counts or engagement streaks. Never fake friend activity.
- **Canonical records, frozen snapshots.** Activity posts reference a real saved record and keep only the fields approved at publish time. Sensitive records (moods, dreams, tarot readings, astrology, money) start with nothing extra ticked. Deleting a post never deletes its source; deleting the source hides the post.
- **One contextual reaction plus Comment.** React (statuses, reading/watching, Whimsy), Send Love (difficult moods), Share Joy (happy moods), Cheer (habit milestones), Celebrate (celebrations and money). Mixed moods are neutral unless the author picks a tone.
- **Money milestones** use a dedicated shape: a fixed headline and optional date. Never names, amounts, balances, limits, APR, accounts or transactions.
- **Hiding Stream** from navigation is separate from unpublishing posts and from pausing social participation.
- Spec details, architecture and open conflicts: [STREAM](STREAM.md).

## Muse Magic: delight, motion and sound (#34) — implemented on feature branch, awaiting review

- **Celebrate only what was saved.** Celebrations and chimes follow successful persistence, happen once per moment (keyed), never replay for loaded history, reopened records or retries, and never block the page; every moment can be skipped.
- **Existing Muse Magic controls everything.** Quiet keeps state feedback and spoken announcements with no decorative motion; Magical is light; Extra is fuller. Reduced motion always wins.
- **Sound effects are Off by default**, a separate switch in Muse Magic (Appearance and the Themes menu), independent of motion. Sounds are short, original and never overlap; the shared system is reused by Stream reactions.
- **Streaks celebrate consistency, never shame breaks.** Tiers at 3, 7, 14, 30, 100 and 365 use the existing streak count.
- **Signature moments**: book completion ritual, three-star priority alignment, habit streak constellations, hydration ripple and goal moment, Side Quest seal and all-three completion, Tarot reveal and saved-reading chimes, saved-dream confirmation.

## The creator mark and account dock — implemented on feature branch, awaiting review

- **The creator mark is one of one.** A gold sparkle ring around the Muse creator's avatar, everywhere it appears (sidebar, profile, Stream, friends). It is a database flag (`social_identities.creator`) that members cannot set (not in the owner-updatable columns) and that a unique index limits to a single identity. It is granted once, deliberately, by the Muse team. Everyone else's sidebar avatar wears a quiet theme ring.
- **Sidebar account area**: Stream, then the profile row labelled with the person's @username, then a dock of icons for Themes, Settings and Sign out.
- **Badge picker**: chosen badges first (tap to remove), search, and one category at a time; same six-badge limit.
- **Creator exclusives**: a gold **Creator** tag beside the creator's name and two limited-edition banners (Supernova Haze, Disco Cosmos; original artwork generated by `scripts/generate-creator-banners.py`) that only the creator can choose. They appear in her picker with a star; the database refuses them for anyone else (`muse_private.guard_creator_banners`). Customize sits in the banner's top-right corner; badges have their own row under the portrait.



## UI Cleanup 1 (#98) — approved November 2026

- Attribution: Settings lists only attribution that terms require; license notices are collapsed there. Contextual attribution stays wherever a provider requires it (CosmyDay beside every forecast, HeartYearning source links on entries).
- Stream custom tags are the author’s own; a post keeps a snapshot of its tag, so renaming or deleting a tag never changes or strips earlier posts. Albums are shared to Stream only when the person chooses to.
- Mindspace arrangement (order, sizes, custom tag colors, board settings) is presentation only and never changes or deletes cards.
- Bucket List numbers stay unique; choosing a taken number swaps the two dreams.


## Reflections (#99) — approved November 2026; lives in Envision since Dec 2026

- Reflections is personal, user-authored memory; it never derives content from, or writes to, other modules (Insights stays the automatic summary).
- Changing a layout or removing a section never silently loses content: content carries over, removal with content is confirmed, and Hide is offered.
- Level 10 Life ratings are structured per area and period; weekly, monthly and yearly ratings are independent assessments; areas keep stable ids and are archived, not deleted.

## Daily Memories (#105)
A Little Moment is its own record (one per local date). It is never stored in Day Pulse, Mood notes or Day in Three, and resetting or clearing those never removes it.

## UI Fixes 2.0 (#104)
- Future Log entries are their own records; they never become events or tasks without an explicit action. Tasks and intentions do not populate the Future Log.
- Water goals: a logged day keeps its own goal; unlogged days use the current shared goal; there is one default. A connected Water ritual follows the shared goal only when chosen.
- "Times per week" rituals count distinct completed days; days without a check-in are never "missed".
- Series "Next up" is never an announced installment; missing whole numbers are reported, never assumed.
- Reflections pages are set and concise: three wins, three memories; older pages keep their content.
- Money summaries keep projected (paycheck, planned) and actual (recorded spending) apart.
- **One definition of spending** (`spendingTransactions`, approved Nov 30): transfers and payments to a card are never spending in any total, count, chart, category, fact, Insight or No-Spend suggestion. They stay in the ledger, labelled, and still count toward paycheck plans and balances. A debit transaction is a card payment when its category matches only card plans in its paycheck; marking it "Not from a paycheck" makes it spending. Purchases on a card, loan payments and bill payments are spending.
- **Money V2 (Nov 30, implemented on Staging, awaiting acceptance).** Recurring is the one place for bills and subscriptions: a reminder strip, four figures (expected, scheduled, paid this month, subscriptions), one grouped table and a subscription audit. Paid belongs to one due date. Autopay and a passed date are never proof; a passed autopay or subscription date reads "Not confirmed", a manual bill "Overdue". Type is set by the person, never guessed. Recording "canceled" never cancels anything with a provider.
- **Paychecks plan recurring payments by themselves.** What Recurring expects in a paycheck's dates is in its plan as an estimate, no Bills panel. Changing a row's amount, funding part from another paycheck, or leaving it out stores one allocation linked to that date; the obligation stays one record. Ended paychecks keep what they planned. Card payments, transfers and the one definition of spending are unchanged.
- **Debt Lab (Money → Cards).** Six compact cards in one row. Avalanche, Snowball, Hybrid (one card first, then rate) and Custom are simulated month by month in integer cents. Unknown APR is never 0%: the card is left out and asked for. A missing minimum is estimated and labelled. Trying a scenario saves nothing; Save plan keeps a snapshot, and progress compares real balances with it. Debt Lab never moves money.
- **No-Spend Challenge** (Money → Spending) is owned by Money, never duplicated as a ritual. The person confirms each day; transactions only suggest, and a day never changes a transaction.

## Google Calendar (#35) — phase 1 approved 2026-11-08; implemented on feature branch, no hosted migration yet

- Read-only in phase 1. Muse requests only `calendar.readonly` (plus `openid`/`email`) and never creates, edits or deletes Google events. Write scopes are not requested until an approved later phase.
- Calendar authorization is separate from "Sign in with Google": its own OAuth flow, consent and Settings card.
- Stephanie owns the Google Cloud project and OAuth client. Preview starts on a Testing-mode client, where Google expires refresh tokens after 7 days; Muse shows this as "Reconnect".
- Refresh and access tokens are encrypted on the server (AES-256-GCM, `GOOGLE_TOKEN_KEY` in hosting secrets). `google_tokens` has no browser grants; tokens, the client secret and the key never reach the browser or logs.
- Google events are a cache (`google_events`), unique per connection, calendar and Google event id, so syncing never duplicates. They are never copied into `planner_events`, and Google events stay distinct from Muse events and tasks.
- Google events appear in Planner Agenda Day, Week and Month and in Daily Edit's Schedule, read-only, with their calendar's color dot. The Future Log stays an intentional space: Google events do not appear there automatically (explicit linking/importing may be considered later).
- People choose which calendars show. New primary and owned calendars start visible; shared and subscribed ones start hidden. Hiding only hides in Muse.
- Disconnect revokes Muse's access with Google and deletes the connection, tokens, calendars and cached events. Muse's own events are never touched.
- Future (approved direction, not built): publishing a Muse event to Google is per event and off by default.

## Theme collection renovation (#111) — approved 2026-11-08; implemented on feature branch, awaiting review

- Curses, Pretty Toxic and Midnight Ballerina keep their names and ids with completely new palettes. Bubblegum Baby is renamed **Malibu Mugshot** (id `bubblegum-baby` kept so saved preferences still work).
- New official themes: Malibu Mugshot (light), Hot Summer Nights (dark), Booze Piñata (dark, neon citrus on black), Northern Lights Out (dark).
- Art direction (2026-11-08 correction): one card surface per theme; the background carries the personality; the sidebar is a distinct layer; the palette lives in thin gradient outlines, icons and accents. No patchwork of card colours.
- Dreamstorm stays a Theme Lab palette (`dreamstorm-lab`), only in Appearance → Theme review.
- Backgrounds are CSS gradients only. No database migration.

## Mindspace Lists (#110) — approved 2026-11-09; implemented on feature branch, awaiting review

- Mindspace tabs: **Sticky Board | Lists**. Sticky Board is the former Constellations board (same route, data and behaviour); its "Lists" filter is renamed **Checklists**. The full Notes editor stays reachable only at `?view=notes` (hidden, data kept).
- One flexible list system. Presets (checklist, scheduled, project) are starting points only; any list can gain sections, schedules or fields later. Simple one-off checklists need no scheduling or fields.
- Scheduling is per item, on Planner's recurrence rules, with one period model: flexible (any day in the period), preferred day (movable within the period) or specific date. Only completed, skipped and rescheduled are stored, with the period's dates; missed periods are derived; nothing is generated ahead of time. The checkbox resets each period; history stays.
- Templates and duplicates are independent copies (structure, fields, schedules) without completion, history or links. Starters: Blank, Travel Essentials, Home Reset, Project Plan — offered, never created automatically.
- Linked Planner tasks: while linked, the Planner is the one source of truth for completion, per occurrence for recurring items. Lists keeps a history copy, so unlinking or deleting the task never loses history. The schedule is edited in one place (locked in Lists while linked). Deleting a list item leaves the task in the Planner.
- Daily Edit and Agenda summaries are opt-in per list, off by default, compact (one line / one small count), and leave out linked items so nothing appears twice. Aspirations show supporting lists read-only.

## Mindspace list page glow-up (Nov 25) — on Staging, acceptance pending

- A list opens on a compact band (about half the old hero): its icon fills a tile (clearing it is a small corner badge, so the icon never shifts), title, description, sections and progress (with the percent), and the list drawn as a small constellation, one star per section joined by a fine thread: lit when the section is done, half lit while under way. On a phone the constellation steps aside so the title has the width.
- Sections can have an icon and a short description (up to 200 characters) under their name; both are optional and copy with templates and duplicates.
- Each section has one ⋯ menu (collapse/expand, icon, description, colour, Move up / Move down, Delete) instead of a collapse arrow, arrows and a bin on every card; a collapsed section says so beside its count. Sections reorder by dragging their handle, with a mouse or by touch; Move up / Move down stay in the menu for anyone who prefers them, and the handle also takes the arrow keys.
- Data: one additive, nullable column, `list_sections.description` (migration `20270114000100`).

## Mindspace Spaces (Lists evolved) — approved 2026-11-25; implemented on `feat/spaces-v1`, Staging acceptance pending

- **Name:** the user-facing name is **Spaces** (Stephanie, Nov 25: not Projects, not Collections, which is a separate Life destination). Mindspace tabs: **Sticky Board | Spaces**. "New space", "Search spaces", "All spaces". Database tables, ids and routes keep their Lists names (`lists`, `/notes?view=lists`; `?view=spaces` also works), so no data is renamed or moved.
- **A space is a page:** title, optional description, icon, cover photo and dates; named sections; each section holds content blocks in order. Simple things stay simple: a checklist is still just a list with an "Add an item" row and no extra chrome.
- **Blocks:** Checklist (the existing items, with completion, schedules, fields, statuses, history and Planner links; a section may hold several), Note (rich text in the Notes TipTap format: H1–H3, bold/italic/underline/strike, lists, checkboxes, links, quotes, dividers, tables, theme colours and highlights stored as tone numbers 1–6, never raw CSS), Photos (private uploads with captions, reorder, remove), Link (a web address with your own title, note and optional photo; no previews are fetched), Heading/Text/Divider, and Information card.
- **Information cards are one reusable record shape:** a title plus labelled, typed fields (text, long text, date, time, number, amount, link, status). Presets (Flight, Train/bus/car, Stay, Place, Reservation, Shopping item, Gift idea, Measurement, Info card) only choose starting fields, an icon and how the card reads; every field can be renamed, removed or added. They organise information and never call travel, booking, map or airline services.
- **Layout:** blocks are full width or side by side (two columns on wide sections, one on phones). A lone side-by-side block fills its row so the grid never leaves a hole. Blocks reorder by dragging their handle (onto another block or another section) or with Move up / Move down / Move to section in their ⋯ menu. No free canvas, no overlapping.
- **Read first, edit intentionally:** notes, cards and links read as finished content; Edit (⋯ menu or double-click) opens the form or toolbar, Done closes it. Empty cards and notes are invitations ("Add flight details"), not forms.
- **Derived, never stored:** section tiles (three or more sections) jump down the same page; the trip timeline draws stays, rides and reservations from the cards' own dates and flags nights without a stay; the header sums amounts written on cards ("noted", not a Money record); trips show a countdown.
- **Older lists:** items without a checklist block show in their section's first checklist (or an implicit one), so nothing is rewritten just to view a list. Arranging blocks in such a section gives those items a real checklist first.
- **Templates are starting configurations:** Blank, Checklist, Groceries, Packing list, Cleaning routine, Project plan, Trip, Home makeover, Gift planner, plus your own (Save as template). Copies carry sections, blocks, fields, schedules and layout, never ticks, history or links; photo files are shared by reference and only removed when nothing uses them.
- **Data:** migration `20270115000100_spaces_blocks.sql` (additive): `list_blocks` (owner RLS, validated payload: http(s)-only links, bounded size), nullable `list_items.block_id`, nullable `lists.cover`. Export includes blocks. V1 is private; sharing, collaboration and folders are future.

## Spaces content refinement (Nov 26) — on Staging, acceptance pending

- **Three different adds, three looks.** *Add an item* (inline row in a checklist) makes a checklist item. *Add content* (a pill at the end of every section, the section ⋯ menu, and beside *New section* for the page) adds a block. *New section* (the wide dashed field) adds a section. Every entry point opens the same picker. An empty section says what can go in it.
- **The picker:** *Write & collect* (Checklist, Note, Photos, Link, Heading, Divider), then three card actions: **Create custom card** (the card builder: your own fields and layout), **My card templates**, and **Browse presets** (Travel: Flight, Transportation, Accommodation, Place, Reservation · Home & shopping: Shopping item, Measurement · Personal: Gift idea). Presets keep their stored ids; only labels and grouping changed. Templates never restrict what a section can hold.
- **Card fields** can be added, renamed, retyped (text, long text, date, time, number, amount, link, status, checkbox), reordered and removed, on any card.
- **Display modes** (same record): **Full card**, **Collapsible** (header + preview fields; the whole header is the expand button), **Compact row** (one line that opens into the full card). Each field has *Show in preview*; the preview keeps its own order (up to six). A card can override its template's preview.
- **My card templates** (`list_card_templates`): *Save as card template* in a card's ⋯ menu saves its structure (preset, icon, field definitions and order, display, preview), never values or photos. Templates work in every space, and can be renamed, edited, duplicated and deleted (Manage). Cards keep their own snapshot of the fields, plus a reference with a name snapshot, so editing or deleting a template only affects future cards. **Duplicate card** is separate and copies the values.
- **Duplicate a section** (section ⋯ menu): **Duplicate structure** copies the blocks, layout, card fields, display modes and preview with nothing personal (no card values, titles or photos, empty notes, links and galleries, checklists without items). **Duplicate with content** copies everything written as independent records: items come unticked, with no history and no Planner link, and repeating items restart from today, like any Spaces copy.
- **Library covers:** each kind of space (trip, home makeover, gifts, routine, checklist, space, template) has its own drawn scene on its gradient; a cover photo replaces it. Section tiles can be hidden per space (`lists.section_tiles`, migration `20270116000100`); the hide button sits at the right edge of the bar.
- **Data:** migration `20270117000100_space_card_templates.sql` (additive, owner RLS). Display mode, preview, icon and template reference live in the card's block data; nothing existing is rewritten.
- **Card appearance (Nov 26, same round):** every information card can have its own look: a background (theme, any colour or a gradient, with a strength for soft callout tints) and, independently, a border (left stripe, full outline or none; any colour or gradient), an icon (Muse icon, emoji or none, with its own tile colour) and a title style. Colours come from Muse's shared paint picker (the one Rituals, Planner and Muse Marks use); there is no second colour system. Text switches to dark or light ink automatically on strong custom backgrounds. Appearance presets (Minimal, Callout, Outline, Gradient, Editorial) are starting points only and keep colours already chosen. No colour carries meaning; a flight can be any colour.
- **Callout rows:** the compact row reads like a callout: icon, title, the chosen preview values on one line joined by dots, an optional field on the right of the header (date, time, price…), and a chevron only when something is hidden. The header field shows once (never repeated in the body).
- **Field layout:** any field can sit side by side with its neighbour (pairs form a row; a lone one fills its row; phones stack). Unset keeps the automatic layout, so existing cards are unchanged.
- **Templates keep everything structural:** fields, types, order, layout, preview, header field, display mode, icon and appearance; never values. Cards keep their own copy, so restyling a card never changes its template and editing a template only affects future cards.

## Envision & Planner Intentions (#117) — implemented on feature branch, awaiting review

- **One life, one system.** Each record has one home; other modules reference it by id. See the [Integration Map](INTEGRATION_MAP.md) and run its Cohesion Check before major features. Envision → Intend → Live → Reflect → Understand is the product model, not a required workflow.
- **Envision** is a Life destination (first in Life) with **Aspirations | Vision Boards | Bucket List**. Aspirations and the Bucket List moved from Rituals unchanged (records, settings, order, links). `/rituals?view=aspirations` and `?view=bucket` redirect to Envision with the query kept. Vision Boards shows an empty state until its own feature is built; no placeholder editor. (Superseded by #118: Vision Boards is built; see below.)
- **Rituals** is Habits only, with no section tabs. Nothing was added to fill the space.
- **Planner tabs:** Tasks | Agenda. Intentions and Reflections moved to Envision (see *Life Atlas (was Envision)*, Dec 2026).
- **Intentions = before, Reflections = after.** One page per person, period (week, month, quarter, year) and period start, enforced by the database. Weeks run Monday–Sunday; quarters are calendar quarters; "today" comes from the Muse timezone. Any period can be planned ahead, revisited or left empty without penalty.
- **One default template per period**, each with its own emphasis (week: short and practical; month: the classic opening page; quarter: strategic; year: big picture). Every section is optional. Sections can be added, renamed, reordered, hidden, collapsed and removed. Hiding keeps content; removing a section with content needs confirmation. No page builder or template marketplace.
- **References, not copies.** Aspirations, Rituals, Bucket List dreams, Tasks and Agenda events are chosen and stored as ids with a name (and date) snapshot. Renaming or deleting the record later never rewrites the page; it shows "now …" or "no longer there". Intentions never change those records.
- **Priority → Task** is an explicit button that creates one unscheduled task in the first workspace and remembers its id, so it can't be made twice. Nothing else creates tasks.
- **Daily Edit's daily intention stays independent.** Intentions never read or write it.
- **Reflections pairing.** Intentions and Reflections link to the same period both ways ("Set / See intentions", "Reflect on / Read your reflection"). Neither requires or writes the other. Quarters have no Reflections.
- **Future-ready:** linking a Vision Board to an Intentions page once Vision Boards exists. No image storage is built for it now.

## Mobile UX refinement (#101) — approved 2026-11-09; implemented on feature branch, awaiting review

- **Desktop is unchanged.** Every rule below applies only at phone widths (content ≤640px; ≤820px where Planner already switches layouts).
- **Phone density** (Appearance → Phone layout) is Comfortable (default) or Compact. It is per device, like Muse Magic, and only changes spacing tokens at phone widths. Touch targets never shrink.
- **Mindspace phone board:** two equal columns. A card spans both only when "On phone: full width" is chosen in its ⋯ menu; there is no automatic sizing by content length. The choice lives in the board layout record (`notes_board.layout.phoneWide`), never on the note itself. Desktop sizes (Wide/Large) don't affect the phone and vice versa.
- **Planner Tasks/Agenda toolbar on phones** sits below the section tabs as two aligned rows: ‹ date › / view · Task List (or the section's action) · settings. Today appears next to the date only when the visible range excludes today. The date picker, arrows, weekday strip and Today share one date state.
- **Task List modal keeps its full size** (it holds all upcoming tasks). Its count reads "N shown" (tasks shown by the current scope and filters).
- **Search + Add** share one row on phones wherever Add means "add another of what this search finds" (Bucket List, Collections, Money spending, Money recurring, Mindspace). Section-header Adds on desktop stay where they are; the phone row gets the matching + button.
- **Rituals on phones:** View archived and Manage groups move into a ⋯ menu beside a compact + Add; period/layout choices stay visible.
- **The phone nav stays fixed.** The More menu docks above it with CSS rather than measuring the button, so iOS viewport glitches can't strand it.
- **Pending decision:** `viewport-fit=cover` would let the status-bar backing work wherever iOS reports a top inset. It reverses the PWA-install choice to leave the viewport unchanged (guarded by a test), so it is not applied yet.

## UI Updates 4.0 (#112) — implemented on feature branch, awaiting review

- **Movement has planned versus completed.** Planned activities are intentions. Each one has a status: Planned, Completed, Skipped, Rest / Recovery or Sick / Injured.
  - Only Completed counts toward movement done; it is the existing movement record.
  - Unresolved plans stay Planned; nothing is inferred.
  - The status can be changed for past days.
  - The Movement card has two rows: planned chips with a multi-select picker, then one status per movement.
- **The Future Log is curated.**
  - Nothing appears in it automatically. Muse and Google events no longer do.
  - Tasks, events, Aspirations and milestones, and Bucket List dreams are added explicitly with "Show in Future Log". Each becomes a reference that shows the source's current title, date and done state; it is never a copy and has no done state of its own.
  - Removing it never touches the source.
  - Standalone entries work as before.
- **Money → Spending sorting and filtering.**
  - Six sorts: newest, oldest, amount high to low and low to high, A–Z and Z–A. The sort is remembered on this device.
  - Filters cover category, tag and "Paid with" (cards and payment methods).
  - With a filter on, the total reads "$X in N shown · $Y recorded this period". A category filter counts only that category's share of split transactions.
- **Midnight Ballerina:** Money tiles use the card ink. The theme swatch matches the real theme: midnight navy, an aqua/lilac/pink aurora and pale aqua cards.
- **Whimsy collections:** Reading Journal entries and its calendar, saved fortunes and the Encyclopedia sheets use the shared card surface with Frosted or Crystal. Dense grids skip per-card blur.
- **Wellness:** Day in Three still meets Day Pulse. Its emojis and prompt are centered and larger, with no added padding.
- **Google Calendar two-way editing** (approved 2026-11-09; see GOOGLE_CALENDAR_PLAN, Phase 3):
  - Edit permission is requested only when needed.
  - Muse events stay authoritative. "Also add to Google" is off by default and keeps a reference, never a copy in Muse.
  - Nothing is duplicated: Muse chooses Google ids, and a linked copy shows once.
  - Conflicts are always the person's choice; nothing is overwritten silently.
  - Deleting in Google always needs explicit confirmation.
  - A failed Google write never loses the Muse event.
  - Background sync runs every 30 minutes through Supabase pg_cron.

## Envision → Vision Boards (#118) — implemented on feature branch, awaiting review

- A board owns its composition and the image files it uploaded; see [VISION_BOARDS](VISION_BOARDS.md). Aspirations, dreams and Intentions are referenced, never copied, and a board never creates Tasks, goals or Rituals.
- Boards are private, use a fixed coordinate system (landscape, portrait or square) and reopen identically on every screen. Phones zoom and pan; they never rearrange a collage into a grid.
- The board's background and colors are stored as hex, so a board looks the same in every Muse theme.
- Deleting a board needs confirmation and never touches linked records. Image files are removed only once no board uses them.
- Background removal (approved 2026-11-09, Option A): Muse never removes backgrounds itself. On iPhone and iPad it guides people to Apple's Photos cutout (press and hold, Copy) and pastes the result with its transparency kept. No API or in-browser model in v1; an integrated button (e.g. Photoroom) needs a separate approval.

## Book Library portability (#133; approved)

Muse owns the canonical book and its active reading cycle. CSV imports reference that book and existing Series/Collections records; import provenance is not another Library. Muse values win by default. Explicit field replacements preserve a before-value snapshot. Distinct confirmed past reads can enter completion history, but imports never invent timed sessions, page logs, reading speed or rereads from aggregate counts. Uncertain dates stay source-attributed without contributing to completion counts. Historical source opinions are retained for subsequent Book Detail UI work; #133 does not change Book Detail or Reading History presentation.

Books Settings retains the Daily Edit reading preference and contains Import Library and Export Library. All other existing Books visuals stay locked. Series association and decorative shelf placement are separate; imports never decorate shelves. Source custom shelves may optionally reference existing My Collections, with stable source links preserving reader renames.

Currently Reading uses real saved reading sessions, recorded progress dates and meaningful start dates. Capture/import time, metadata refresh time and a source’s Date Added are not evidence of reading. Undated books follow books with known activity; ties preserve existing order. A matching import keeps Muse status and active cycle identity.

## Books Import 2.0 (#143; approved)

Did Not Finish (`dnf`) is distinct from Paused. It preserves progress, sessions, notes and attributed history without creating a completed read; a reader may restart it through existing reading controls. Import refresh never changes an existing Muse reading status automatically, including earlier source statuses that Muse did not yet support. Missing catalog data is informational. Unresolved identity, status or historical-read decisions must be reviewed or skipped; optional enrichment never prevents valid source books importing. Review edits retain original source evidence.

## Book favourites — approved, implemented

- A favourite is a heart on the book (`favorite` on the book's own record). It is the single home: the Atlas Favourites shelf and the month shelf badge read it; nothing copies it.
- It needs no migration: books already store their fields in the record payload. Every rewrite of a book record must carry it (`bookCarryFields`), so editing, moving shelves or archiving never clears a heart.
- Atlas Favourites lists hearted books finished in the chosen period. A heart is optional and independent of rating.

### Update: favourites belong to a read, not a book

Supersedes the book-level heart above. A favourite is "marked as a favourite in my reading log": it is set on a finished read, in the finish check-in or later from the book's Reads tab, and stored on that completion (`favorite`). Unread books can't be favourites, and a reread can be marked separately. A heart saved on the book earlier still counts for that book's latest read (`isFavoriteRead`). No migration: completions already live in the book record.

## Books is its own destination — approved, implemented (Phase 1)

- The sidebar destination is **Books** (route stays `/collections`, so every existing deep link keeps working). Books is the only visible media type for now; Movies, TV, Games, Music and My Collections keep their data, routes and code but have no door in the UI (no media-type pills, no default-media setting, Add offers Book only).
- Three sibling views, one navigation (`BooksNav`): **Dashboard** (default, `/collections`), **Library** (`/collections?tab=library`), **Reading Atlas** (`/collections/reading-atlas`). Reading Atlas is linked only from this navigation.
- Dashboard: Currently Reading (most recently read first), the seven-heart streak, a goals carousel (today's goal, annual challenge; more slides can be added), Reading Plans and Up Next previews (reserved for later phases; Up Next already previews Want to Read covers), and recently read.
- Library keeps search, status filters, sort, grid/list densities, 24-per-page pagination and Book Detail return state. The Board is retired for Books.
- No schema change: this is navigation and composition only.

## Books Dashboard, Plans and Goals split apart — implemented on Staging, awaiting Stephanie's acceptance (Nov 26)

Stephanie's brief (Pagebound as the reference): Up Next, plans and goals had blurred together on the Dashboard. Each now has one job.

- **Navigation:** Dashboard · Library · **Plans** (`/collections/plans`) · **Goals** (`/collections/goals`) · Reading Atlas.
- **Dashboard** (what you see): row one is the reading streak, **Up next** and **Goals**; row two is Currently reading beside Your last 30 days; row three is Recently finished beside Recent reading sessions. On phones the streak and Up next share a row and Goals runs full width beneath. The Reading Plan, the annual challenge card and the daily-goal card are no longer on the Dashboard.
- **Up next is read from the plans, never set.** It shows the next books waiting in your plans: this month's plan in its own order, then later months' plans, then books planned for a year with no month. Only To Be Read, Paused and Did Not Finish books; each once. It has no store of its own (`up_next_slots` stays retired); reordering the plan reorders Up next. Its title opens Plans. In Plans, the books it shows wear a small "Up next" chip.
- **Plans** is where plans are made: Add books, Spin to add, Start reading, reorder, move and copy (unchanged behaviour), with a phone layout that gives every title room.
- **Goals card:** chips for the year, this month and today over one progress pill with the count written inside ("7 of 24 books · 29%"), a gentle line, and a few covers. **+** opens New goal; the chevron opens the Goals page at that timeframe.
- **Monthly goals** use the existing goal records (`period:'month'`, `unit:'books'`): "Just November" is pinned to one month; "Every month from November" starts a repeating goal, so earlier months keep the goal they had. Without a monthly goal, a month with a Reading Plan uses the plan as its goal: progress is the planned books that are finished. With a goal, every read finished that month counts (the challenge's rule). No schema change.
- **Goals page:** Year (the Reading Challenge, other yearly goals, and that year's reads), Month (the month's goal or plan, the plan's books with their real status, and anything else finished that month) and Every day (the daily minutes goal and its history). New goal offers ideas you can edit (a book a week, two a month, finish my plan, four this month, three every month, 20 minutes a day) or "Build your own": a timeframe, then one number.
- **Currently reading** is a strip of every book being read with the picked one large beneath it (cover, title, author, progress, Continue reading, Log progress, ⋯). The most recently read book is picked first.

### Round 2 (Nov 26, same day) and Library V2 — on Staging, awaiting Stephanie's acceptance

- **Dashboard:** the streak is a slim full-width band (count, the week's hearts, best). Goals sits beside Up next (stacked on phones). Goals are tiles: the year and this month side by side, today as a slim row beneath; each count is in the editorial gradient numerals (the streak's), over the progress pill. Up next shows cover, title, author and the month each book is planned for, plus **Spin a book** (opens the deck in Plans). Currently reading is compact: the picked book (cover, progress, Continue reading, Log progress, ⋯) beside a two-across grid of the other books being read; tapping one swaps it in.
- **Plans:** a drawn hero (moon, a stack of books, a sleepy cat, slow rest-then-sparkle stars); Up next as a night band; the months as cards with a seasonal motif and ink (leaf, snowflake, moon…), "N books planned" and "x of y read"; the open month (this month by default) shows its books as tiles (cover with rank, Up next ribbon, % read for Currently Reading, a check when finished; title, author, short status, rating). Other months show a cover row with an add tile; "Plan another month" opens the month picker. A year shows each month's card, then Anytime. Reorder, move, copy, remove, Start reading and Add books are unchanged.
- **Spin to add is a tarot draw:** your Tarot card back (the finish chosen in Tarot), fanned; it shuffles, then the chosen card turns over to reveal the book. Keeping it only adds it to the plan.
- **Library V2:** no new header. One compact toolbar: search, **Add**, **Filters**, **Sort**, **Gallery / List**, Select. Reading statuses (All, each status with counts, Favorites, Archived) live inside Filters with genre, rating, series, tag and dates; active filters show as removable chips with Clear all. Gallery is cover-first (no card box; a small status badge and favourite mark on the cover; title and author beneath; every tile the same height). List shows book, status, the reader's own half-star rating (or "Not rated"), recorded progress for books being read, and the relevant date (finished, started or added); its headers sort with the same sorts. View and cover size are the existing saved Library preference. The collection sits on the page atmosphere (no frame). Pagination is unchanged, quieter.

### Round 3 (Nov 26): Reading Plan + Goals consolidated, Dashboard rows, Reading Atlas V2 — on Staging, awaiting acceptance

- **Books navigation is four tabs:** Dashboard · Library · **Reading Plan** · Reading Atlas. The Goals tab is retired; `/collections/goals` redirects to Reading Plan (`?view=year` → the year view). No goal data moved.
- **Reading Plan** is the one place to plan books and set intentions. Compact header (period, prev/next, Month/Year, Spin to add, Add books; no decorative hero, no duplicate Up next band). **Your reading intentions**: Books to finish (the monthly or yearly goal record), Daily reading (the daily minutes goal) and Plan progress (planned books finished), each editable in place through the existing goal sheet. A monthly goal is its own number, never assumed to equal the plan; every book finished that month counts toward it, planned or not, and the UI says so. Beside the lineup: This year (challenge), Reading streak and the year's reads. The lineup is a compact cover gallery (or a list), with rank, Up next ribbon, % read, a check when finished and the short status; secondary actions behind ⋯; drag (desktop), arrow keys and the menu reorder. Other months are slim rows (count, tiny covers, add); a year shows each month's books, then Anytime.
- **Dashboard (her reference):** streak band; Currently reading across the full width (the picked book with Continue reading / Log progress, then up to five other covers and "+N more"); Goals (rows with gradient numerals) | Up next | Your last 30 days; Recently finished | Recent reading sessions | a Reading Atlas card. The Dashboard still uses the plan as November's goal when no monthly goal exists, labelled "from your plan".
- **Reading Atlas V2:** one toolbar (sections left, timeframe right; a menu on narrow screens; Streaks and Year in Review have no timeframe). Overview: one summary strip (four headline numbers in gradient numerals, then sittings / average / longest / pace / streak and the observation), then calendar | challenge + goals | Top rated, Favorites and Vibes, the highlights gallery, four trend charts in their own shapes (reading time as an area, pages as bars, ratings as a line that skips unrated months, books by year as a line or, with under three years, a short list), the books-a-month cover timeline, and Reading by period beside Session history. Cards size to their content. Reading DNA: "When you read" is a 24-hour dial with the busiest six-hour window's share of timed reading; habits are three across. Books & Milestones: a heading band with the period's four numbers, the longest book featured beside a swipeable row of superlatives, a milestone journey (two latest reached, next three; all reached on request), compact emojis, the year's cover timeline (tap a month for its books) and completed books two across. The challenge shelf shows finished covers and one "+N to go" tile. On phones, the charts and highlights swipe. No calculation changed.

## Reading Plans — approved, implemented (Books Phase 2)

- Plans answer "what do I intend to read this month or year?" and are separate from the Reading Challenge (a count to reach). A plan is the ordered set of `reading_plan_entries` sharing a period: a month (`YYYY-MM`) or a year (`YYYY`).
- A book can be in several monthly plans and a yearly plan at once, once per period. Moving changes membership, copying keeps both; neither touches the book's status, rating, dates or sessions. Adding to a plan never changes status. Nothing rolls over automatically ("Bring over unfinished" is an explicit button).
- Plans show the book's real status (To Be Read, Currently Reading, Finished, Paused, DNF) with the shared status colours. Finished and DNF books stay in their historical plan. There is no plan-specific status.
- Order is manual and saved (drag the handle, or the arrow keys / "Move up/down" for touch and keyboard).
- Planning happens in Plans (`/collections/plans`) since Nov 26; the Dashboard shows only Up next, read from the plans. (Earlier: a Dashboard planner, four books a page.) Books can be added from the planner, from Library select mode and from Book Detail.
- Data is additive (one table plus three owner-only functions, migration `20261215000100`). Phase 3 (Up Next, Reading Roulette) reads these entries for the current month, the year or the whole Library.

## Reading Atlas: use the space (Nov 25)

- Nothing is blown up to fill a panel. Month calendar covers fit inside their day. Top rated and Favorites are equal panels with one row of six small covers each and a carousel for more; Vibes runs full width, eight emojis to a row. Streaks' Daily goal calendar keeps small fixed days (about half the old height) beside its goal chart. Reading DNA's personality is one compact band (a small drawn placeholder while it is still taking shape; traits such as The Night Owl beside it), without the "fixed rules" line; its emoji carousel shows one row so Genre breakdown ends where its content does. Year in Review's Books a month becomes a two-shelf bookcase beside the emojis.

## Up Next merged into the Reading Plan — implemented Nov 25; the Dashboard half is superseded Nov 26 (Up next returns, read from plans)

- The Reading Plan is the one place for planned reading. The standalone Up Next card is gone; its row on the Dashboard is now Recently finished beside Recent reading sessions.
- **Add books** (you choose), **Spin to add** (the existing Reading Roulette wheel chooses, you decide) and **Start reading** (any waiting book in the plan, in any order) all live on the plan. The wheel starts on To Be Read, never offers a book already in the plan, and keeping its pick only adds it: nothing starts reading. Start reading is the existing timer start; it waits while another sitting is open. A plan never holds a book twice; removing a book leaves it in the Library.
- Books still waiting in someone's old Up Next were handed to the current month's plan once (after its own books, in slot order); started, finished or archived ones were let go. `up_next_slots` is kept, unused.
- **A year shows its months.** The yearly view lists every book planned for any month of that year, by month (each book once, under its latest month), then books planned for the year itself ("Anytime in 2026"). The Dashboard shows a small month chip on each row; the full view has a heading per month. Reordering stays within one month (or Anytime). Adding books in a year asks which month (this month by default in the current year) or Anytime.

## Up Next and Reading Roulette — superseded Nov 25 (see above); kept for history (Books Phase 3)

- Up Next is up to three suggested reads on the Books Dashboard; any slot may stay empty. Slots can be chosen, replaced, removed and reordered (drag the handle, arrow keys, or Move left/right). It is a suggestion, not a commitment.
- Books come from a source: this month's plan, the yearly plan, To Be Read, the entire Library, "Surprise me" (all four merged), or a brand-new book (existing search / Add Book flow; defaults to To Be Read; never added to a plan silently, the reader is offered the monthly or yearly plan). Only waiting books (To Be Read, Paused, DNF; not archived) are eligible, and a book already in another slot is not offered again.
- Reading Roulette picks uniformly at random (secure random, no modulo bias) from the chosen source; the reel is cosmetic and always lands on the pre-picked book. Nothing is saved until "Keep this book"; "Spin again" avoids repeating the last result; reduced motion skips the animation. An empty source explains why and offers other sources.
- Start reading uses the existing start flow. The book leaves Up Next only once its status really is Currently Reading; its Reading Plan membership is kept.
- Data is additive: `up_next_slots` plus the owner-only `save_up_next` function (migration `20261216000100`).
- Status badges everywhere (Library cards, plan chips, Up Next) use vivid fills, a dark outline and a forced contrasting icon colour so a theme can never wash the icon out.

## Books statuses and Dashboard layout — approved, implemented (cleanup)

- The five book statuses are named once in `lib/books/status.ts`, in one order: Currently Reading, To Be Read (the stored value is still `planned`), Finished, Did Not Finish (`dnf`), Paused (`paused`; formerly "On Hold"). Every dropdown (Book Detail, editor, Library filter), badge and message reads from it; the Library filter lists all five with counts and the shared vivid status dot.
- Dashboard grid: two fixed equal columns that end on the same line (streak over Currently reading | the annual challenge over the daily goal); then Reading plans (never taller than three rows) beside Your last 30 days; then Recently finished beside Recent reading sessions, equal halves ending on the same line (Up Next retired Nov 25). Paired panels in Atlas stretch to equal heights; tile grids never leave a ragged last row.

## Reading goals, streaks and celebrations — approved, implemented (Books Phase 4)

- Two separate streaks, both derived from saved sessions (never counters). The **reading streak** counts a day with any saved session or manual log. The **daily-goal streak** counts consecutive days whose real active reading time met that day's target; five minutes reads but does not meet 20, and a manual log with no duration adds no time, so it never satisfies a time goal. Both stay alive through today until midnight; editing or deleting a session recalculates both. Time is per session time zone, with active time crossing midnight split across days (existing `readingByDay`).
- The daily goal is the existing `goals` record (`period: day`, `unit: minutes`). Its `targetHistory` (dated entries) preserves past targets: raising or lowering the goal affects today onward, and days before the goal existed are never judged. No migration. Presets 10/15/20/30/45/60 plus a custom 1–720.
- Dashboard: the daily-goal card shows today's minutes against today's target, the goal streak and its best, and the last seven days; the reading streak keeps its seven hearts (now glittering, with today marked) and links to the Atlas. Atlas › Streaks adds the daily-goal calendar, goal streaks, days read vs days met and twelve months of consistency.
- Celebrations (daily goal met today; 7/14/30/60/100-day reading streaks; a new personal best; finishing the annual challenge) are derived from today's data, shown once per device, one per visit, dismissible, and still when reduced motion is on.

## Books polish round 2 — approved, implemented

- Dashboard: "Recently finished" shows finished books as two cover cards at a time (title, time to read, number of sessions, finished date), with an illustrated empty state; recent reading sessions are their own strip below. Currently reading is a compact tile (cover beside title / author / progress, Start beneath) and the streak container is taller.
- Atlas overview: Top rated (tall) beside Favorites over Vibes; Reading by period beside a paged Session history; no "Today" period (that is the Dashboard). Year in Review: year dropdown, and a hero that previews the year (covers, month-by-month shape).
- Insight tiles carry an icon and one related colour per group. Every list that could grow (milestones, session history, reading by period, emojis) is a fixed-size panel with arrows. Every gap between containers is the same 20px (12px on small screens).
- Book search and the Up next picker use the shared Muse search field.

## Reading trends, Highlights and Books polish round 3 — approved, implemented

- **Your last 30 days** (Dashboard, beside Reading plans at 30%; Plans take 70%): a carousel of four metrics (pages, time, books finished, reading days) for the rolling 30 days ending today in the reader's local dates, each compared with the 30 days before. Figures come from the same per-day logic as the Atlas and the streak (`readingByDay`, `completionEvents`); an imported book with no sessions is not a reading day; nothing is stored; no migration. A decrease is shown calmly, never red; "up from none" has no percentage; the first 30 days say there is nothing to compare yet. Each card opens its Atlas view (pages: This month › pages by day; time: reading time by week; finished: Completed books; days: Streaks › calendar) via `?period=` / `?section=` / `?focus=`.
- **Highlights** (Year in Review and Atlas overview, any period): coloured cards with an icon and a small picture; paged, four across.
- Books containers follow the theme's gradient outline like the rest of Muse, and the light-card themes (Astral, Nightbloom) re-ink the newer Books containers.

## Inner Compass, Phase 1: My Inner World (#210) — implemented on feature branch, Staging acceptance pending

- **Where.** Envision → Inner Compass (a fourth Envision tab, `/envision?view=inner-compass`). Phase 1 is My Inner World: Overview, Collections, Explorations, Evolution and Manifesto. My Chapters is Phase 2 and has no placeholder.
- **A discovery** is one small statement about oneself in one of six collections: Values, Character, Beliefs, Philosophy, Boundaries, Patterns. Only a collection and the words are required; everything else (meaning, collection-specific fields, tags, significance date, “especially significant”, Life Areas, a longer reflection) is optional.
- **Never a score.** No ratings, percentages, rankings, progress bars, streaks or required habits. Stances (core, cultivating, exploring, rediscovered, questioning, retired…) describe how the person relates to something, never how well they do it. Values are not goals and never become tasks.
- **No AI.** Muse never infers, labels, ranks or writes on the person’s behalf. Explorations and the word libraries are editorial content in the repo; the Manifesto is authored entirely by the person.
- **Evolution.** An ordinary edit changes the discovery and leaves no trace. “Record evolution” is a separate, explicit action that keeps the earlier words, the new words, the date and an optional reason and reflection. Earlier versions are shown as earlier, never as mistakes. Archiving keeps history; deleting (confirmed) removes the discovery, its versions and its connections, while reflections and manifesto lines keep their words.
- **Connections** are explicit, undirected and made only by the person.
- **Explorations.** 36 guided explorations across Identity and the six collections, 3–5 prompts each. Answer any number; leaving without saving keeps nothing; any answer can be kept as a discovery in words the person edits first. Responses can be reread, continued or deleted.
- **Word gardens.** Values and Character have an optional explore → gather → define exercise over a curated library. No top-five rule; words already held are marked as theirs.
- **Manifesto.** Optional. Lines come from the person’s discoveries or their own writing, under headings they choose. Edits autosave; “Keep this version” stores a dated copy that can be read, restored or deleted. Print / save as PDF uses the browser.
- **Privacy.** Owner-only tables, nothing shared, nothing on profiles, no analytics of personal content.

## Inner Compass, Phase 2: My Chapters & My Experiences (#211) — implemented on feature branch, Staging acceptance pending

- **Three views** under Envision → Inner Compass: My Inner World, My Chapters, My Experiences, on one pill track (no "Inner Compass ›" crumb; approved 2026-11-14).
- **A Chapter** is a meaningful season: only a name is required. Start with a name or with a guiding word (the word stands as the name until another is chosen). Dates are optional; Chapters may be undated, open-ended, upcoming or remembered, and may overlap. At most one is the primary current Chapter. Status (Current, Upcoming, Completed, Undated, Archived) comes only from the person's dates and choices. Never completion percentages, scores or progress.
- **Modules.** Chapters and Experiences hold optional, reorderable, collapsible modules; none appear by default. Chapters: guiding words (one may be primary), intentions (not tasks; may link a Planner Intentions page), mantras & affirmations (each may be featured on the Daily Edit), embracing & releasing (loosening, never suppressing feelings), symbols & sigils (photos of paper symbols welcome; no drawing engine), photos, notes, discoveries, Visions, Tarot readings, dreams, linked Experiences and dated reflections. Experiences add discussion notes, rituals & ceremonies, materials & meaningful objects and guided explorations.
- **Experiences are the single source of truth** for anything lived: a gathering, a class, a hike, a conversation, a ceremony. Only a title is required. One Experience may belong to several Chapters and Collections and Life Atlas areas; every place shows the same record, and unlinking never deletes it. There is no separate ritual, memory or seasons record. A recurring Agenda event never creates Experiences by itself.
- **Collections** group Experiences around an interest. They are not Chapters: no dates, no lifecycle, and they run across Chapters.
- **Tags** are universal and optional; capitalisation never creates duplicates, and earlier spellings are reused. Tags describe what an Experience is about; Materials record the objects used. They stay separate.
- **Materials reference library** (50 stones, plants and objects, repo content): factual descriptions with a cited source, plus symbolic associations clearly labelled as contemporary or traditional practice, never as effects. Custom materials always work; the person's own meaning is kept separately and stays editable.
- **Reflections** are dated and accumulate; earlier ones are never changed by later ones. No schedules, streaks or outcome claims.
- **Closing** a Chapter is optional: every prompt can be skipped, nothing is deleted, it can be reopened, and it never touches linked Experiences or Collections. **Carry Forward** copies chosen words, mantras and intentions (with a note of where they came from) and references chosen discoveries in a new Chapter.
- **Save as discovery** is always the person's explicit choice of words and collection; the Chapter or Experience is kept as its origin. Nothing is inferred.
- **Integrations:** Life Atlas areas (descriptive, never a rating; each Atlas area links to its Experiences and Chapters), Daily Edit (opt-in card for the primary Chapter, its word and featured mantras), Visions, Tarot, Dreamscapes, Agenda, Planner Intentions.



## Muse Journal V1 — implemented on feature branch, awaiting Stephanie's Staging acceptance

- **The conversation is the record.** Messages are never rewritten. A correction keeps the earlier words. AI titles, summaries, tags and reflections are labelled as AI, can be edited or dismissed, and never replace the dialogue.
- **Bounded entries.** A conversation is a session that ends with Finish & Save. A finished entry takes no more AI exchanges; you start a new conversation, which can draw on the old one through memory.
- **Journal, Companion and Conversation stay distinct.** A conversation belongs to one journal and pins the companion version it used. Editing a companion only affects future conversations.
- **Instruction order:** Muse's application rules, then global preferences, companion, journal, and morning/evening mode. The more specific layer wins; application rules always win. Memory is data, never instructions.
- **Memory is consented.** Only confirmed memories are used. AI-proposed memories stay suggestions. Memory can be turned off for everything, per journal (shared, this journal only, or off) and per conversation, and an entry can be kept out of AI context. The whole archive is never sent.
- **Similar names are never assumed to be the same person.** Identity is an exact name or a configured alias; merging is a deliberate action.
- **AI is opt-in per account and budgeted.** It is enforced on the server. The budget is $10/month by default, with a $7.50 warning, and the owner can change it within a server ceiling. Muse's limits are not provider billing caps. When AI is unavailable or used up, everything else keeps working.
- **No background writes to other modules.** Moods named in a journal never become Mood check-ins, and Life Atlas scores never move. Rituals read journal days; discoveries and links are created only by explicit actions. Playground tests never become entries, memories, tags or ritual days unless kept on purpose.
- **One journal, one default companion, one click to start talking.** Opening Journal never creates records or calls the AI. The first visit sets up one journal and one companion; everything else is optional and lives in the workspace toolbar. Morning and evening are optional ways to begin, never required check-ins. Switching journals never moves an entry; moving is explicit. A companion greeting comes only from a deliberate New entry, when the greeting preference is on (default), and never twice for one entry.

## Nov 22 refinements — approved by Stephanie

- **Mood's "Why?"** The check-in reflection lives inside the Mood card (Daily Edit and the Mood page), under the feelings and "What might be shaping it?", on the same Morning/Evening check-in record it always used (no data change). Its prompt names the feelings chosen ("What's behind feeling Comfortable and Accomplished tonight?") and lists the influences; "Another prompt" offers the general questions. The separate Daily Edit Reflection card and the Mood page's "A little reflection" card are retired; saved layouts drop the old card on their own.
- **Intentions and Reflections read first.** A page with words opens as reading; ✎ Edit opens it; Save saves what was just typed at once and returns to reading. A blank page opens ready to write. Leaving mid-sentence still saves. In Week view the seven days are a view, not links away to the Agenda.
- **Money.** Card plans count recorded card payments and, by category, transactions not charged to a card (paying the card from a bank account); purchases on a card never count. Recurring rows change category, billed through and paid with in place. "Expected by category" shows an Unassigned line instead of claiming nothing is recurring. Pays a bill offers unpaid bills due within 15 days of the transaction (Show more bills widens to 45).

## Routines — implemented, awaiting Stephanie's acceptance (Nov 30)

- Rituals has two views, **Rituals | Routines**; timers live inside Routines. A routine is a sequence of steps or a single activity; an activity can become a sequence in place, keeping its id and history.
- **Activity, timer, session** are different things: what I'm doing, how I usually time it, what I actually did. Sessions of any length or mode roll up under their activity.
- **One engine.** Countdown, stopwatch, Pomodoro and guided routines are all a list of steps with saved start/stop instants. A running timer counts wall-clock time, in the background too; paused time never counts; rest and breaks are never practice; waiting between steps is neither.
- **A countdown stops at its target** and waits. Nothing begins while nobody is looking: rest steps start themselves, any other timed step is started by the person, or (per routine, off by default) after an announced five second count that can be stopped and that never runs on return from a locked phone.
- **One session at a time**, recoverable after a reload, on another device and offline. Its id is the saved session's id, so it can be saved once only; a session discarded elsewhere cannot come back. Closing the runner never discards anything.
- An unbroken **stopwatch over three hours** must be confirmed or corrected before it can be saved (the Books rule).
- **Nothing is saved or marked before Save.** Ending early keeps what was done and completes nothing else; skipped, started and not-reached stay distinct. Complete means every required step was done (instructions, rests and optional steps never hold it back).
- **History is a snapshot.** A session keeps its own name, steps, targets and results. Editing, archiving or deleting a routine never changes it. Corrections change that session only.
- The **step library** holds templates; adding one copies it.
- Browsers may pause scripts while locked or hidden, so Muse promises no background sound, vibration or notification. iPhones do not support web vibration. The screen is kept awake while a timer is showing, where the browser allows it.

## Spaces 2.0 — approved by Stephanie, December 2026

The full approved design is [SPACES_2_ENVISION_PROPOSAL](SPACES_2_ENVISION_PROPOSAL.md).

- **Spaces is its own destination under Life.** It holds folders, Spaces, pages and subpages. Content packs together (masonry), and wide tiles span the page.
- **Every tile has the same header by default:** icon and name. Per tile, a person can choose the header style and the icon (Muse icon, illustration, emoji or none). New kinds of tile use the shared header.
- **Read-only share links.** One link per Space, viewable without an account. It can be turned off or replaced at any time, and the old address stops working. Only a hash of the token is stored, so a link cannot be read back.
- **Sharing denies by default.** Only known, public content is sent. Private and cost fields, private labels, mirrors of other modules and links into Muse are never sent. Anything the share filter does not recognise is left out. New kinds of content must be added to the filter and its tests on purpose.
- **New pages, and pages moved into a shared Space, start left out of the link** until the person includes them.
- Shared pages carry no "made with Muse" footer. No collaboration or comments.
- **Folders sit above Spaces,** as their own level, in their own row. A Space tile shows its cover, name and one line; never its contents.
- **Page tiles on an overview are Automatic / Always / Hidden** (Space settings). Automatic hides them on a computer, where the page list is already beside the page, and shows them on phones.
- **Display options change the view only.** They regroup or sort checklist items; cards, notes and photos never move or disappear. A choice that would do nothing is not offered.
- **The Year Ahead** is a starter for any year. Its wishes are not goals: no progress, checkbox, date or status. One wish per row on a phone, two on a computer.
- **A Space links to Life Atlas records; it never copies them.** Its weekly win, memory and gratitude are the week's Reflection, not a second history.

## Life Atlas (was Envision) — direction approved by Stephanie, December 2026; on Staging and Muse Dev, acceptance pending

Replaces "Envision: My Vision and My Growth".

- **Names.** The destination is **Life Atlas**. The ten areas, aspirations, milestones and constellation are **Level 10 Life**. Addresses stay `/envision`.
- **Four tabs:** Overview, Level 10 Life, Visions, Bucket List. Intentions and Reflections open from Overview; old links keep working. Planner is Tasks and Agenda.
- **Overview is for living with intentions, not storing them.** It shows this week, the year in motion and looking back, from saved records only. **Your Story** gathers a month, quarter or year; every line opens its original.
- **Write first.** One tap starts writing in the remembered layout. Choosing a layout never saves or overwrites anything, and opening a blank period never creates a record.
- **One row for time:** period menu, back, the current period (tap to jump), forward. No second period bar.
- **Same bones, different feeling.** Reflections looks back (moon); Intentions looks forward (sunrise). Each keeps its full history and links to its pair for the same period.
- **Quarterly Reflections** exist and have no Level 10 ratings of their own. A missing rating is a gap, never a zero.
- **Inner Compass is hidden, not removed.** Its records and links keep working.
- **Loose cards in a Space are never wrapped in an "Unsorted" container.**
- **Future, not built:** an AI-written yearly recap; pinning part of a page to a Space's overview (as a mirror of the same records).

## Stream is hidden for now — approved by Stephanie, December 2026

Stream leaves navigation, and no module offers "Share to Stream". Nothing is deleted: its address, settings, posts, friendships and preferences all stay, so testing can resume. To bring it back, remove `stream` from `lib/module-visibility.ts`.

## Containers, folders and themes — decided by Stephanie, December 30, 2026

- **Width belongs to one container.** Side by side is the page's normal layout; any section can take the full row and go back. Changing one never changes another.
- **A folder isn't a space.** New folder sits by the filters (beside + on a phone). New space has its own tile.
- **Default themes:** ISSYA BDAY! in light and Northern Lights Out! in dark, following the device until someone chooses. That default is never saved as their choice.
- **Hidden, not deleted:** Midnight Ballerina!, Pretty Toxic!, Malibu Mugshot! and All-American Girl! (`hidden` in `lib/themes.ts`). They aren't offered, but anyone wearing one keeps it.
- **Your Year in Motion** (Your Year in Review once the year is over) replaces the Your Story page. It opens from Overview and is never a tab. It counts and quotes saved records; its own maths uses no AI and says so where matching is by exact words. **Themes across your words** is the one AI part: it runs only on a tap, needs its own agreement, shares the Journal AI budget, and shows no theme without the entries behind it (approved December 30, 2026). Every sentence opens its source. A low rating is how an area felt, not a missed goal.
