# Muse Integration Map

One life, one system. Muse is a personal life operating system, not a set of separate tools. This page records which module owns each kind of record, how other modules may refer to it, and the check to run before building a major feature. Approved in #117 (November 2026).

**The cycle:** Envision → Intend → Live → Reflect → Understand → Envision again. This is the product model behind Muse. It is not a required workflow or a navigation structure: people can start anywhere and use any module on its own.

## Muse Cohesion Check (run before every major feature)

Write down the answers before you build. Put them in the PR description or the feature's spec section.

1. **Authoritative source.** Which module owns the new record? It has exactly one home.
2. **Related owners.** Which existing modules already own related information?
3. **Duplicates.** Could this create a second copy of an Aspiration, Task, Ritual, Bucket List dream, event or memory? If so, use a reference instead.
4. **Optional relationships.** Which connections help? None may be required unless the relationship is intrinsic.
5. **Patterns.** Which navigation patterns, components and tokens already exist for this? Extend them rather than imitate them.
6. **Place in the cycle.** What happens before and after this experience?
7. **Now or later.** Which integrations work now, and which are only prepared for the future? Say which in the docs.

### Native Reading widget and Live Activity — approved, implementation in progress (December 18, 2026)

1. **Authority:** Books owns canonical book metadata/progress, saved sessions, and the one revision-checked server timer. Native widget/ActivityKit state is a disposable display snapshot, never a book/session/streak database.
2. **Related owners:** existing Books helpers calculate position, saved-session streak and elapsed active segments; account session gates access. No Journal, credentials, tokens or unrelated records enter the shared container.
3. **References:** selected book id and session id identify original records; rendered title/cover/progress/streak are bounded display snapshots. No widget writes reading records. Opening an existing timer never starts another.
4. **Optional:** iOS surfaces are optional; empty/unavailable states link to Books. A private per-account device preference selects the book, with active timer then recent-reading fallback.
5. **Patterns:** reuse native BookPage, ReadingTimerCard, Books progress/streak helpers, editorial type and prismatic accents. Widget and Live Activity controls deep-link through the signed-in app to the existing workflow.
6. **Cycle:** pick current book → begin/resume existing sitting → timestamp-based system timer → finish/save in Muse → canonical Books refresh → refresh the shared snapshot.
7. **Now/later:** SDK 58 expo-widgets configuration and local snapshots now; real-device WidgetKit/ActivityKit appearance, lock/termination behavior and signing require an approved new binary. No cloud build, TestFlight submission, Production schema or web deployment is authorized by this feature request. Dev and Beta have separate app groups, extensions and schemes. No background JS or remote push sync is promised.

### Native recovery transport boundary (December 6, 2026)

The Expo shell embeds the existing Staging web application in one persistent WebView. It owns no domain records, copies no module data and mounts no competing native module stores. Existing Supabase owners, optional relationships, IDs and history/name snapshots are unchanged. The native message boundary accepts validated theme display metadata and session-scoped Share/Save requests from the allowed origin. Export files are temporary snapshots, never canonical records: native writes only a bounded cache file, offers the system sheet and deletes the temporary directory after dismissal/error. It grants no authentication, domain-data-write or HealthKit access. Additional native integrations and offline storage remain future boundary work, not a new canonical source. The full Cohesion Check and quality gates are recorded in [MUSE_NATIVE_HANDOFF](MUSE_NATIVE_HANDOFF.md).

### Muse Journal V1 (Everyday → Journal)

1. **Authoritative source.** Everyday → Journal owns journals, companions and their version snapshots, conversations and their messages, corrections, tags (people, places, topics, themes, moods), analyses, bookmarks, memories, weekly reflections and AI usage. See [JOURNAL](JOURNAL.md).
2. **Related owners.** Inner Compass owns discoveries, Chapters and Experiences; Reflections owns Life Areas; Rituals owns habits; Mood owns check-ins; Envision → Reflections owns period reviews; Books owns its reading journal; Mindspace owns notes.
3. **Duplicates.** None. A conversation pins a companion *version* (snapshot) instead of copying words. Links to Chapters, Experiences and Life Atlas areas are an id plus a name snapshot. A connected Journaling ritual reads `journal_days` and stores nothing while connected. "Save as discovery" creates one discovery that names the entry as its source (`source_kind = 'journal'`). Moods named in a journal are tags, never Mood check-ins. Companion Playground tests are not stored; "Keep as Journal Entry" copies a test once, on request.
4. **Optional relationships.** All of them: Rituals connection, Inner Compass discovery, Chapter/Experience/Area links, the Daily Edit card (off by default). Nothing writes to another module in the background, and Life Atlas scores and moods are never changed.
5. **Patterns.** `MuseSectionNav` (`journal:*` glyphs), the journal hero and archive (`app/journals.css`, `MuseJournalStats`, `MuseInviteCard`), `MuseChoiceMenu`, `MuseSegmented`, `MuseSearch`, `MuseModal`, `MuseOverflowMenu`, `MuseMark`, `MuseStatTile`, private image storage (`uploadBoardImage`), the Rituals connection engine, account export.
6. **Place in the cycle.** Live → Reflect (talk it through, finish the entry) → Understand (analysis, tags, weekly reflection, a realization saved as a discovery) → carries forward through memory into the next conversation.
7. **Now or later.** Now: all of the above. Later (not built): Mood suggestions from journal moods (always confirmed by the person), journaling metrics in Muse Insights, embeddings for meaning-based recall, voice.

### Money: paycheck actuals, bills and recurring (reconciliation)

1. **Authoritative source.** Transactions own what happened (one ledger). Paycheck plans own intent. Recurring definitions own schedules. A stored bill row owns only what was saved about one due date (paid, amount, links).
2. **Related owners.** Card payments (separate from purchases), categories/subcategories, paychecks and templates (templates never supply actuals).
3. **Duplicates.** None: Actual, bill status, Spending totals and Insights are computed from the same transactions. Bill dates are derived from the definition and stored only on demand; nothing creates a transaction except recording one.
4. **Optional relationships.** transaction → plan (or "not from a paycheck"), transaction → bill date, plan → bill date, recurring → "show in Bills". All optional; automatic category matching is a convenience, never proof.
5. **Patterns.** Existing Money drawers, `MoneyChoice`, compact allocation and bill rows, `Paged`, `MuseOverflowMenu`.
6. **Place in the cycle.** Plan a paycheck → record purchases and payments in Spending → plans and bills reconcile → review ties.
7. **Now or later.** Now: all of the above. Later (not built): suggesting a link for a payment that matches a bill's amount and date.

### Money V2: Recurring, Paychecks and Cards with Debt Lab (implemented; Staging acceptance pending)

1. **Authoritative source.** One owner per idea:
   - **Recurring payment** (`recurring_commitments`) owns the obligation: name, amount, category, schedule, status, and now its type (bill/subscription/other, never guessed), autopay and the audit answer.
   - **Occurrence** (one due date) is derived from the schedule. A `bills` row is stored only when something is saved about that date: paid, its own amount, or a link.
   - **Paycheck allocation** owns money set aside for something. A recurring row is derived while `paychecks.auto_bills` is on and becomes an allocation linked to its date only when its amount is changed. Funding is never paying.
   - **Transactions** own what happened. **Card payments** own debt settled. **Paid** is the date's confirmation or the payments linked to it, never autopay or a date passing.
   - **Debt Lab** owns `debt_settings` (custom order, left-out cards) and `debt_plans` (a saved plan with the balances, APRs and minimums it was projected from). Projections are computed (`lib/debt-lab.ts`, integer cents) and never stored.
2. **Related owners.** Cards own balances (opening balance + purchases − payments). Paycheck plans own intent; Debt Lab only reads card plans.
3. **Duplicates.** None. A recurring payment shows in Recurring, in the paycheck whose dates hold it (one paycheck when periods overlap: the latest received), and in Coming up, all from one record. A recurring row never takes purchases by category, so a linked payment counts once. A hand-made row with a matching name is asked about, never doubled. Saving a plan never touches a card, payment or paycheck.
4. **Optional relationships.** allocation → due date (split across paychecks; a payment fills this paycheck's share first), transaction → due date, recurring → card or payment method, plan → its snapshot. Name matches are hints the person confirms.
5. **Patterns.** Shared Money panel (gradient ring), `MuseHeading`, `MuseMark`, `MuseSegmented`, `MuseChoiceMenu` chips, `MuseOverflowMenu`, `Paged`, `EntryCarousel`, `GlassPopover`, `MuseDrawer`.
6. **Place in the cycle.** Recurring says what's coming → the paycheck sets money aside → Spending records it → the date shows paid → Debt Lab shows the balance shrinking against the saved plan.
7. **Snapshots.** When a paycheck's dates end, its recurring rows are saved as they stood (once), so later changes in Recurring never rewrite a past plan. Changing a recurring payment moves only future unpaid dates that still use the old amount or schedule.
8. **Now or later.** Now: all of the above and export. Later (not built): generating paychecks from a pay schedule; loans in Debt Lab; promotional APRs.

### Money → Spending: No-Spend Challenge (implemented; Staging acceptance pending)

1. **Authoritative source.** Money owns `no_spend_days` (one confirmed answer and optional note per date) and `no_spend_settings` (on/off, start date, suggestions, excluded category ids, intention). Streaks, rates and suggestions are computed (`lib/no-spend.ts`) and never stored.
2. **Related owners.** Transactions, categories and bill links (Money ledger). Rituals owns habits; Planning owns what is meant to be paid.
3. **Duplicates.** None. No purchase is copied, created or changed, and no ritual is made. Categories are referenced by id; an id whose category was deleted is ignored.
4. **Optional relationships.** Transactions suggest an answer; the person's answer stands even when they disagree (the disagreement is shown).
5. **Patterns.** `MuseHeading`, `MuseStatTile`, `GlassPopover`, `MuseDrawer`, `Paged` and the carousel bar, `muse-today-ring`, `MuseStar`, the calendar key map, the MuseMark contrast recipe.
6. **Place in the cycle.** Plan a paycheck → spend → notice → mark the day → reflect on the month.
7. **Now or later.** Now: all of the above and export. Later (not built): linked views in Daily Edit or Insights that read these rows.

### Wellness → Meals: Meal ideas

1. **Authoritative source.** Wellness → Meals owns `meal_ideas`: one row per idea, per week (Monday) and meal slot.
2. **Related owners.** The weekly meal plan (`read_wellness`/`save_wellness`: assignments, saved meals) and the Grocery List stay with Wellness's existing state; Meal ideas never write them.
3. **Duplicates.** None. An idea is not a planned meal; nothing is placed on a day. "Start from last week" makes new rows for the new week on request; last week's rows are unchanged.
4. **Optional relationships.** None yet.
5. **Patterns.** `MuseHeading`, the week grid's meal palette (`--b/--l/--d/--s`), line-by-line entry (as in Inner Compass Intentions), the Meals week arrows.
6. **Place in the cycle.** Ideas for the week → shop (Grocery List) → plan specific meals on days if wanted.
7. **Now or later.** Now: ideas per week, carry forward from last week, export. Later (not built): send an idea's ingredients to the Grocery List, or place an idea on a day.

### Inner Compass, Phase 2: My Chapters & My Experiences (#211)

1. **Authoritative source.** Envision → Inner Compass. Chapters (`inner_chapters`) are seasons of life; Experiences (`inner_experiences`) are the one record of something lived; Collections (`inner_experience_collections`) group Experiences. Modules (`inner_modules`) belong to exactly one Chapter or Experience.
2. **Related owners.** My Inner World owns discoveries; Envision → Visions owns boards and books; Reflections owns Life Areas; Planner owns Agenda events and Intentions pages; Whimsy owns Tarot readings and dreams.
3. **Duplicates.** None. An Experience appears in Chapters and Collections only through join rows (`inner_chapter_experiences`, `inner_collection_experiences`); there is no separate ritual, memory or seasons record. Visions, discoveries, explorations, readings, dreams and Planner Intentions pages are id + name snapshot inside modules. An Agenda event is an id + date + title snapshot; recurring events never create Experiences. Materials may point at a repo reference entry (`content/inner-compass/materials.json`) by key; the person's meaning is stored on their own Experience.
4. **Optional relationships.** Every link is optional and explicit. Unlinking never deletes; closing or deleting a Chapter never touches its Experiences; deleting an Experience removes only its links, modules and photos.
5. **Patterns.** Inner Compass `MuseSegmented` views, `MuseModal`, `MuseChoiceMenu`, `GlassPopover`, `MuseOverflowMenu`, `SaveIndicator`, private image storage (`uploadBoardImage`), the Phase 1 reflection composer, `MuseMark`.
6. **Place in the cycle.** Envision (a season and its words) → Intend (Chapter intentions may point at Planner Intentions) → Live (Experiences) → Reflect (dated reflections) → Understand (save a realization as a discovery) → carry forward.
7. **Now or later.** Working now: discoveries, Visions, explorations, Tarot readings, dreams, Agenda events, Planner Intentions links, Life Atlas areas, the opt-in Daily Edit Chapter card. Since #214, every Life Atlas area shows its linked Chapters and Experiences, with or without aspirations, as compact previews that open the original record; Chapter and Experience pages link back to `/envision#atlas-area-<id>`. Archived records stay out of view; closed Chapters keep their association. Future: a Life Archive built on Experiences; Insights over associations; Planner Reflections referencing a Chapter.

### Inner Compass, Phase 1: My Inner World (#210)

1. **Authoritative source.** Envision → Inner Compass owns discoveries (`inner_discoveries`), their meaningful versions, connections, exploration responses, its own light reflections and the Personal Manifesto.
2. **Related owners.** Reflections owns Life Areas (`life_areas`); Envision → Intentions owns intention pages; Envision → Visions owns boards. Envision → Reflections (period reviews) stays separate: Inner Compass reflections are short notes about one discovery or exploration, not a second journal.
3. **Duplicates.** None. Life Areas are referenced by id (association only, never a rating). Exploration prompts live in the repo (`content/inner-compass/`); a response stores the key, a title snapshot and each prompt as asked. A manifesto line drawn from a discovery keeps its id plus the words the person chose.
4. **Optional relationships.** Every connection is optional and explicit: discovery ↔ discovery, discovery → Life Areas, reflection → discovery or response, Intentions → discovery, board element → discovery. Nothing is inferred.
5. **Patterns.** `MuseSectionNav` tab, `MuseSegmented`, `MuseChoiceMenu`, `MuseSearch`, `MuseModal`, `EntryCarousel`, `MuseMark`, `SaveIndicator`, the shared side-accent panel and the Intentions reference chip.
6. **Place in the cycle.** Envision (who I am) → Intend (values and qualities to honor this period) → Live → Reflect → Understand → evolve a discovery.
7. **Now or later.** Working now: Life Atlas areas, Intentions section, Vision Board element links. Prepared: My Chapters (Phase 2) references discoveries by `(user_id, id)`; `source_kind = 'chapter'` is reserved. Future: Planner → Reflections linking to discoveries; Life Atlas showing associated discoveries.

### Life Atlas overview and The Year Ahead (December 2026)

1. **Owners.** Unchanged. Intentions, Reflections, Life Areas, aspirations, Visions and the Bucket List keep their tables. The Year Ahead owns its wishes, trips, list and months as Space cards.
2. **Duplicates.** None. Overview and Your Year in Motion read saved records and store nothing: Level 10 Insights' own averages, Intentions, Reflections, milestones and Bucket List dates. A Space's Highlights are the week's Reflection. Its board and Life Atlas panels store only an id, a name snapshot and a year.
3. **Optional.** No Space is needed for Life Atlas, and no board is needed for a Space. If a linked board is deleted, its saved name stays.
4. **Place in the cycle.** Intend → Live → Reflect → look back in Your Year in Motion.

### Life Atlas 2.0 (#190)

The Life Atlas is a lens, not a second store. Aspirations stay in `aspirations`, year choices in `aspiration_year_priorities` (with name and area snapshots), a year's own words and ritual position in `aspiration_year_plans`, and area visions in `aspiration_year_visions`. Life Areas remain Reflections' `life_areas`, and Level 10 ratings stay independent. Related aspirations are references in `aspiration_links`, never copies or nesting. Books stays the authority for Reading Challenge progress (read at display time, and a challenge's year is never reassigned). The ritual creates real aspirations and priorities as you write; it keeps no draft copies. Carrying an aspiration into a new year adds that year's priority and leaves earlier years untouched. Vision Boards are linked by id plus a name snapshot, never edited from the Atlas.

### Aspirations 2.0 (#82) — foundation in progress

Envision remains the owner of aspirations and their journey; Envision → Reflections owns the existing life-area identities and independent satisfaction ratings. Books owns reading-challenge progress. A life-area association references the same aspiration and area, and is optional for existing records. Annual planning is separate from target dates and stores names as snapshots alongside optional live references, including an optional Vision Board. Related tasks, rituals, intentions, dreams and boards remain with their existing owners and connections are optional. The existing Envision navigation, aspiration editor and theme surfaces remain the starting patterns. This supports Envision → Intend → Live → Reflect without making the cycle mandatory. A Life Atlas, annual planning UI and additive schema are in progress locally; the schema has passed rollback-only ownership and snapshot tests but is not applied or deployed. Initial isolated browser and theme checks passed; remaining cross-module linking and #82 acceptance work are incomplete.

## Principles

- **One authoritative record.** Other modules hold its id, never a copy of it.
- **Connections are optional.** Nothing requires using another feature, unless the link is intrinsic. For example, a Task always belongs to a Workspace.
- **Complete journeys.** Link to the related page before and after, such as Intentions ↔ Reflections for the same period.
- **Live references vs. saved snapshots.** A live view reads the current record. A saved page keeps a small snapshot (name, date) of what it pointed at. Editing or deleting the record later never rewrites an older page; the page shows "now …" or "no longer there".
- **Explicit actions only.** A module never creates or changes another module's records in the background. Turning an Intention priority into a Task is a button the person presses, and it happens once.
- **Different personalities, one design system.** Envision is aspirational, Planner purposeful, Rituals encouraging, Reflections thoughtful. All use the same tokens and components.

## Record ownership

| Record | Owner (navigation) | Table(s) | Referenced by | How |
|---|---|---|---|---|
| Aspiration | Envision → Aspirations | `aspirations`, `aspiration_updates` | Intentions, Bucket List, Muse Marks, Lists, Agenda, Insights, Stream, Almanac, Future Log | id; Intentions and Future Log keep a name snapshot |
| Bucket List dream | Envision → Bucket List | `bucket_lists`, `bucket_entries` | Intentions, Insights, Future Log | id; Intentions and Future Log keep a name snapshot |
| Vision (Board or Book) | Envision → Visions (#118, #187) | `vision_boards` (+ its private image files, including uploads used as pattern fills; a Book's pages and cover live in the same row) | Intentions (“Vision board” section) | id + name snapshot. A board element may point at one Aspiration or Bucket List dream by id + name snapshot; nothing is copied or created. Library art is referenced by stable id (`kind/category/name`), never copied into the board. Saved colors and gradients are the shared Planner palette (`planner_customizations` library), not a board copy |
| Task | Planner → Tasks | `tasks` (+ `task_occurrences`) | Daily Edit priorities, Aspirations, Lists, Intentions, Future Log | id; an Intention priority stores the `taskId` it made; Future Log references the series id |
| Muse event | Planner → Agenda | `planner_events` | Intentions (Looking forward to), Daily Edit, Future Log | id + occurrence date snapshot; Future Log references the series id |
| Google event | Google Calendar (Muse keeps a cache) | `google_events` | Agenda, Daily Edit | shown, never copied into Muse; editable through Google when editing is allowed (#112) |
| Muse event's Google copy | Planner → Agenda ("Also add to Google") | `google_event_links` | Agenda (hides the copy so it shows once) | reference: Muse event id → Google id `muse<uuid>`, etag and state; the Muse event stays authoritative |
| Intention page | Life Atlas → Intentions | `intention_pages` | Reflections (link only) | period + start |
| Intention prompts (favorites, own prompts) | Envision → Intentions | `intention_prompts` | Intention pages copy a prompt's title and question when added (no live link) | owner; library prompts by stable key || Reflection (week, month, quarter, year) | Life Atlas → Reflections | `reflection_reviews`, `life_areas`, `life_ratings` | Intentions (link), Overview, Your Story, Spaces weekly highlights (same record) | period + start |
| Custom feelings | Mood | `custom_feelings` (+ `emotion_favorites`) | Check-ins keep their own snapshot (`mood_checkins.feelings`); no foreign key, so edits/deletes never rewrite history | owner; `custom:<uuid>` ids only in snapshots |
| Journal entry (conversation) | Everyday → Journal | `journal_conversations`, `journal_messages` (+ `journal_message_corrections`) | Inner Compass discoveries (`source_kind='journal'`), Rituals (`journal_days`), Daily Edit card, Memories | id + title snapshot on discoveries; Rituals read dated counts only |
| Companion | Everyday → Journal | `journal_companions`, `journal_companion_versions` | Journals (default), conversations | conversations pin a version id; versions outlive the companion |
| Journal tag (custom "My tags", person, topic, mood; older place/theme kept, not shown) | Everyday → Journal | `journal_tags`, `journal_entry_tags` | History, Insights | id; aliases on the tag; never merged automatically; AI never touches My tags |
| Entry continues entry ("Continue from here") | Everyday → Journal | `journal_conversations.continues_id` (+ `continues_title`, `continues_date` snapshot) | the continued entry's "Continued in" links; the companion's first reply | id + name snapshot; one level only; `ON DELETE SET NULL` keeps the snapshot |
| Highlight (saved passage) | Everyday → Journal | `journal_bookmarks` (+ `journal_highlight_tags` for My tags) | History → Highlights; the entry's conversation | message id + optional exact range; the quote is kept as captured |
| Journal import provenance | Everyday → Journal (Settings → Import journal history) | `journal_import_batches`, `journal_import_sources` | the entry's quiet "imported from" note (entries go into the main journal by default); recall labels; Remove this import | entry id + source key/fingerprint + immutable original metadata; the entry itself is an ordinary `journal_conversations` row (`origin='import'`), never a second archive; manual deletion is respected on re-import |
| Journal reflection / Life Review | Everyday → Journal → Insights | `journal_reports` (one per person, `period` week/month/year, start) + `journal_report_versions` | Insights; History's week view shows the weekly one | source entry ids + signature (stale detection); never written automatically |
| Tag correction (hint) | Everyday → Journal | `journal_tag_corrections` | future analysis only | from-name + tag id; never applied automatically |
| Guided prompts (a journal's guide) | Everyday → Journal | `journal_guides` (one per journal via `default_guide_id`, on/off by `guided`) | that journal's new entries (`guide_id` + `guide_snapshot`) | id + immutable snapshot on the entry; never selectable on their own |
| Photo with a message | Everyday → Journal | `journal_message_images` (files in `constellation-images` under `<user>/<entry>/`) | that message; the AI request answering it | path reference; deleting the entry clears its folder |
| Journal links | Everyday → Journal | `journal_links` | points at Chapters, Experiences, Life Areas | id + name snapshot; "no longer there" when deleted |
| Manual steps | Wellness → Movement | `step_days`, `step_settings` | Insights read it; separate from planned movement and completed activities; per-day goal snapshot | owner + local date; `source=manual` |
| Apple Health daily total | Apple Health (read-only; Muse for iPhone reads it) | `health_daily_metrics` (one value per local date and Health type; no raw samples) | Rituals connected to Apple Health (`connection.metric = 'health'`, `typeId` = key in `lib/health/catalog.ts`); Water (fills a Muse day up to Health's total) | Health stays the source; Muse keeps daily totals only and deletes them on Disconnect. Water is the one copy: per day Muse keeps the higher of its own log and Health's, never lowering it. Your own check-off on a Health-connected ritual wins for that day. |
| Ritual (habit) | Rituals | `rituals`, `ritual_entries`, `ritual_groups` | Aspirations, Intentions, Daily Edit, Wellness, Insights | id; Intentions keeps a name snapshot |
| Daily intention | Daily Edit | `daily_records` | Insights | separate from Intentions; never overwritten by them |
| Space (formerly List) | Life → Spaces | `lists` (+ optional `cover`), `list_sections`, `list_blocks` (notes, cards, links, photos, headings, checklists), `list_items` (`block_id` = its checklist), `list_item_events`, `list_card_templates` (My card templates: field definitions only, usable in any space); photos in the private board bucket | Planner (linked tasks), Aspirations, Daily Edit / Agenda (opt-in summaries) | id; information cards are notes about a booking, never Money records or live travel data |
| Space page | Life → Spaces | `space_pages` (tree, look, `share_hidden`) | The Space that owns it | id |
| Space share link | Life → Spaces → Share | `space_share_links` (only a SHA-256 of the token) | A signed-out, read-only view of its Space; never a copy | id |
| Level 10 Insights | Envision → Aspirations → Life Atlas | none: calculated from Reflections' `life_ratings` when opened | — | derived, never stored |
| Insights | Insights | none (derived) | none | reads other modules; stores nothing |
| Book and reading journal (#135) | Collections → Books | `whimsy_books`, `book_journal_entries` | Reading Desk, Series, Daily Edit, Reading Atlas, Insights | book id; journal keeps a title snapshot and optional read/session references; session deletion retains writing |
| Book import provenance (#133) | Collections → Books Settings | `book_import_batches`, `book_import_sources`, `book_import_observations`, `book_import_collection_links` | Import review/refresh, Library export; future Book Detail history presentation | canonical book id + stable source id; immutable normalized source/opinion/title snapshots; optional existing completion id; source shelf references the same canonical My Collection even after renaming |
| Reading plan membership (Books Phase 2) | Books → Reading Plan (`/collections/plans`) | `reading_plan_entries` | Book Detail, Library select mode, Spin to Add (Reading Roulette), Start reading (the existing timer start), Dashboard › Up next (derived: the next waiting books, never stored), Goals › Month (a month without a goal uses its plan) | book id + period + order only. The one home for planned reading since Up Next merged in (Nov 25). A year’s view is a roll-up, never a copy: its months’ entries (each book once, under its latest month) then the year’s own entries ("Anytime"); moving, removing and reordering act on the entry a row came from. A plan stores no title, status, rating or dates: those are always read from the book, so a plan can never disagree with the Library. Deleting a book removes it from plans; nothing rolls over by itself |
| Monthly reading goal (Nov 26) | Books → Reading Plan › Reading intentions (`/collections/plans`; `/collections/goals` redirects) | `whimsy_reading_goals` (existing goal records: `period:'month'`, `unit:'books'`, pinned or repeating) | Dashboard › Goals card | reference only; progress is read from finished reads (or, with no goal, the month's plan entries) at display time, never stored |
| Up Next queue (Books Phase 3) — **retired Nov 25, merged into Reading Plans** | No UI. The table and `save_up_next` stay (nothing deleted); `retireUpNext` reads it once, hands waiting books to this month’s plan, then empties it | `up_next_slots` | Reading Roulette (same component), Book Detail via the book id | slot (0–2) → book id only; no title, status or dates are stored. A book is in at most one slot; deleting a book frees it; a book leaves Up Next on its own once its status is genuinely Currently Reading. Reading Plans are separate and untouched |
| Reading session and open timer | Collections → Books | `whimsy_reading_sessions`, `whimsy_reading_timers` | Book detail, Reading Atlas, Insights | book id; one recoverable timer may carry an optional timed target, while only saved active segments count toward goals and streaks. Finish Book writes a book's finished read, its sessions and (from the timer) the cleared timer in one transaction (`save_book_reading`); historical sessions are manual sessions linked to their read id, and a date-only read has no sessions |
| Book series catalog | Collections › Series page (`/collections/series/…`) | `collection_series`, `collection_series_members` | Book page, Add Book search, Collections search, Reading Atlas | catalog-only members have source IDs and titles but no book ID; owned members reference the canonical book; manual corrections and hidden tombstones override refresh; reading history stays with the book |
| Future Log entry | Planner → Agenda → Future Log | `future_log_entries` | none | standalone entries are their own record; a reference (#112) stores only `source_kind` + `source_id` + a name snapshot, has no done state of its own, and one record can be referenced once |
| Planned movement and its outcome | Daily Edit / Wellness → Movement | `movement_day_types`, `movement_day_outcomes` (#112), `movement_records` | Insights, Wellness goals, Connected Rituals | Completed is only `movement_records`; Skipped, Rest and Sick are outcomes and never count as done |
| Inner Compass discovery (#210) | Envision → Inner Compass → My Inner World | `inner_discoveries` (+ `inner_discovery_versions`, `inner_discovery_links`, `inner_discovery_areas`) | Intentions (“Values & qualities to honor”), Vision Board elements, Manifesto lines, Inner Compass reflections; My Chapters (Phase 2) | id + name snapshot. Ordinary edits change the record; only “Record evolution” keeps the earlier words. Deleting removes its versions and connections; reflections and manifesto lines keep their words |
| Exploration response, reflection, manifesto (#210) | Envision → Inner Compass | `inner_exploration_responses`, `inner_reflections`, `inner_manifestos`, `inner_manifesto_versions` | none | owner; exploration definitions are repo content by stable key |
| Chapter (#211) | Envision → Inner Compass → My Chapters | `inner_chapters` (+ its `inner_modules`, `inner_area_links`) | Daily Edit (opt-in card), Experiences (join), carried-forward Chapters (`carried_from` + title snapshot), reflections (`chapter_id` + title snapshot) | id; at most one primary; status from the person's dates and choices only |
| Experience (#211) | Envision → Inner Compass → My Experiences | `inner_experiences` (+ its `inner_modules`, `inner_area_links`) | Chapters and Collections (join rows), Life Atlas (link + count), discoveries (`source_kind = 'experience'`), reflections (title snapshot) | id; the single record everywhere it appears |
| Experience collection (#211) | Envision → Inner Compass → My Experiences | `inner_experience_collections`, `inner_collection_experiences` | none | membership rows only; no dates or lifecycle |
| Comparison birth profile | Cosmic Observatory → Birth Chart | `astrology_comparison_profiles` (#28) | Synastry and Composite chart tools | private input by id; calculated chart results are temporary and never copied into this record |

## Lifecycles worth knowing

- **Renaming or deleting a referenced record:** references stay readable (name snapshot). Nothing is cascaded into Intentions.
- **Deleting an Intentions page:** only the page is deleted. Aspirations, Rituals, dreams, Tasks and events are untouched.
- **Hiding an Intentions section** keeps its content. Deleting a section that has content asks for confirmation first.
- **Aspirations and the Bucket List moved from Rituals to Envision (#117).** Same records, settings and components. `/rituals?view=aspirations|bucket` redirects to `/envision` with the query intact.
- **Intentions ↔ Reflections:** each links to the same period on the other side. Neither needs the other to exist, and neither writes to the other. Quarters exist only in Intentions.

## Integration status (#117)

| Integration | Status |
|---|---|
| Intentions → Aspirations, Rituals, Bucket List, Agenda events (choose and reference) | Working |
| Intention priority → Task (explicit, once) | Working |
| Intentions ↔ Reflections links for the same period | Working (week, month, year) |
| Intentions → Vision Board preview | Working (#118): optional `boards` section, up to 3 board references with a live preview |
| Daily Edit showing the week's or month's intention | Future idea: read the page; never copy it into daily records |
| Insights over Intentions | Not planned yet |

## Integration status (#112)

| Integration | Status |
|---|---|
| Show in Future Log: Planner tasks and events, Aspirations and milestones, Bucket List dreams (explicit, a reference) | Working |
| Future Log follows a source's title, date and done state; a gone source keeps its name snapshot | Working |
| Future Log no longer shows events (Muse or Google) automatically | Working |
| Google events in the Future Log | Depends on Google Phase 3 (stable links). See GOOGLE_CALENDAR_PLAN |
| Google two-way editing and background sync | Built on the feature branch; needs the Google scope, a secret and the migration (GOOGLE_CALENDAR_PLAN, Phase 3) |

## Integration status (#118)

| Integration | Status |
|---|---|
| Board element → Aspiration or Bucket List dream (optional reference, name snapshot, “now …” / “no longer there”) | Working |
| Intentions “Vision board” section (reference + live preview, links to the board) | Working |
| Board with a period → that period’s Intentions (link) | Working |
| Aspirations / Bucket List showing the boards that reference them | Future |
| Reflections looking back at a period’s board | Future |
| Background removal | Option A (Apple Photos cutout + Paste, guided on iPhone/iPad). Integrated button: future, needs approval |

## Cosmic Observatory chart tools (#28)

The existing private birth profile remains the authoritative record for the user's birth details. `astrology_comparison_profiles` owns optional, named details for other people used in synastry and composite tools. Each record is private, reusable in either chart position, included in personal export, and independently deletable; it does not copy the user's profile or store chart results. Temporary natal, synastry, composite and transit results remain in memory for the current browser session. An explicit reflection action creates a normal Cosmic Journal entry referencing an existing library concept, not a copy of a chart or someone else's birth details. Chart-result references remain future work requiring a snapshot and deletion design.

### Historical reading and Finish Book — feature branch, on Staging

Cohesion check: Books stays the one owner. A finished read is a completion inside the book record (`whimsy_books`); historical sessions are ordinary `whimsy_reading_sessions` rows linked by read id; a reread is another completion of the same book, never a second book. No new table or column; one additive transaction function reuses the existing validators. Ratings stay on the read (book-level values mirror the latest), so Collections, Series, Plans, Profile showcases and the Atlas read the same values. Collections media ratings are untouched.

### Share a book to a Story (Dec 4)

Cohesion check: Books stays the only owner. The card is a derived, unsaved view of one read (`readStats` + `readOpinion` for finished reads, `bookPosition` for the read in progress); no record, column or table is added and nothing is copied. The keepsake export (#50) remains the year/all-time image; this is per read. The cover route is read-only and stores nothing. Optional, now: sharing from the book page and after finishing. Prepared, later: Wrapped (month/year) cards on the same drawing helpers.

### Books Import 2.0 (#143) — feature branch

Cohesion check: Books owns DNF and its reading cycle, while import provenance holds the original source snapshot. Review editions/ISBN corrections affect proposed metadata, never source evidence or existing Muse values. Existing Series installments are optional references; their order/role/decoration remain in Series. Catalog search/editions reuse the existing authenticated providers. No second Library, Atlas record or completion tracker is introduced. Migration/acceptance gates and local verification: [BOOK_IMPORT_143](BOOK_IMPORT_143.md).

## Weekly Wellness V2 — Cohesion Check (Nov 29)

| Shown in the week | Authoritative home | Also edited in |
| --- | --- | --- |
| Planned workouts, outcomes | `movement_days` / `movement_day_types` / `movement_day_outcomes` | Daily Edit → Movement |
| Completed workouts, minutes | `movement_records` | Daily Edit → Movement |
| Water total, daily goal | `hydration_days`, `hydration_settings` | Daily Edit → Water |
| Steps, step goal | `step_days`, `step_settings` | Daily Edit → Movement |
| Goals | `wellness_goals`, `wellness_goal_versions` | Daily Edit glance and Insights read only |
| Entered nutrition totals, targets | `nutrition_days`, `nutrition_settings` (new, owner-only) | — |
| Planned-meal nutrition (fallback, labelled) | `meal_assignments` | Meals |

Week summaries, streak, balance and monthly trends are derived at read time (`lib/wellness-week.ts`, `lib/wellness-aggregates.ts`) and never stored. Planner tasks and Rituals are not copied into the week.

## Rituals → Routines (Cohesion Check, Nov 30) — implemented, acceptance pending

"Rituals = did I do it? Routines = help me do it."

1. **Authoritative source.** Routines owns `routines`, `routine_steps`, `routine_step_templates`, `routine_sessions`, `routine_runs` (the one session in progress) and `routine_settings`.
2. **Related owners.** Rituals owns habits and entries; Wellness owns goals, movement and water; Envision owns aspirations; Books owns reading time; Planner owns task time.
3. **Duplicates.** None. A linked Ritual, goal or aspiration is an id plus a name snapshot. Reading a book is never timed here: that activity opens Books. Task time stays in Planner. Practice time is not added to global Insights, so nothing is counted twice.
4. **Optional relationships.** All of them. A session may mark Rituals when it is saved, through the Rituals store (its only writer), once per session: a checkbox is ticked, a duration Ritual gains the minutes, a weekly-target Ritual counts one. The mark is recorded on the session (`pending`, `applied`, `already`, `unavailable`, `reversed`), so removing or correcting a session takes back exactly what it added. Connected Rituals aren't offered (they read their own source). Goals and aspirations are only named beside the practice; their progress is never changed and no percentage is inferred for a skill.
5. **Patterns.** `AtlasBand`, `PagedList`, `Donut`, `MuseHeading`, `MuseSegmented`, `MusePaintPicker`, `EmojiButton`, `uploadBoardImage`/`SpaceImg`, `useMuseDialog`, Muse sounds, the Spaces pointer drag, the Books long-stretch question.
6. **Place in the cycle.** Live: between intending (Intentions, Goals) and reflecting (Rituals history, practice history).
7. **Now or later.** Now: everything above. Later, with a decision: goals that count practice time, a Skills home, a Planner task link, reminders.


### Expo development samples (implemented December 7, 2026)

Sample mode substitutes local repositories/adapters at the existing native data boundary. Canonical owners, IDs/references, historical name snapshots and optional connections are unchanged; no sample writes reach Supabase. Dataset switching reloads all caches and sample edits reset. Release builds ignore the mode preference. The sample adapter explicitly rejects unsupported server operations rather than fabricating cloud receipts. Fixtures cover existing native screens; they do not create a second owner or implement missing native features.
