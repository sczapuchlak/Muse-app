# Spaces 2.0 + Envision, Reimagined — Audit & Build Plan

Status: **planning only. Nothing here is implemented, migrated or deployed.**

**Revision 3** (2026-12-29) records Stephanie's decisions:
- Core architecture approved.
- Custom cards are the flagship.
- Overview pages.
- **Read-only URL sharing** replaces collaboration.
- **Maps deferred entirely.**
- Envision/Planner restructuring stays in scope.

It replaces the earlier sharing and maps plans, and ends with a phased build with visual review checkpoints.

**Revision 4** (same day) adds the navigation and product-boundary decisions:
- Spaces gets its own sidebar item.
- Mindspace becomes the freeform thinking place.
- Stream is hidden, not removed.
- Inner Compass leaves navigation after every feature and record is accounted for (C3).

**Revision 5** (same day) records the final navigation and Stephanie's answers to revision 4's questions:
- **Sticky Board becomes the Sticky Notes destination.** Same feature and design, and **never** part of Spaces.
- **The Mindspace wrapper leaves navigation;** Spaces is its own major destination.
- **The hidden Notes editor is audited** (A5); nothing is added or removed until it's reviewed.
- **Stream is hidden now,** as a separate small change prepared for approval, ahead of the Spaces work.
- **The Coven moves after the card builder is visually approved;** the original stays until the move is verified.
- **Shared links are live,** read-only and revocable; costs, budgets, Sensitive fields and private links are hidden unless you choose to share them.
- **Subpages are in the first release** (correction): Folder → Space → Page → Subpage → Section → Block, nesting further when useful (D1a).
- **No maps,** but a plain "Open in Maps" link for addresses is allowed.
- **iPad reproduces the web** in portrait and landscape, with no simplified tablet design.
- **Planner's name is evaluated** (C4).

**Revision 7** (same day), three final clarifications:
- **Inner Compass is preserved whole and hidden,** not dismantled: UI, components, styling, routes, code and records all stay (C3).
- **iPhone table editing gets a planned follow-up** (D4c, phase 9b) instead of an open-ended limitation.
- **Phase 3 splits into four Staging checkpoints** (3a–3d), with the starter cards in two batches.
- Section L gives the implementation order and the first checkpoint.

**Revision 6** (same day) locks in the remaining decisions:
- **A starter-card library of about 50 presets** (D4a), every one a configuration of the same card builder.
- **Cards hold flexible content,** including editable tables, plus a separate data-table widget (D4b).
- **Intentions and Reflections move to Envision whole,** audited feature by feature (C5). Level 10 ratings stay entered in Reflections and get a compact **Level 10 Insights** view in Life Atlas (C6).
- **Inner Compass isn't rebuilt** as features or templates. You build chapters, gatherings or self-discovery pages with the same tools as everything else.
- **The Coven is the acceptance test:** "The Coven" Space, recreated with the universal builder alone, and moved only after the editor is approved (F).
- **iPad becomes its own project after Spaces 2.0** (H1), with the web as its source of truth.
- **All open questions are answered** (J); only technical concerns remain (K).
- **Stream hiding is on Staging** for your review; not on Production or the phone apps.

Written against `main` at `fcb906d` (web) and `feat/native-reading-surfaces` (iPhone/iPad). Production figures are from read-only `SELECT` queries on 2026-12-29.

Conventions: **Implemented** = in `main` and on Production. **Release** = in the Spaces 2.0 release. **Later** = after it.

---

## Decisions (approved 2026-12-29)

| # | Decision | Where it lands in this plan |
|---|---|---|
| 1 | Approve Folder → Space → Page → Section → Block, with reusable cards, mirrors, widgets and field roles; preserve existing Spaces data and editor | D1–D3, E1–E2 |
| 2 | One flexible toolset, no hard-coded use cases | D8–D9: presets and templates are starting points only |
| 3 | **Custom cards are the flagship:** a visual builder; field types, icons, colours, layouts; compact / expanded / detail views; templates; widget integration | D4 (new) |
| 4 | Optional, customisable Space overview built from the same parts | D5 (new) |
| 5 | Sharing phased; protect privacy. **Refined:** read-only URL sharing only, no accounts needed, no collaboration now; design so collaboration could come later | E6 (rewritten), K |
| 6 | Maps phased. **Refined:** no maps of any kind in this release; locations are plain card data | D7 |
| 7 | The production web design is the reference; don't redesign; iPad emulates web, including an expandable side navigation | G, H |
| 8 | Migrate the Coven safely: everything preserved, Staging first, original kept until explicitly approved | F |
| 9 | My Vision / My Growth restructuring in scope; preserve data; no redundant navigation | B, C, phase 8 |
| 10 | **Spaces gets its own primary sidebar item under Life**; the duplicate Spaces entry leaves Mindspace; existing data and deep links preserved | C1–C2, phase 2 |
| 11 | ~~Mindspace stays as the freeform thinking place~~ *Superseded by 15–16:* Sticky Board becomes Sticky Notes and Mindspace leaves navigation | B1, C1 |
| 12 | **Stream is hidden** from the sidebar and primary navigation; nothing deleted; available for testing and re-enabling | C2, phase 2 |
| 13 | Inner Compass leaves primary navigation **after its features and data are accounted for**; the Coven becomes a Space page; Inner World / Chapters / Manifesto become optional Space templates; Journal, Bucket List and all user data preserved | C3, F, phase 8 |
| 14 | **Product boundary:** Spaces = general-purpose creation; Envision = personal vision and growth; Mindspace = freeform thinking *(now Sticky Notes = quick capture, row 15)*. Connected and complementary, never three versions of one feature | B1 |
| 15 | **Sticky Board → "Sticky Notes"**, its own destination, with all functionality and data kept. **Not** integrated into Spaces: never a Space, template, page or block type, and never rebuilt on the Spaces architecture. *(Supersedes the "Mindspace → Spaces: move a sticky note" idea in revision 4, which is withdrawn)* | B1, C1–C2 |
| 16 | **Mindspace leaves navigation** once Sticky Notes and Spaces each have their own destination | C2, phase 2 |
| 17 | **Evaluate Planner → "Tasks"** once Intentions and Reflections move; keep the task list, scheduling board and all planning tools | C4 (decided: Planner, row 30) |
| 18 | **Final main navigation:** Everyday: Daily Edit, Tasks*, Rituals, Journal, Wellness, Insights · Life: Envision, Money, Spaces, Sticky Notes, Books · Whimsy: Astrology, Tarot, Dreams · Stream hidden (code and data kept) | C1 |
| 19 | **Audit the hidden Notes editor** before deciding anything about it; no new Notes tab, nothing removed | A5 (decided: link-only, row 29) |
| 20 | **Hide Stream now,** separately from Spaces, if it's safe and isolated: navigation, all 11 "Share to Stream" buttons, and customised phone bottom bars; Stream's functionality, settings and data kept | C2, phase S |
| 21 | **The Coven moves after the card builder and page architecture are visually approved;** the original is kept until the move is verified *(refined by row 39: it's a copy, and the original stays intact)* | F, phase 6 |
| 22 | **Shared links are live, read-only and revocable.** Costs, budgets, Sensitive fields and private links are hidden by default unless explicitly shared | E6 |
| 23 | **Folder → Space → Page → Subpage → Section → Block.** Pages nest (subpages of subpages when useful); every subpage has every capability of a top-level page; a page tree for moving, reordering and nesting; breadcrumbs back to parents. *(Corrects an earlier note in this revision that said no nested pages)* | D1a, E1 |
| 24 | **No embedded maps or routing;** a plain "Open in Maps" link for addresses is fine | D7 |
| 25 | **iPad faithfully reproduces the web** (layouts, card density, gradients, typography, borders, effects) in portrait and landscape; no redesigned or simplified tablet experience | H, phase 10 |
| 26 | **Starter-card library (~50 presets)** across Travel, Home & Life, Personal Growth, Planning, Creative, Money, People & Gatherings, Essentials. Browse by category, search, preview, insert, customise, duplicate, favourite, save your own. All are builder configurations, never hard-coded types; refined during Staging testing | D4a, phase 3 |
| 27 | **Cards hold flexible content:** structured fields, rich content, **editable tables**, several content parts in one card, compact → detail views. A **data-table widget** for collections is separate from tables inside cards | D4b, D6 |
| 28 | **iPad is the next project after Spaces 2.0,** with the web (not iPhone) as its source of truth: multi-column density, a collapsible sidebar in both orientations, the full visual treatment. Landscape build planned inside that project | H1 |
| 29 | Notes editor: **link-only, data kept,** not in navigation | A5 |
| 30 | **Keep the name Planner** | C4 |
| 31 | **Shared links: you choose the theme when creating a link, defaulting to your current theme;** the link keeps it even if you change yours later | E6 |
| 32 | **The Coven:** Space named "The Coven", no folder; the Experience becomes its first gathering page; future gatherings as pages or subpages; the photo stays a photo block in the page (cover is your later choice); move only after the editor is approved and the result verified; the original kept until then | F |
| 33 | **Level 10 ratings stay entered in Reflections;** Life Atlas gains a compact **Level 10 Insights** entry by the year filters, reading the same records | C6 |
| 34 | **Five page levels** as the initial limit; architecture extensible | D1a |
| 35 | Defaults: private last-opened, no "Made with Muse" footer, 25 MB per attachment | E6 |
| 36 | **Intentions and Reflections move whole** (all sections, layouts, Level 10, prompts, images, history); Life Atlas, Visions and Bucket List unchanged | C5 |
| 37 | **Inner Compass is not recreated** as hard-coded features or templates; the universal tools cover it *(refined by row 39: it's also kept whole, hidden)* | C3 |
| 38 | Stream: **Staging first,** with the bottom-bar check; Production and phone updates only on your explicit OK | phase S |
| 39 | **Inner Compass: hidden, not dismantled.** No UI, component, style, route, code or record is deleted; it can be revisited. The Coven is copied into Spaces; the original stays intact until you explicitly approve otherwise | C3, F |
| 40 | **iPhone table editing:** read-only at first is acceptable only as a documented temporary limitation, with a native editor planned (full-screen, horizontally scrollable) | D4c, phase 9b |
| 41 | **Phase 3 in four checkpoints:** builder and views; mixed card content; picker and catalogue; the Coven rebuilt with universal tools only. Presets may come in two batches, starting with a useful variety | I |

---

## Summary

1. **Spaces 2.0** is one creative workspace made of **blocks** (writing, lists, photos…), **cards** (structured records built in a visual card builder) and **widgets** (itinerary, calendar, timeline, budget, progress, collection views).
   - A card is stored once and shown elsewhere by **mirrors** and **widgets**, never copies.
   - **Field roles** (date, cost, status…) let any card feed any widget.
2. **The card builder is the centrepiece,** with a starter library of about 50 presets and cards that can hold rich content and editable tables (D4a, D4b). Today's card system already has presets, custom fields, three displays, looks and saved templates. It becomes a full visual builder with a live preview, per-view field layouts (compact, expanded, detail), icons, colours and roles.
3. **Every Space can have an Overview page,** an ordinary page marked as the Space's front door. There's no separate dashboard system.
4. **Read-only URL sharing:**
   - A Space or a single page can get an unlisted, revocable link that anyone can open without a Muse account. It shows the full Muse look and lets viewers browse, but never edit.
   - Muse's server builds each shared view from an allow-list: shared pages only, approved references only, sensitive fields removed.
   - The database is never opened to anonymous visitors.
   - It gets its own security review before Staging.
5. **No maps in this release.** Locations are ordinary, provider-independent card fields.
6. **Envision** becomes **My Vision** (Life Atlas, Visions, Bucket List) and **My Growth** (Intentions and Reflections, moved from Planner). Planner keeps its task list, scheduling board, Agenda and the Future Log. Inner Compass is hidden, kept whole, and not rebuilt (C3).
7. **The Coven** is **copied** into a Space by an explicit, rehearsed action, only after the editor is approved (V3a–V3d). The original Experience stays intact and reachable until you explicitly approve otherwise.
8. **Navigation (final):**
   - **Everyday:** Daily Edit · **Planner** (name kept, C4) · Rituals · Journal · Wellness · Insights.
   - **Life:** Envision · Money · **Spaces** · **Sticky Notes** · Books.
   - **Whimsy:** Astrology · Tarot · Dreams.
   - **Mindspace is gone as a wrapper.** Sticky Notes is the same Sticky Board, renamed, with its own route kept (`/notes`).
   - **Stream:** hidden with Muse's existing "hidden module" switch (`lib/module-visibility.ts`).
   - **Web and iPhone/iPad share one destination list** (`lib/navigation.ts`). Saved ids are kept (`notes`, `planner`), so everyone's customised menus and bottom bars keep working.
   - **Old Spaces links** (`/notes?view=lists&list=…`) redirect to `/spaces`.
9. **iPad is a separate project after Spaces 2.0** (H1).
10. **Sticky Notes is not Spaces.** It keeps its own tables, store, design and features; Spaces never imports, wraps or rebuilds it.
11. **Stream is hidden first,** in a small separate change (phase S) that touches no data. It's on Staging now.
12. **The build runs in 11 phases after that,** each ending in a visual checkpoint on Staging (section I).

---

## A. Current-state audit (unchanged from revision 2, condensed)

### A1. Usage on Production (2 accounts)

| Area | Records |
|---|---|
| Spaces | 2: "Home Reset" (sections + checklist items only), "✨ Apartment Glow Up ✨" (8 blocks: 2 checklists, 2 shopping cards, 2 photo blocks, 1 measurement card, 1 link) |
| Space templates / card templates | 0 / 0 |
| Inner Compass discoveries, reflections, manifestos, exploration answers, Chapters | 0 each |
| Experiences / Experience Collections | **1** (the Coven) / 1 ("Coven Meetings") |
| Intentions pages / Reflections | 3 / 4 |
| Aspirations / Level 10 ratings | 0 / 0 |
| Visions / Bucket List / Journal entries | 1 / 90 / 642 |

### A2. Five page-of-blocks systems

**Spaces** (`list_blocks`), **Inner Compass modules** (`inner_modules`), **Planner Intentions** (`intention_pages.sections`), **Planner Reflections** (`reflection_reviews`), **Visions Books** (`vision_boards`).
- Spaces becomes the general system.
- Intentions, Reflections and Visions keep their own specific purposes.
- Inner Compass modules stop being used for new content.

Rich text is one format (TipTap) everywhere; Space notes are a superset.

### A3. What Spaces 2.0 builds on

- **Cards:**
  - 9 presets and 9 field types; per-field half/full width.
  - Three displays (full, collapsible, compact row); a chosen list of preview fields and an "aside" field.
  - 5 looks (minimal, callout, outline, gradient, editorial) with paint for background, border and icon.
  - 24 icons; saved card templates (`lib/lists/blocks.ts`, `components/lists/SpaceCards.tsx`, `SpaceTemplates.tsx`, `cardLook.ts`).
- **A derived view already exists:** the trip timeline is computed from cards (`components/lists/SpaceHero.tsx:55-70`). It finds dates by hard-coded field ids (`checkin`, `when`, `date`); field roles generalise this.
- **Honest copies:** `copyBundle` (`lib/lists/model.ts`).
- **Shared Muse controls,** Inner Compass material art and cover presets, and native's reuse of `@/lib/lists/*` against the same tables.

### A4. Facts that shape the plan

- **Block kinds are a database check list,** so new kinds are batched into one migration.
- **Spaces display components read the live data store directly** (`useLists()` and store actions in `Lists.tsx`, `ListView.tsx`, `ItemDetails.tsx`, `SpaceHero.tsx`). A public read-only view therefore needs the components to accept data from a read-only source. This is the main engineering task behind sharing (E6).
- **Photos:**
  - They live in the private bucket `constellation-images`; storage rules allow owner-folder access only.
  - Uploads are re-encoded through a canvas (`lib/data/constellation-images.ts`), which normally drops camera metadata such as GPS location. The security review must confirm this for every accepted type, including GIF.
  - Photo cleanup is per feature, with no cross-feature guard. That's why the Coven copy **copies** files.
- **Every Spaces table is owner-only** (`owner_all`), and child rows reference their Space through `(user_id, list_id)`. This stays true. Read-only sharing doesn't change any table rule (E6).
- **iPhone/iPad:** the app is locked to portrait (`native/app.json`) with no tablet layouts.

### A5. The hidden Notes editor (audited for revision 5)

**What it is:** a full writing app inside Mindspace, reachable only by the link `/notes?view=notes` (it was hidden from the tabs when Sticky Board became the default, and kept for existing links and data).
- **Three panes:** a nested tag rail (`NotesTagRail`), a note list (`NotesList`) and a rich editor (`NoteEditor`, built on Tiptap: headings, lists, checklists with nesting, links).
- **Extras:** pinned, archive and trash views, duplicate, focus mode, keyboard shortcuts.
- **Its own data:** `notes`, `note_tags` (nested tag paths), `note_tag_links`, saved through `read_notes` / `save_notes`.

**How it differs from Sticky Board:**

|  | Sticky Board (→ Sticky Notes) | Notes editor |
|---|---|---|
| Shape | Colourful cards on a board you arrange | A list of documents with one open at a time |
| Writing | Short capture, checklists, reminders | Long-form rich text |
| Tags | Flat tags with colours (`constellation_tags`) | Nested tag tree (`note_tags`) |
| Data | `constellation_cards` (+ the board layout in `notes_board`) | `notes`, `note_tags`, `note_tag_links` |
| Shared? | No: separate tables, separate stores | — |

**Data on Production (read-only, 2026-12-29):**
- **Notes editor:** 1 note, not trashed, 29 characters long, last edited 2026-11-02. No tags and no tag links.
- **Sticky Board:** 4 cards and 2 tags.

**Read:** the Notes editor is a real, working feature, but it holds one very short note and overlaps with what Sticky Notes and Spaces pages now do. **Decided (revision 6):** it stays link-only with its data kept, and isn't added to navigation. Retiring it is a later decision.

---

## B. Product architecture

| Home | Purpose |
|---|---|
| **Spaces** | Anything you build and keep: trips, home projects, gatherings, creative work, archives, self-discovery notebooks |
| **Envision → My Vision** | Life Atlas (aspirations, Life Areas, Level 10, Design My Year), Visions, Bucket List |
| **Envision → My Growth** | Intentions (week to year) and Reflections, moved from Planner |
| **Journal** | Writing and deep-dive prompts (Explorations become a guide) |
| **Planner** | Task list, scheduling board, Agenda, Future Log (name: C4) |
| **Sticky Notes** | Quick capture: random thoughts, short lists, reminders, meal ideas (today's Sticky Board) |

Links stay optional references with name snapshots (Integration Map rules). A Space page shows a Vision, an aspiration, a Journal entry or a task through a reference block, never a copy.

### B1. Three places, three jobs

|  | **Sticky Notes** | **Spaces** | **Envision** |
|---|---|---|---|
| Job | Capture quickly: random thoughts, short lists, reminders | Build and keep structured things | Shape and revisit your life's direction |
| Shape | Colourful sticky cards on a board, tags, search, filters | Folder → Space → Page → Section → blocks, cards, widgets | Guided: Life Areas, years, periods, rituals |
| Feels like | A pinboard on the fridge | A beautiful binder you design | A ritual and a mirror |
| Owns | Sticky cards and tags (`constellation_*`), board layout (`notes_board`) | `lists` and everything under it, templates, share links | Aspirations, Visions, Bucket List, Intentions, Reflections, Life Areas |
| Never does | Pages, cards with fields, widgets, sharing | Sticky notes; aspirations, period intentions or reviews (it **links** to those) | Free-form pages (it **links** to Spaces) |

**Vision boards are not Sticky Notes or Spaces.** Visions keep their own canvas in Envision. A Space can show a Vision only through a reference block.

**How they connect (all explicit, all optional):**
- **Sticky Notes and Spaces stay unconnected.** Revision 4's "move a sticky note into a Space" idea is withdrawn: no shared tables, no conversion, no shared editor.
- **Spaces → Envision:** a Space can name an aspiration (implemented); reference blocks show Visions, aspirations and My Growth pages; the Connected panel shows the links from both sides.
- **Envision → Spaces:** an aspiration's details list the Spaces that name it (Release). Intentions can reference a Space page (Release, a new reference type in the existing Intentions section).
- **Templates are where the old ideas live.** Self-discovery, Seasons (Chapters) and Manifesto are Space templates. They don't become a fourth place.

**What stops them feeling like three versions of the same feature:**
- Each has one verb: think, build, envision.
- Each has its own page shape.
- None duplicates another's records.

**One visual language, three moods:**
- **Sticky Notes** keeps today's Sticky Board look exactly.
- **Spaces** uses covers and the editorial page.
- **Envision** keeps the Atlas, the constellations and the ritual dialogs.

---

## C. Information architecture

### C1. Navigation tree

```
EVERYDAY      Daily Edit · Planner · Rituals · Journal · Wellness · Insights
LIFE          Envision · Money · Spaces · Sticky Notes · Books
WHIMSY        Astrology · Tarot · Dreams
(footer)      My Profile · Appearance · Settings          — Stream hidden

Planner       Tasks (task list + scheduling board) · Agenda (still hidden) · Future Log
Envision      My Vision: Life Atlas · Visions · Bucket List
              My Growth: Intentions · Reflections
Spaces        Library (folders · Spaces · templates · archive) → Space (Overview + pages)
Sticky Notes  The board (no tabs); the Notes editor stays reachable by its old link only
```
\* Named **Planner** (decided, C4).

**What moves in the sidebar:** only two things. Spaces is new, between Money and Sticky Notes, and Sticky Notes takes Mindspace's place. Everything else keeps today's order. Navigation ids are kept (`notes` stays Sticky Notes' id), so saved menu and bottom-bar choices carry over.

Inside Envision, the existing `MuseSectionNav` tabs are grouped under two small headings, My Vision and My Growth. The look isn't changed. The exact arrangement is shown at checkpoint V8.

**No redundant navigation:**
- Spaces appears once, as its own item.
- Intentions and Reflections appear only under My Growth.
- Inner Compass appears nowhere in navigation (it's hidden, not removed: C3).
- Old links redirect.

### C2. Navigation changes by platform

| Change | Web | iPhone / iPad |
|---|---|---|
| **Spaces item** | New destination in `lib/navigation.ts` (group Life, icon from the existing set, after Envision), route `/spaces` and `/spaces/<id>[/<page>]` | The same shared list drives the More sheet, bottom-bar choices and Navigation settings; a new `spaces` native route reuses the existing Spaces screens (`native/src/features/mindspace/Spaces*`) |
| **Mindspace → Sticky Notes** | The `notes` destination is relabelled **Sticky Notes** (same id, same `/notes` route, same icon unless you pick another at V2). The Mindspace section nav in `components/notes/Notes.tsx` is removed (a single tab needs no nav). Page title, description and empty states say Sticky Notes. `/notes?view=notes` still opens the Notes editor | The `mindspace` route keeps working and opens Sticky Notes; `MindspaceNav` is removed; labels change through the shared list. No component, store or table changes |
| **Old Spaces links** | `/notes?view=lists` → `/spaces`; `&list=<id>` → `/spaces/<id>`; done in `next.config.ts` redirects plus a client fallback (the same pattern used when Aspirations moved, #117) | `muse://mindspace/...spaces` links open the new route; the Daily Edit / Agenda Space summaries point to the new route |
| **Stream hidden (phase S, now)** | Add `stream` to `lib/module-visibility.ts`; the sidebar and More menu drop it. All 11 "Share to Stream" buttons are one component (`components/stream/ShareToStream.tsx`), so one guard hides every one. `/stream`, its settings, its data and the per-account preference all stay | Same shared list hides it from More and from bottom-bar choices. **Found while planning:** today a saved bottom bar that contains a now-hidden id fails validation (`navPrefs.ts` `valid`) and **resets the whole bar and every hidden-module choice to defaults**. The change swaps the hidden item for a default instead, keeping the rest. Phone change goes out over the air |
| **Inner Compass hidden** | Filtered out of the visible Envision tabs by a hidden-tab list (the same pattern as `lib/module-visibility.ts`), **not** deleted from `envisionTabs`; `/envision?view=inner-compass…` and every Inner Compass address **keep opening** for you to revisit (C3) | Native Envision hides its Compass tab the same way; screens and routes stay |
| **Intentions / Reflections into Envision** | `plannerTabs` keeps Tasks and Agenda; `/planner?view=intentions…` and `…reflections…` redirect to Envision, keeping period and date | Native `intentions` and `reflections` routes stay (they're already separate screens); they're listed under Envision instead of Planner |
| **iPad** | — | The expandable side navigation (phase 10) uses the same shared list and groups as the web sidebar |

Existing data:
- Stream: 1 post and its preferences stay.
- Spaces: both Spaces stay.
- Saved per-device navigation choices: they continue, with removed entries filtered out.

### C3. Inner Compass: hidden and preserved, every feature accounted for

**Decided (revision 7): hidden, not dismantled.**
- **Kept exactly as is:** every Inner Compass screen, component, stylesheet, route, library file, database table, function and record, on web and phone.
- **What "hidden" means:** it's left out of navigation and Envision's tabs, and its invitations elsewhere (below) stop showing. It's the same mechanism used for Fortune & Fun and Stream: one list, and un-hiding is removing an id from it.
- **Its addresses still open** (`/envision?view=inner-compass…`, Experience and Chapter pages), so you can revisit it at any time without a release.
- **Not rebuilt in Spaces.** You make chapters, gatherings and self-discovery pages with the general tools.
- **The Coven Experience is copied, never moved out.** After the copy, the original Experience, its modules, photos and Collection stay untouched and still open at their old address. Nothing about it is retired until you explicitly approve that, which is outside this plan.

Production on 2026-12-29:
- 0 discoveries, reflections, manifestos, exploration answers and Chapters.
- 1 Experience, 1 Collection.
- 0 Journal links, 0 Intentions "Values & qualities" sections, 0 Vision elements linked to a discovery.

| Feature | Records | Goes to | Its connections elsewhere | Data |
|---|---|---|---|---|
| My Experiences (Experience pages, modules, photos) | 1 | Hidden; the Coven is **copied** to a Space page (F) and the original stays | Journal "link to Experience", Life Atlas area counts: hidden from menus; existing links (0) keep working | Kept, unchanged |
| Experience Collections | 1 | Hidden; "Coven Meetings" stays as is | — | Kept |
| My Chapters (+ Chapter Daily Edit card) | 0 | **Nothing rebuilt.** A chapter is a page you make; "Feature this page" (Spaces' existing `show_in_daily`) puts any page on the Daily Edit | Journal "link to Chapter": hidden | Kept |
| My Inner World (discoveries, Collections facets, Evolution) | 0 | **Nothing rebuilt.** Values, strengths or beliefs are pages and cards you make with the starter library | Journal **"Save as discovery"**: hidden from Journal's menu (code kept); Intentions "Values & qualities to honor" section: no longer offered in Add (no page uses it); Vision element → discovery link: no longer offered (none exist) | Kept |
| Manifesto | 0 | **Nothing rebuilt.** A page with a quote block and the editorial look | — | Kept |
| Explorations (179 prompts) | 0 answers | **Not rebuilt now.** The prompt text stays in the code base for a possible Journal use later | — | Content kept in `content/inner-compass/` |
| Guiding words library, materials library (76), material art, cover presets | — | Reused as **starter presets and art** in the card library (D4a), not as special features | — | Kept and reused |

**Principle (revision 6):** retiring Inner Compass doesn't mean rebuilding it. There are no Self-discovery, Seasons or Manifesto features or required templates. The universal tools have to be good enough on their own, and the Coven (F) is the proof.

- **Routes:** nothing redirects. Every Inner Compass address keeps opening, including the original Coven Experience.
- **Removal of tables or code:** not part of this plan, and not planned. Any future change would be its own proposal with your explicit approval.

### C5. Intentions and Reflections, moved whole (audited)

Both move to Envision → **My Growth** exactly as they are. Life Atlas, Visions and Bucket List don't change.

**Intentions** (`components/planner/intentions/`, `lib/intentions/`; table `intention_pages`):
- **Periods:** week, month, quarter, year (Monday weeks).
- **One page per period,** made of ordered sections you can add, hide and reorder. 19 section kinds: My intention, Theme, Top priorities, Things I'm looking forward to, Aspirations I'm nurturing, Habits & rituals, Bucket List experiences, Vision board, Values & qualities (Inner Compass), Things I want to try, A promise to myself, What matters most, Milestones, Personal growth, What to simplify, Life areas to nurture, Personal vision, My own list, Notes to self.
- **Linked records** (aspirations, rituals, Bucket List dreams, tasks, Agenda events, Visions) are references with name snapshots; "turn a priority into a task" remembers the task it made.
- **A period guide** and a **prompt library** (`PeriodGuide.tsx`, `PromptLibrary.tsx`, `lib/intentions/prompts.ts`).
- **Production:** 3 pages (2 weekly, 1 monthly).

**Reflections** (`components/planner/reflections/`, `lib/reflections/`; tables `reflection_reviews`, `life_areas`, `life_ratings`):
- **Periods:** week, month, year.
- **Six layouts:** Little Moments and Weekly Favorites (week), Monthly Highlights and The Monthly Edit (month), My Year in Moments and The Yearbook (year). Switching layouts never drops content.
- **Ten module types:** Memories (dated stories with photos), Photo moments (single, pair, gallery), On repeat (songs), Books & stories, Watching, Favorites, Highlights (wins, milestones…), Guided reflection (gratitude, lessons, challenges, growth, happiness, intentions, or your own question), Freeform writing, and **Level 10 Life**. Modules have sizes (full, wide, half, third), can be hidden, and most are capped at 3 items (photos 6) for a concise page.
- **Level 10 Life:** ratings 1–10 with an optional note, per Life Area, per review period (`life_ratings`: area, period, period start/end). The 10 Life Areas (`life_areas`) are the same records Life Atlas uses.
- **Images** are private uploads or https artwork links.
- **Production:** 4 reviews, 10 Life Areas, **0 ratings** so far.
- **Checked and not found:** there are no separate "Little Moments" or "Weekly Favorites" features; those are Reflections **layouts** (above). "Little moments" elsewhere is Journal's Memories and Stream's description.

**What moving means:**
- The pages render under Envision with **My Vision** (Life Atlas · Visions · Bucket List) and **My Growth** (Intentions · Reflections) headings, using the same components.
- **No data moves.** Same tables, same rows, same ids.
- **Old links redirect** with period and date kept: `/planner?view=intentions…` and `/planner?view=reflections…` → `/envision?view=…`.
- **Everything that links in** (Daily Edit cards, Life Atlas's "Life Areas are shared with Reflections" link, Insights, notifications) is pointed at the new address; a test lists every `/planner?view=intentions|reflections` link in the code so none is missed.
- **Phone app:** the existing Intentions and Reflections screens stay; they're listed under Envision.

### C6. Level 10 Insights in Life Atlas

- **Where:** a small "Level 10 Insights" pill beside Life Atlas's year filters, in the same style as the filters. Nothing is added above the aspiration cards; the constellation header, aspirations and filters are unchanged.
- **What the pill shows:** the latest average and a tiny trend (for example "7.2 ↑"), or "Rate your areas" when there are no ratings yet, which opens Reflections.
- **What it opens:** a Muse modal (the existing modal pattern) with:
  - weekly ratings as a line per area over the chosen year;
  - monthly averages;
  - a year-to-date trend;
  - a breakdown by Life Area, using each area's colour from Life Atlas;
  - the note you wrote with any rating.
- **One rating system:** it reads `life_ratings` and `life_areas` only. Ratings are still entered in Reflections; the modal links there ("Rate this week").
- **Honest gap:** with 0 ratings on Production today, the view starts empty. Its empty state invites the first rating rather than showing a blank chart.
- **When:** phase 8, with the Envision move.

### C4. Planner or Tasks?

**What remains after Intentions and Reflections leave:**
- **Tasks:** the running task list and the week scheduling board (46 tasks on Production).
- **Agenda:** Day, Week and Month views of tasks and events, the Muse event editor, Google Calendar events (128 cached) and Muse Marks. Hidden from the tabs since Nov 30, but `/planner?view=agenda` still opens it, and Daily Edit uses the same events.
- **Future Log:** the Year view inside Agenda (0 entries), and its own screen on iPhone (`/futurelog`).

**"Tasks" is accurate for what you see today.** With Agenda hidden, the only visible tab is the task list and its scheduling board.

**"Tasks" becomes too narrow** if Agenda or the Future Log come back. Those are calendars and events, not tasks, and calling the destination Tasks would hide them behind the wrong word.

**Decided (revision 6): keep "Planner".** It covers scheduling, events and the Future Log as well as tasks, and the inner tab is already called Tasks. Choose "Tasks" only if Agenda and the Future Log are meant to stay hidden for good.

**Either way:**
- The id `planner` and the routes `/planner…` stay, so links and saved menus keep working.
- Renaming is a one-word label change in the shared list, on web and phone together.

---

## D. Spaces 2.0 specification

### D1. Structure

**Folder → Space → Page → Subpage (→ Subpage…) → Section → (Block | Card | Widget)**

- **Folders:** optional, up to 3 levels.
- **Pages:** title, cover, icon, paint, optional date. Any page can hold subpages (D1a).
- **Existing Spaces** become Spaces with one main page made of their current sections. No data is rewritten.

### D1a. Pages and subpages

**Example: Portugal**
```
Portugal (Space)
├─ Overview
├─ Itinerary
│  ├─ Lisbon
│  ├─ Sintra
│  └─ Porto
├─ Flights & Hotels
├─ Packing
└─ Memories
```

**A subpage is a page.** It is the same record with a parent, so it has every capability of a top-level page: cover, icon, paint, date, sections, blocks, custom cards, widgets, mirrors, references, page templates and its own share setting. There is no separate "subpage" feature to build or keep in step.

**The page tree:**
- **Web and iPad:** a collapsible tree beside the page (in the Space's side panel), with expand/collapse arrows per page and the current page highlighted.
- **Moving:** drag a page onto another page to nest it, between pages to reorder, or out to the left edge to lift it up a level. A **Move to…** menu does the same without dragging (needed for keyboard, screen readers and iPhone), and can move a page, with its subpages, to another Space.
- **iPhone:** the tree is a drill-in list (tap a page with subpages to see them, the same pattern as Settings), plus **Move to…**. No dragging into deep trees on a small screen.
- **Adding:** "+ Subpage" on any page, and "Add page here" in the tree.

**Finding your way back:**
- **Breadcrumbs** at the top of every page: Folder › Space › Itinerary › Lisbon. Each crumb is a link; long trails collapse the middle into "…" with a menu.
- **A parent's page shows its subpages** as a row of small cover cards above its sections (can be hidden per page), so Itinerary reads as a hub for Lisbon, Sintra and Porto.
- **Back** returns to the parent on iPhone; on the web the browser Back works because every page has its own address: `/spaces/<space>/<page>`.

**How subpages behave with everything else:**
- **Widgets** gain a scope: *this page*, *this page and its subpages*, or *the whole Space*. Itinerary on the Itinerary page can gather the cards on Lisbon, Sintra and Porto.
- **Mirrors** work across any pages in the same Space, at any depth.
- **Templates:** a page template can include its subpages (a "Trip leg" template with Stay, Day plan and Places), and a Space template keeps its whole tree.
- **Duplicate** offers "with subpages" (default) or "this page only".
- **Archive** a page archives its subpages with it, and restoring brings them back together. Nothing is deleted.
- **Sharing:** a page link offers "include subpages" (on by default). *Not in shared link* on a parent hides its whole branch. A shared subpage never reveals the titles of hidden siblings or parents; viewers' breadcrumbs start at the shared page.
- **Search** results show the breadcrumb so same-named pages (two "Day 1"s) are told apart.

**Nesting depth (recommendation):**
- **The data has no structural limit.** Pages point to a parent, so depth isn't baked into the tables, the share filter or the components.
- **A guardrail of 5 page levels below a Space** (Itinerary › Portugal north › Porto › Day 2 › Food is 5). It's one setting, checked in the move/create database functions and the shared logic, so it can be raised later without a migration.
- **Why a guardrail at all:** past about 5 levels the iPhone drill-in and breadcrumbs stop being usable, indented trees get too narrow on iPad portrait, and every tree operation (move, archive, share, widget scope) has more ways to go wrong. Real examples (trips, renovations, gatherings) need 2–3.
- **Cycles are impossible:** a page can't be moved into its own subpages; the move function checks the whole branch before saving.

### D2. Content kinds

| Kind | Stored as | Release |
|---|---|---|
| **Blocks:** writing (headings, lists, tables), checklist, photos with gallery layouts, link, heading, divider, quote/mantra, callout, numbered list, pair list | `list_blocks` (existing kinds + new) | Release |
| **Cards:** structured records from the card builder | `list_blocks` kind `card` (existing) | Release |
| **Mirror:** the same card shown on another page of the same Space, live | `list_blocks` kind `mirror` | Release |
| **Reference:** a live preview of something outside the Space (another Space's page, a Journal entry, an aspiration, a task, a Vision, a Bucket List dream); id + name snapshot | `list_blocks` kind `reference` | Release |
| **Widget:** a saved view over the Space's cards, including the **data table** (D6) | `list_blocks` kind `widget` | Release |

### D3. One source of truth

- **A card is one row.**
  - Mirrors place it on other pages of the same Space.
  - Widgets compute their views from cards and store only their settings and any order you set by hand.
  - Editing a card anywhere edits the one row.
- **Field roles** connect cards to widgets: `date`, `start`, `end`, `time`, `cost`, `status`, `rating`, `progress`, `person`, `location`, `file`. Widgets ask for roles, never preset names.
- **"All cards" view.** A Space can list every card it holds, including cards not placed on any page.
- **Moving a card** to another Space turns its mirrors in the old Space into references.

### D4. The card builder (flagship)

One builder makes every card and card template. Presets (flight, stay, place, shopping, gift, measurement, reservation, plus new ones) only pre-fill it.

**Builder layout** (desktop/iPad: side by side; iPhone: tabs):
- **Fields:** add, rename, reorder (drag or ↑/↓), remove. Each field has:
  - type and role;
  - width in the detail view (half/full);
  - a visibility toggle per view;
  - a **Sensitive** toggle (kept out of shared links, see E6).
- **Look:**
  - Icon (the gradient-tile set, expanded) and colour/paint for the background, border and icon tile.
  - Look preset (minimal, callout, outline, gradient, editorial).
  - Title style; an optional image.
- **Views:** what each view shows:
  - **Compact:** a one-line row with up to 3 chosen fields.
  - **Expanded:** the card in a page, with the preview fields, the aside field and the image.
  - **Detail:** every field, opened as a sheet or panel.

  The three map onto today's row / collapsible / full displays, so existing cards keep their look.
- **Live preview** of the card in all three views as you build, in your current theme.
- **Save as template** / **Update template**. Cards made from a template keep a reference with a name snapshot. They never change when the template changes, though you may choose to apply template changes to cards you select.

**Field types:**

| Type | Status |
|---|---|
| Text, long text, date, time, number, money, link, choice, checkbox | Implemented |
| **Rating** (1–5 stars), **status** (choice with colours), **location** (name, address, optional coordinates; no map), **file** (attachment), **person** (a name), **image**, **list** (lines) | Release |
| Conditional fields, formulas, relations between cards | Later |

**Card reading shapes:** today's shapes stay (route, stay moons, place, item, measurement, event). A shape is a **display option any card can pick** in the builder, never tied to one card type. New shapes:
- **Guiding word:** a dictionary-style entry.
- **Symbol:** image beside its meaning.
- **Material / meaningful object:** drawn art, category colour, meaning. The 76-entry library comes from Inner Compass.
- **Ceremony:** a programme.
- **Activity:** time, title and place.

A custom card reads as the labelled-details shape unless the builder assigns a shape.

**Widget integration:** the builder shows which widgets a card can feed. For example, "Has a date → appears in Itinerary, Calendar, Timeline" or "Has a cost → appears in Budget". Roles are assigned automatically from type where obvious and can be changed.

### D4a. The starter-card library (Release, phase 3)

**What exists today:** 9 presets in `lib/lists/blocks.ts` (Flight, Transportation, Accommodation, Place, Reservation, Shopping item, Gift idea, Measurement, Custom card), each "starting fields only", an icon and a reading shape. Users can already save their own card templates (`list_card_templates`).

**What's added:** about 50 presets, all plain data in one catalogue (a preset = name, category, icon, colour, look, fields with types and roles, views, optional shape). No preset has its own code path; adding one is adding a catalogue entry.

| Category | Starter cards |
|---|---|
| **Travel (10)** | Flight ✓, Train/bus/ferry (Transportation ✓), Accommodation ✓, Reservation ✓, Activity, Place to visit (Place ✓), Restaurant, Car rental, Day plan, Travel document |
| **Home & Life (8)** | Room, Measurement ✓, Shopping item ✓, Paint & materials, Contractor or service, Appliance & warranty, Plant care, Recipe |
| **Personal Growth (7)** | Guiding word, Value, Affirmation, Habit to try, Lesson learned, Book insight, Quote |
| **Planning (7)** | Milestone, Goal, Decision, Deadline, Event, Checklist card, Pros & cons |
| **Creative (6)** | Inspiration, Idea, Draft or piece, Mood & palette, Reference link, Collection item |
| **Money (5)** | Budget line, Expense, Quote or estimate, Subscription, Savings goal |
| **People & Gatherings (7)** | Person, Gift idea ✓, Guest, Gathering, Symbol, Meaningful object (material), Ceremony or ritual step |
| **Essentials (6)** | Note card, Key details (Custom ✓), Contact, Link card, Memory, Wi-Fi & codes |

✓ = exists today, kept with its fields unchanged so existing cards look the same. **56 in total.** The list is a starting point to refine on Staging.

**The card picker:**
- Opens from "+ Card" (and "/card").
- **Left:** categories, plus **Favourites**, **My cards** (your saved presets) and **Recent**. **Top:** search across names, fields and descriptions.
- **Grid:** each preset as a small live preview in your theme, with its gradient-tile icon. Hover or select shows a larger preview of compact and detail views.
- **Insert** places it; **Customise first** opens it in the builder; a ☆ favourites it. **Duplicate** and **Save as my card** live on any card.
- Keyboard: arrows to move, Enter to insert. iPhone: a bottom sheet with category chips and search.
- Fast: the catalogue is static data bundled with the app, so the picker opens without loading anything.

**Data:** built-in presets live in code (`lib/lists/presets.ts`), versioned; your own presets and favourites are rows (`list_card_templates`, plus a small `favourite` flag). Inserting a preset copies its configuration into the card, so later catalogue edits never change existing cards.

### D4b. What a card can hold

**Audit of today's editor:**

| Capability | Today | Gap |
|---|---|---|
| Structured fields | 9 types (text, long text, date, time, number, money, link, choice, checkbox), half/full width, max 24 | More types (below) |
| One image per card | Yes | Galleries |
| Rich text | **Only in note blocks** (Tiptap: headings, bullet/numbered lists, checklists, quotes, dividers, links, **tables with row/column editing**) | Not inside cards; card long-text is plain |
| Tables | **In note blocks** (insert, add/remove rows and columns, header row). A Space's checklist can also show as a table with custom columns (`tableView`, `list_fields`) | Not inside cards |
| Several content parts in one card | No: fields + one image | Card **body parts** |
| Compact → detail | Yes: row / collapsible / full display (same record) | Per-view field choice (D4) |
| Attachments | No | Files (E3) |

**The model:** a card is **header + fields + body**.
- **Header:** title, icon, image or cover, aside field.
- **Fields:** the structured data (feed widgets through roles, D3).
- **Body:** an ordered list of **parts**, each one of: rich text (the same Tiptap document as note blocks, so headings, lists, checklists, quotes, dividers and links come for free), **table**, gallery, attachment list, checklist, divider. Parts can be half or full width inside the detail view, and reordered.

**Tables inside cards:**
- Same editing as note-block tables (it's the same editor extension): rows, columns, header row, basic cell text.
- Limits that keep it a table, not a spreadsheet: up to 20 columns and 200 rows, text cells, no formulas, no sorting inside a card.
- Shown in the detail view; the compact view can show "Table · 12 rows".

**Data tables are different** (a widget, D6): they show **many cards** as rows, one column per field, with sorting and filtering. Editing a cell edits that card's field. They never hold their own data.

**More field types (Release):** rating, status (coloured choice), tags, location, measurement (value + unit), duration, percentage/progress, person, email, phone, file, image, list of lines.

**Possibly overlooked, recommended:**
- **Toggle / disclosure** part (hide long detail behind a heading).
- **Embed** of a video or music link as a rich preview (no provider accounts).
- **Countdown** or **date range** fields that read nicely ("in 12 days", "3 nights").
- **Contact** fields that tap to call or email on phones.
- **Later:** a **code/snippet** part, a **drawing or sketch** part, and **audio notes**.

**Keeping it approachable:** a new card shows fields only; "+ Add to card" offers body parts. The builder never shows field options until you open a field.

### D4c. Editing tables on iPhone (temporary limitation + planned editor)

**Temporary limitation (documented):** from the iPhone release (phase 9) until phase 9b, tables inside cards and note blocks are **read-only on iPhone**. They render fully (scroll sideways, header row kept visible), and an **Edit table** button explains "Table editing on iPhone is coming; edit on the web or iPad for now". Nothing is lost or reformatted by opening a table on iPhone. Web editing is unaffected.

**Planned native editor (phase 9b):** tapping **Edit table** opens a full-screen table editor.
- **The grid:** scrolls both ways, with the header row and first column pinned, cells at a comfortable minimum width (about 120 pt), and a light zebra tint from the theme.
- **Editing a cell:** tap a cell to select it (theme-coloured ring); tap again, or start typing, to edit it in an **edit bar above the keyboard** that shows the full cell text. The bar has ← → ↑ ↓ to move between cells and **Next**, which moves right and wraps to the next row, so a whole row can be filled without leaving the keyboard.
- **Rows and columns:** a **+ row** bar at the bottom and a **+ column** bar at the right edge. Tapping a row number or column header opens a menu: insert above/below or left/right, move, duplicate, clear, delete (delete asks to confirm when the row or column has content).
- **Reordering:** long-press a row number or column header and drag.
- **Landscape:** the editor rotates to landscape for wide tables, even while the rest of the iPhone app stays portrait.
- **Done** saves and returns to the card. Edits save as you go, like the rest of Muse, and undo works while the editor is open.
- **Same data:** it edits the same Tiptap table document the web uses, so web and phone never diverge.

**Why full-screen:** inline editing of a wide table inside a card on a 390 pt screen fights the page scroll and the keyboard. A dedicated editor gives the grid the whole screen and keeps the card page calm.

### D5. Overview pages

- **Any page can be marked as the Space's Overview.** It's an ordinary page: same sections, blocks, cards, mirrors and widgets.
- It opens first, its cover becomes the Space's library cover, and the page list shows it pinned at the top.
- Templates can include one, such as a trip overview with countdown, flights and stays mirrors, budget and progress.
- Spaces without an Overview open on their first page, as today.
- Dashboards use the existing section columns (up to 3) and full/half width, keeping the equal-height, no-gaps rules.

### D6. Widgets (release)

| Widget | Reads | Notes |
|---|---|---|
| Itinerary | date / start / end / time | Day columns or a day list; manual order per day; "Unscheduled" tray |
| Timeline | same | Generalises today's trip timeline |
| Calendar (month/week) | same | Moving a card to a day changes its date (one row) |
| Budget | cost (+ status) | Totals by template, tag or page; one currency; never creates Money transactions |
| Progress | checklists, status, progress | `MuseProgressRing` |
| Collection view | cards filtered by template/tag/page | Gallery or list of the same cards |
| **Data table** | cards filtered by template/tag/page | One row per card, one column per field; sort, filter, hide columns; editing a cell edits the card. Distinct from tables inside cards (D4b) |
| Countdown | a date | Exists in the hero; becomes placeable |

Later: board by status, map (deferred, D7).

### D7. Locations and maps

- **Release:**
  - The **location** field is plain structured data: `{ name, address, lat?, lng? }`, provider-independent.
  - Coordinates are optional and never looked up automatically.
  - Addresses show as text you can copy.
- **Deferred entirely:** map widgets, embedded maps, map providers, geocoding, routing and travel times.
- **Allowed now: "Open in Maps."** An address shows a plain link that opens it in Apple Maps (iPhone/iPad/Mac) or Google Maps (elsewhere). It's an ordinary link with the address as text: no provider account, no API key, no embedded map. On shared links it's hidden with the location unless you share that field.
- **Later:** maps get designed once real cards exist, including Apple Maps on iPhone/iPad before the web.

### D8. One toolset, many uses

| Use | Blocks | Cards (presets or your own) | Widgets |
|---|---|---|---|
| Travel | writing, checklists (packing), gallery (memories), references to Journal | flight, transit, stay, reservation, place, activity, with attachments | itinerary, calendar, timeline, budget, countdown |
| Home renovation | writing, moodboard gallery, checklists | shopping item, measurement, contractor, quote | budget, progress, collection by room or status |
| Vision and manifestation | quote, gallery; reference to a Vision or aspirations | affirmation, evidence | timeline, progress |
| Personal growth | numbered list, pair list; reference to My Growth | guiding word, value | timeline, collection |
| Coven gatherings | writing, numbered list, gallery | guiding word, symbol, material, ceremony | collection (all materials), timeline, calendar |
| Event planning | checklists, writing | vendor, guest, reservation, shopping item | budget, calendar, countdown, progress |
| Creative project | writing, gallery, checklists | draft, inspiration reference | timeline, progress |
| Collections / archives | gallery, writing | item (year, where found, value, rating) | collection gallery/table, timeline |

### D9. Sample templates

1. **Trip ("Portugal")**
   - *Overview* (countdown, flight and stay mirrors, budget and progress widgets).
   - *Itinerary* (itinerary and calendar widgets).
   - *Flights & stays* (the cards' home, with attachments).
   - *Places* (place cards; collection gallery).
   - *Budget*, *Packing*, *Memories*.

   The stay card lives once on *Flights & stays* and appears in the Overview, the Itinerary and the Budget.
2. **Home project ("Apartment Glow Up")**
   - *Overview* (progress, budget, moodboard).
   - A page per room (vision, measurement and shopping cards, checklist, a Planner task reference).
   - *Shopping* (a collection table of every shopping card).
   - *Inspiration*, *Budget*.

   Today's Space keeps its sections as the main page.
3. **Gathering ("The Coven")**
   - *November — Friday the 13th* (the migrated Experience, the first page).
   - Future gatherings as pages, or as subpages under a page such as *2027*, made by duplicating a gathering page or from a page template you save.
   - Optional pages you add if you want them: an Overview, *Shared Intentions*, *Rituals & Memories* (a collection of every material and symbol across gatherings, the same cards).
4. **Creative project**
   - *Overview* (status board, progress).
   - *Drafts* (draft cards).
   - *Research*, *Notes*.

### D10. Reuse

| Reusable | Status |
|---|---|
| Card template | Implemented (`list_card_templates`), gains roles, views and sensitivity |
| Block template (a styled quote, a configured widget) | Release |
| Section template | Release |
| Page template (e.g. Gathering) | Release |
| Whole Space template | Implemented (`lists.is_template`) |

Templates are copied when used, never live-linked. Moving changes a row's place; duplicating makes an independent copy; mirrors and references reuse without copying.

**Links to the rest of Muse:**
- Reference blocks, and record-to-record links in `muse_links`.
- A Connected panel on aspirations, Journal entries and pages.
- **Already implemented:** Space → aspiration, and checklist item → Planner task.

There's no database builder: a "database" is the cards of one template seen through a collection widget.

### D11. Approachable editing

- Pages open as reading; **Edit** turns editing on.
- One "+" opens the Add palette: Write · Lists · Media · Cards · Views · Connect. "/" opens it from the keyboard.
- Widgets arrive working, with defaults.
- New pages start from Blank or a template preview.

---

## E. Data model (additive only)

### E1. Structure

| Change | Purpose |
|---|---|
| `space_folders` (id, user_id, parent_id, title, icon, paint, position, pinned, archived_at, revision, timestamps; depth ≤ 3) | Folders |
| `lists.folder_id` (nullable); `lists.overview_page_id` (nullable) | Space in a folder; its Overview |
| `space_pages` (id, user_id, list_id, parent_id, title, icon, cover, paint, page_date, position, archived_at, `origin` jsonb, revision, timestamps) | Pages at any depth: `parent_id` points to another page **of the same Space** (composite key `(user_id, list_id, parent_id)`); `position` orders siblings; null parent = top level |
| `move_space_page(page, new_parent, new_position, new_list?)` database function | One transaction: cycle check over the branch, depth guardrail (D1a), re-numbering of siblings, moving a whole branch between Spaces (with its sections, blocks and files' references); mirrors that would point across Spaces become "Not available here" rather than breaking |
| `list_sections.page_id` (nullable; null = main page) | Sections on pages; no backfill; older apps keep working |

### E2. Blocks, cards, widgets

- **`list_blocks.kind`** check and `valid_list_block` gain `quote`, `callout`, `lines`, `pair`, `mirror`, `reference` and `widget`, in one migration.
- **Card fields** gain `role`, `sensitive`, per-view visibility, and the release field types. Card `data` gains `views` (compact, expanded and detail field lists); `display` stays for compatibility.
- **`location`** is `{ name, address, lat?, lng? }`, with no provider ids.
- **`widget`** is `{ type, source: { scope, templates?, tags?, pages?, from?, to? }, layout, order? }`. It holds no values.
- **`mirror`** is `{ blockId }`, same Space only (validator + trigger).
- **`reference`** is `{ kind, id, label, date? }`.

### E3. Templates, links, search, attachments

- `space_templates` (scope `block` | `section` | `page`, name, category, icon, payload ≤ 400 KB).
- `muse_links` (from/to kind + id, label snapshot; unique per pair).
- `search_spaces(query)`: one database function over titles and block text (generated `tsvector`).
- **New private bucket `space-files`** for attachments:
  - Path `<owner>/<list_id>/<block_id>/<file>`; 25 MB per file (decided).
  - Clean-up is done by a database function that checks every reference.

### E4. Shared platform logic

- `lib/lists/commands.ts` (actions → row changes) and `lib/lists/widgets.ts` (widget views computed from cards), used by the web and native.
- Multi-row operations are transactional database functions: move page, apply template, Coven copy, create and revoke share links.

### E5. Read-only data source (needed for sharing, useful everywhere)

- Spaces display components get their data from a **Space data context**: either the live store (owner) or a **read-only snapshot** (shared link).
- In read-only mode, editing controls don't render and store actions aren't reachable.
- This is a refactor of the existing components, not a second set of components, so a shared page looks exactly like the owner's page.

### E6. Read-only URL sharing (Release, behind a security review)

**What you can do:**
- **Share** a Space or a single page.
- **Choose which pages are included** (Space link: all pages except those marked *Not in shared link*; page link: that page, with its subpages unless you turn that off).
- **Copy the link**, and **turn it off** at any time. Turning it back on makes a **new** link; old links never come back.
- **See** when the link was made and last opened, visible only to you (decided).

**What a viewer can do (no account needed):**
- Browse the permitted pages, with the full Muse look: covers, theme, Aura background, cards, images, sections, widgets.
- Expand cards, open photos in the lightbox, switch widget views (calendar month, itinerary day) and use the page list.
- Nothing that edits. Nothing that reaches anything outside the share.

**How it works:**
1. **The link holds a random 256-bit token.** The database stores only its SHA-256 hash, in `space_share_links` (id, user_id, list_id, page_id null, include_subpages, theme, created_at, revoked_at, last_viewed_at). The table is owner-only, and creating or revoking goes through database functions.
2. **The public route** (e.g. `/s/<token>`) is server-rendered by Muse:
   - It looks up the hash with the server's service role, **on the server only**.
   - It loads only the shared Space or page and runs the **share filter**.
   - It renders the shared components in read-only mode.
3. **No anonymous database access, ever.** No Supabase client or anonymous key is used on the public page, and no RLS policy changes.
4. **The share filter** (`lib/lists/share.ts`) is a pure function, heavily tested, and **deny by default**. It keeps only:
   - **pages** in the share;
   - **blocks, cards and widgets** on those pages;
   - **mirrors** whose card's home page is also shared (otherwise "Not shared");
   - **widget results** computed **only from cards on shared pages**;
   - **card fields** not marked Sensitive;
   - **attachments** only if you opted that file in (off by default);
   - **references** only with words you approved (below); a live preview of a private record is never sent;
   - **checklist items** with their Planner links removed.

   Internal ids are stripped or renamed, and `user_id` never leaves the server.
5. **Private references.**
   - Turning sharing on starts a short **share review** that lists every reference to private parts of Muse (Journal, Envision, Planner, Mood…) on the included pages. For each one you choose **show these words** (you see and edit exactly what viewers will see), **hide**, or **remove**.
   - A reference added later to a shared page stays hidden until you approve it.
   - This is Stream's "author-approved snapshot" model.
6. **Sensitive fields:**
   - Some fields are Sensitive by default: confirmation numbers, seat, door codes, anything role `cost` (decided, row 22), and any field you flag.
   - Sensitive values never reach the viewer's browser.
7. **Photos:**
   - The server issues **short-lived signed links** (about an hour) only for images on included blocks.
   - Image metadata is confirmed stripped (A4).
   - No storage rule changes.
8. **Headers:**
   - `X-Robots-Tag: noindex, nofollow`, so search engines don't index it.
   - `Referrer-Policy: no-referrer`, so the token doesn't leak through outbound links.
   - `Cache-Control: no-store`, so turning sharing off takes effect immediately.
   - A strict content security policy.
   - Outbound links get `rel="noopener noreferrer"`.
9. **Rendering safety:**
   - Only the filtered snapshot is passed to client components, never raw rows. In Next.js, props sent to client components appear in the page source.
   - Tests check the **delivered HTML and data payload** for anything hidden.
10. **Sign-in:** the public route is added to `proxy.ts`'s public paths without weakening the signed-in app.
11. **Live content (decided):** the shared view shows the current approved content, filtered on every request. New pages, private references and Sensitive fields are hidden until you include them.
12. **Theme (decided):** when creating a link you pick its theme, defaulting to your current theme. It's stored on the link (`space_share_links.theme`), so changing your own theme later doesn't change the shared page.
13. **Hidden by default (decided):** costs and budgets (role `cost` and the Budget widget), Sensitive fields, attachments, locations' exact addresses if you mark them Sensitive, and every private reference. Each can be shared deliberately, per link.

**Security and privacy review (a gate before Staging):**
- **Threat model:** token guessing, hidden pages leaking through mirrors and widgets, sensitive fields in the data payload, private references, photo-link reuse, caching after revocation, search indexing, Referer leaks, and the sign-in proxy.
- **Tests:**
  - Unit tests of the share filter against adversarial Space fixtures.
  - End-to-end tests of revoke → 404, hidden page → absent from HTML and data payload, Sensitive field → absent.
  - A header check.
- **Manual review** of the diff by a fresh reviewer, then her acceptance on Staging with a real Space.

**Collaboration later (not built):**
- Today's owner-only rules and `(user_id, list_id)` keys stay.
- If editors are ever added: `space_members`, membership-checked rules through security-definer functions, rows keeping the owner's `user_id` plus `created_by`, and membership-checked photo links.
- Read-only links don't need any of that, and nothing in this release blocks it.

---

## F. Coven migration (the acceptance test)

**The test:** the universal builder alone must be able to recreate the Coven Experience's content and visual richness: text, intentions, guiding word, symbol with its image, 8 materials with their art, the photo and the half-width layout. If something can't be built with the general tools, the tools are improved; no Coven-only feature is added. The move happens only after phases 3–4 are approved, and the original stays until you've verified the result.

### F1. What exists (read-only on Production)

- **Experience** `3cd7313e-6407-463f-9ece-86aad93fa5aa`:
  - "Manifesting on Friday the 13th", 2026-11-13.
  - Aurora cover, 1 photo.
  - Blank description, location, people, theme and tags; no event.
- **Collection** "Coven Meetings" (chronological).
- **Modules**, all half width:
  - Intentions (3 lines).
  - Notes (rich text ≈2.3 KB).
  - Guiding words (1: word, definition, why, feel, symbolism).
  - Symbols & sigils (1: title, image, meaning, created, method, word).
  - Materials (8: name, library key, category, quantity, meaning).
- **Links to it:** none.
- **To verify at run time:** the words themselves, that the images open, and which materials they are.

### F2. Target

- **Space "The Coven",** no folder. Its first page is **"November — Friday the 13th"**: dated 2026-11-13, Aurora cover (the Experience's existing cover paint), reusing the Experience id. No Overview unless you add one.
- **Modules become:**
  - Intentions → numbered list.
  - Notes → note (same document).
  - Guiding word → a card from the **Guiding word** starter preset.
  - Symbol → a card from the **Symbol** preset, with its image (copied).
  - 8 materials → 8 cards from the **Meaningful object** preset, in tile view, with drawn art.
  - Photo → **a photo block in the page** (decided). Making it a cover is your later choice.
- **Layout:** half widths preserved, same reading order.
- **Formatting:** the note's headings, lists and emphasis kept exactly.
- **History:** the date, the "Coven Meetings" collection name and the Experience's creation time are kept in the page's `origin` record, so nothing historical is lost.

### F3. How

1. An explicit **"Copy into a Space…"** action runs one transactional function. It only reads the Experience; it never writes to it.
2. It's **idempotent:** a page with that origin opens instead of being made again.
3. **Files are copied** to new paths.
4. The Experience, its modules, its photos and its Collection stay **unchanged and reachable**. Nothing about them changes until you explicitly approve it.
5. Staging rehearsal first, on a Staging copy with the same structure.

### F4. Checks and rollback

- **Backup:** Production backup of the `inner_*` tables and a Storage list (needs the database password).
- **Checks:**
  - Item counts match (3 / 1 / 1 / 8).
  - The note text is identical.
  - The images open.
  - A **side-by-side screenshot** for your approval.
- **Rollback:** delete that batch's new rows and copied files. The original was never touched.

---

## G. Visual direction

**Reference:** the production web: Aura backgrounds, gradients, borders, editorial typography, gradient-tile icons, layouts, themes and customisation. Nothing is redesigned or simplified.

New parts adopt existing patterns:
- **Pages:** the `SpaceHero` header scaled for pages; serif titles; date chip; the cover gradient behind the header.
- **Library:** covers on a shelf, folders as stacked covers, sky scenes.
- **Cards:** today's shapes, looks and paints. The builder's preview uses the same components as the page.
- **Widgets:**
  - **Itinerary:** day columns of cards under date tiles.
  - **Budget:** the Money panel's gradient ring and ribbon.
  - **Timeline:** constellation line.
  - **Calendar:** the month grid and today ring.
- **Shared pages:** identical components in read-only mode, in the theme you chose for that link, with no footer (decided).
- **Motion:** gentle, reduced-motion aware; sparkles as accents only.

Each phase has a **visual checkpoint** (section I): screenshots on Staging at your widths (desktop, iPad 1366×1024, iPhone), in your themes (including Nightbloom), compared against the current pages.

---

## H. Platforms

| Layer | Shared | Per platform |
|---|---|---|
| Data, database functions, storage | Same Supabase tables | — |
| Logic | `lib/lists/*`, `commands.ts`, `widgets.ts`, `share.ts`, templates, the Coven mapping | — |
| Presentation | Tokens, glyphs, reading rules | Web components (reference); native components ported from the web's CSS |

- **Web:**
  - Spaces 2.0 inside today's layouts.
  - Shared links are web pages, so they work on any device's browser.
- **iPad:** a separate project after Spaces 2.0 (H1). Until then, the iPhone Spaces screens run on iPad as today.
- **iPhone:** today's visual identity; page tabs under the cover; a bottom-sheet Add palette; compact widgets; the card builder as tabs (Fields · Look · Views · Preview).
- **Sharing from the app:** creating and revoking links works on iPhone/iPad. Viewing a shared link always opens the web page.

### H1. iPad: the next project (planned here, built after Spaces 2.0)

**Today (audited, `feat/native-reading-surfaces`):**
- `app.json` sets `"orientation": "portrait"` with `"supportsTablet": true`. So the app installs on iPad but is **locked to portrait**.
- There is **no iPad-specific layout**: screens size themselves by window width, and the iPhone navigation (bottom bar + More) is used on iPad.
- A few screens measure the window width (Sticky Board, Spaces forms, Intentions, Reflections, Planner day, Tarot), which is the seam iPad layouts build on.

**Required native work:**
- **Landscape needs a new App Store/TestFlight build.** Orientation is part of the app binary, so it can't go over the air. The project starts by shipping that build with the iPad layouts behind it, so landscape never appears before the screens are ready for it.
- **A collapsible desktop-style sidebar** in portrait and landscape, from the same shared destination list and groups as the web sidebar, replacing the bottom bar on iPad.
- **The web's layouts:** each screen ported from the web's CSS at the web's breakpoints (the iPad's 1024 and 1366 widths fall in the web's tablet and desktop ranges), with the web's density, gradients, typography, borders and card treatments.

**How it's checked:** page-by-page screenshots of the iPad app beside the real web pages at the same widths, in portrait and landscape, in your themes; any visible difference is a defect.

**Rough order:** shell (sidebar, orientation build) → Daily Edit, Planner, Journal → Spaces 2.0 → Envision, Money, Books → the rest. Sized separately when the project starts.

---

## I. Build plan with visual checkpoints

Spaces 2.0 runs phases 0–9b; iPad follows as its own project. Each phase:
1. Builds on a feature branch.
2. Goes to **Staging** (the usual URL) with the deployed commit reported.
3. Ends at a **checkpoint** where you review screenshots and the real Staging experience.
4. Moves on only after your OK.

Production releases happen at the marked points, with your approval. Migrations go to Staging first, and to Production only with your explicit approval.

| # | Phase | Contents | Visual checkpoint | Size |
|---|---|---|---|---|
| S | **Hide Stream (separate, now)** | `stream` in `lib/module-visibility.ts`; one guard in `ShareToStream`; native bottom-bar fix (C2). No data, tables or Stream code removed. **On Staging 2026-12-29** | **VS:** your review on Staging; then Production and the phone update only on your explicit OK | S |
| 0 | **Design preview** | Static mock pages built from real components and real CSS: Coven page, Portugal Overview + Itinerary, Glow Up shopping collection, card builder, a shared-link page. No data changes | **V0:** approve the look before any build | S–M |
| 1 | **Foundation (data)** | Folders, pages, `page_id`, Overview, block kinds, field roles/sensitivity/views, templates table, `space-files`, search, shared commands, Space data context (E5). Staging migrations | **V1:** existing Spaces look **unchanged** (before/after screenshots of both real Spaces) | L |
| 2 | **Pages, folders, Overview, library + navigation** | Library with folders and covers, **page tree with subpages** (create, reorder, nest, lift, Move to…, across Spaces), breadcrumbs, subpage cards on parent pages, Overview pages, duplicate and archive with subpages. **Navigation:** Spaces sidebar item (web) and native route; Mindspace renamed Sticky Notes with no section tabs; old Spaces links redirect; Life: Envision · Money · Spaces · Sticky Notes · Books | **V2:** sidebar and More menu on desktop, iPad and iPhone widths; Sticky Notes looks and works exactly as Sticky Board did; library; the Portugal tree (Itinerary › Lisbon, Sintra, Porto) built, reordered and re-nested by drag and by Move to…; breadcrumbs at depth 3; an Overview; every old `/notes?view=lists…` link lands correctly | L |
| 3a | **Universal card builder and views** | The builder with live preview; all release field types and roles; compact / expanded / detail views and per-view field choice; icons, colours, looks, shapes; Sensitive toggle; save/update template | **V3a:** a card built from scratch, seen in all three views on desktop, iPad and iPhone widths; your two real Spaces' existing cards unchanged | L |
| 3b | **Mixed card content** | Card body parts: rich text, editable tables, galleries, attachments (`space-files`), checklists, dividers, toggles; ordering and half/full widths inside the detail view | **V3b:** one card holding every part; a table edited on desktop and iPad; attachments opened; the compact view summarising it | L |
| 3c | **Starter-card picker + catalogue, batch 1** | The picker (categories, search, Favourites, My cards, Recent, previews, insert / customise first / duplicate / save as my card) and **batch 1: about 30 presets**: the 9 existing plus at least 2–3 in every category (D4a) | **V3c:** browse, search, preview and insert from every category; a favourited and a saved preset; batch 2 (the remaining ~26) added during testing from what you use | M |
| 3d | **The Coven, rebuilt by hand** | No new code planned: the Coven page is built **on Staging, by hand, using only the universal tools**, from a read-only look at the original. Anything that can't be matched becomes a fix to the general tools | **V3d:** side-by-side screenshots of the original Experience and the hand-built page; your judgement decides whether the tools are ready for the real copy (phase 6) | S |
| 4 | **Blocks, mirrors, references, templates** | Quote, callout, numbered list, pair list, gallery layouts, mirror, reference, block/section/page templates, Connected panel | **V4:** a page using each; a mirror edited in two places | L |
| 5 | **Widgets** | Itinerary, timeline, calendar, budget, progress, collection, **data table**, countdown | **V5:** Portugal sample Space; Glow Up Overview | L |
| — | *Production release A: Spaces 2.0 web (phases 1–5), with your approval* | | | |
| 6 | **Coven copy** (only after V3a–V3d and V4 are approved and release A is on Production) | The copy function, the action, Staging rehearsal; the original is never written to | **V6:** side-by-side of the Experience and the page; then Production with your approval; original kept until you've verified the page | M |
| 7 | **Read-only URL sharing** | Share links, page selection, share review, Sensitive fields, public route, read-only rendering | **Security review gate**, then **V7:** a shared Space opened signed-out on desktop and iPhone browsers; revoke check | L |
| — | *Production release B: sharing, after the security review and your approval* | | | |
| 8 | **Envision / Planner restructure** | My Vision / My Growth groupings; Intentions and Reflections moved whole with redirects (C5); **Level 10 Insights** in Life Atlas (C6); Inner Compass out of navigation per C3 (entry points retired, nothing rebuilt); native Envision and Planner menus updated | **V8:** Envision on desktop, iPad and iPhone widths; Planner with Tasks only in its tabs; every old Intentions, Reflections and Inner Compass link lands correctly; your 3 Intentions pages and 4 Reflections unchanged; Life Atlas unchanged except the Insights pill | M |
| 9 | **iPhone Spaces 2.0** | Reader, mobile editor, card builder tabs, compact widgets, share controls; tables read-only with the documented limitation (D4c) | **V9:** device screenshots beside the web | L |
| 9b | **iPhone table editor** | The full-screen table editor (D4c) | **V9b:** a 6-column table created, filled with Next, rows reordered, and rotated to landscape on a real iPhone; the same table checked on the web | M |
| → | **Next project: iPad** (H1) | Separate plan and checkpoints | | |

**Later (not in this release):**
- Invited collaborators.
- Live co-editing.
- Maps (designed from real card data).
- Conditional fields and formulas.
- Board widget.
- Currency conversion.

---

## J. Decisions that still need you

**None right now.** Every question from revisions 1–5 is answered (decision rows 15–38). New questions will come at the visual checkpoints, from what you see on Staging.

---

## K. Risks and constraints (honest list)

- **The page tree is the trickiest interaction in phase 2.** Dragging into nested trees is error-prone on touch, so every move is also available through Move to…, and every tree change is one transaction that can be undone.
- **Phase 3 is split into four checkpoints** (3a–3d) so each part is reviewed on its own; the catalogue arrives in two batches (about 30, then the rest during testing).
- **Tables on iPhone:** the web edits tables with the Tiptap table extension; the iPhone app renders documents itself (`SpaceProse.tsx` already recognises tables). Read-only from phase 9 until the native editor in phase 9b (D4c); the gap is documented in the app, not open-ended.
- **Older apps and new card parts:** cards with body parts show their fields on older phone builds, with "Open on the web to see everything".
- **Level 10 Insights starts empty** (0 ratings on Production). The design is checked with sample data at V8.
- **Card builder scope.** It's the largest piece. The checkpoint at V3 is where it's kept approachable rather than becoming a form designer.
- **Read-only sharing is a security feature.** Its correctness rests on the deny-by-default filter and on never passing raw data to client components. It doesn't ship without the review gate.
- **Read-only rendering is a refactor** of components that read the live store today (A4). It's done once (phase 1) and benefits the native port too.
- **iPad landscape needs an App Store build,** so it can't be switched on over the air; it's scheduled inside the iPad project (H1).
- **Older iPhone/iPad builds** won't understand new block kinds. They show "Open on the web to see this" rather than breaking. Pages added on the web show in older apps only as the main page until updated.
- **The Coven backup** requires the Production database password hand-over.
- **Older phone builds and Sticky Notes:** the label comes from the shared list, which is in the over-the-air bundle, so no App Store build is needed for the rename.
- **The domain block at work:** shared links use hellomuse.life, so they won't open on networks that block it, including yours at work.

---

## L. Implementation order and the first checkpoint

**Already on Staging, awaiting your review:** phase S, Stream hidden (commit `b49abbc`, deployed inside Staging build `a250e64`). Production and phone updates only on your explicit OK.

**Order once you approve the plan:**

| Step | Phase | Checkpoint | Ships to Production |
|---|---|---|---|
| 1 | 0 · Design preview | **V0** | — |
| 2 | 1 · Foundation (data) | V1: your existing Spaces unchanged | — |
| 3 | 2 · Pages, subpages, folders, Overview, library, navigation (Spaces item, Sticky Notes) | V2 | — |
| 4 | 3a · Card builder and views | V3a | — |
| 5 | 3b · Mixed card content | V3b | — |
| 6 | 3c · Picker + catalogue batch 1 | V3c | — |
| 7 | 3d · The Coven rebuilt by hand | V3d | — |
| 8 | 4 · Blocks, mirrors, references, templates | V4 | — |
| 9 | 5 · Widgets, including data table | V5 | **Release A** (web Spaces 2.0), with your approval |
| 10 | 6 · Coven copy | V6 | With your approval; original kept |
| 11 | 7 · Read-only URL sharing | Security review, then V7 | **Release B**, with your approval |
| 12 | 8 · Envision / Planner restructure, Level 10 Insights, Inner Compass hidden | V8 | With your approval |
| 13 | 9 · iPhone Spaces 2.0 | V9 | Over the air, with your approval |
| 14 | 9b · iPhone table editor | V9b | Over the air, with your approval |
| → | iPad project (H1) | its own plan | — |

Every phase uses Staging first; migrations go to Staging only, and to Production only with your explicit approval.

**The first Staging checkpoint: V0, the design preview.**
- **What it is:** static pages on Staging (for example under `/preview/spaces-2`, visible only when signed in), built from Muse's real components, real CSS and your themes, with sample data. **No database changes and no real data touched.**
- **What you'll review:**
  1. **The Spaces library** with folders and covers, and the new Spaces item in the sidebar with Sticky Notes beside it.
  2. **A Portugal Space:** the page tree (Itinerary › Lisbon, Sintra, Porto), breadcrumbs, the Overview with flight and stay mirrors, an itinerary widget.
  3. **The card builder** with a card shown compact, expanded and in detail.
  4. **A card with mixed content:** rich text, a table, a gallery and a checklist.
  5. **The card picker** with categories and previews.
  6. **The Coven page mock-up** beside a screenshot of the original Experience.
  7. **A shared-link page** as a signed-out visitor would see it.
- **Where:** desktop, iPad (1366×1024) and iPhone widths, in Nightbloom and at least one light theme.
- **What it decides:** the look of everything that follows. Nothing in phase 1 starts until you approve V0.
