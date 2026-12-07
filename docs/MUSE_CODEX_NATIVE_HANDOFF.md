# Codex native coverage sprint — December 7, 2026

Branch: `feat/native-rn-fidelity`. Ownership: Rituals → Routines → Wellness → Money → Mindspace → Insights → Settings/Profile. Claude owns Daily Edit, Planner, Books, Journal, Envision and Whimsy in a separate worktree. After this ownership split, do not edit those modules or shared navigation/theme/components without a required integration reason. No resets, push, merge, migration or Production deployment.

Preserve Muse Web's functional/structural specification and all themes/artwork/animations. Riot Club is a density reference only: compact containers and sensible horizontal controls, never a replacement visual language. Compact while building; record difficult fidelity gaps instead of stalling feature coverage.

## Preserved work and earlier milestones

- `35c95b8` remains the WebView recovery rollback. Native renderer remains the default; WebView is fallback only.
- `402950d`: native Daily Edit feelings library (custom/favorites/interpretation/history snapshots), celestial feedback foundation, responsive Journal constellation, native density. Typecheck, 24 unit tests, 29 real native-browser checks, Hermes export passed. This predates the ownership split. Its opaque gradient attempt was corrected next.
- `0fa2dcd`: translucent selection buttons/tinted ink restored; badge/settings inset corrected; one Planner week strip above view controls in both Tasks views, retaining selected date. 33 targeted native-browser checks passed; all 14 selection-gradient/ink checks also passed. Browser checks are not physical iPhone acceptance.
- Pending request for Claude: Running List should share Scheduled Board's remaining-viewport minimum height. No implementation was made after Planner moved to Claude ownership.
- Preserve the three original dirty files byte-for-byte: `docs/PRODUCT_RULES.md`, `native/scripts/test-mobile-layout.mjs`, `native/src/web/mobile-layout.ts`. SHA-256 baseline: `/tmp/muse-preserved-edits.sha256`. Do not stage them with sprint milestones.
- Existing Expo Go server 8127 was not restarted; separate no-auth/in-memory web preview 8094 is for automated checks only. Keep the existing iPhone URL. Browser tests block remote requests and never write Staging records.

## Cohesion checks for assigned native ports

Existing ownership is unchanged: Rituals owns definitions/groups/dated logs; Routines owns routines/running sessions/practice history and writes explicit linked Ritual marks through Rituals; Wellness owns water/movement/meals/goals; Money owns its ledger/plans; Mindspace owns notes/spaces; Insights only reads sources; Profile/Settings owns account preferences. No duplicate records or new required connections. Reuse original reducers/services/RPCs/RLS, preserve IDs, local dates and saved name/meaning snapshots. Native forms and charts are clients/projections, not new canonical stores. Connected Ritual values are derived from source owners, never copied while connected; disconnect/change materializes only the original engine's historical projection. Native UI refinements extend the existing native patterns and theme roles.

## Current assigned-module progress

Rituals coverage milestone: native paper Month tracker, twelve-month Year sheet, period navigation; group create/edit/delete with occupied-group guards, icon catalogue and accent/banner controls; lifecycle pause/resume/archive/restore/move/delete with confirmation; manual editor including category legends, flexible weekdays/week targets and history locks. Twelve in-memory native-browser workflow checks pass. Connected-source projection and connection editing/disconnect history use the original `withConnections`/`materializeConnection` engine. Source-unavailable connections cannot be disconnected into data loss. Native drag ordering and Move earlier/later call the canonical identity-preserving move command. Typecheck, 24 native unit tests and iOS Hermes export passed. Remaining fidelity/integration gaps: the exact orbital/milestone animation and sound sequence, Share to Stream, physical iPhone drag/keyboard acceptance, and a polished native color-wheel control (hex/preset/category/banner controls are implemented). No live CRUD/iPhone acceptance claimed. No new database schema.

Verification commands: `cd native && npm run typecheck && npm test`; `npx expo export --platform ios --output-dir /tmp/muse-native-rn-sprint`; `node scripts/test-rn-rituals.mjs` against the isolated preview. Hermes export is not a signed IPA/TestFlight build. Actual iPhone touch/keyboard/background behavior remains for acceptance.
