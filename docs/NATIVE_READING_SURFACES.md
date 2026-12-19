# Muse native Reading surfaces

Implemented locally for 0.3.0; no cloud build or TestFlight submission. Physical iPhone acceptance and signed native compilation remain pending. The Mac has command-line tools but no Xcode, so local generation and JS bundle validation cannot establish device readiness.

## Behavior

- One small square Home Screen widget: cover/title, saved page/total/percentage when known, compact progress bar, canonical reading streak (🔥 and gradient number), Start reading / Start listening / Continue sitting. No active title: Open Books.
- Choice: active server timer first, then the current title chosen in Book → More → Use for Reading widget, then the title with recent saved reading/start/progress dates. Archived books are excluded. The choice is a private per-account device preference.
- Tapping Continue opens `/reading/[id]`, waits for sign-in, reads authoritative Books/timer state, reuses any existing sitting (even for another title), or starts the selected current book through the existing timer flow. Stale Live Activity links never start a replacement session. Audiobooks track listening time, without controlling external playback.
- The Live Activity follows confirmed running/paused timer state. Its native SwiftUI date timer renders from persisted active segments and runningSince, excluding pauses and honoring corrections. No background JS interval updates it. Pause/resume and Finish controls clearly say “in Muse” and open the existing card; the canonical recovery, long-stretch confirmation and save flow remain there.
- Finishing/saving/discarding ends the activity; restored app instances reconcile and remove obsolete activities. A user-dismissed activity does not restart on every sync. A long unconfirmed stretch becomes stale after three hours. iOS owns final expiry; force-quit, another-device edits while this app is suspended, and disabled Live Activities cannot be promised live synchronization.
- Saved-session changes, progress edits, confirmed timer changes and foreground sync refresh the snapshot. Two future local-midnight timeline entries recalculate streak decay. WidgetKit controls refresh timing; no continuous widget refresh is promised.

## Design (Stephanie's references, 2026-12-18)

- Home Screen: **Large** is her square "Currently reading" card: near-black with a prismatic rim and glow, gold sparkles, pink-framed cover, CURRENTLY READING caps, Fraunces title, author, Started date and total read time, the percent with "n of N pages", a rainbow progress bar with a pink knob, a pink-to-violet Continue reading pill, and the streak pill (🔥 gradient number, the week's hearts with sparkles, today ringed in green). **Small** is the condensed version: cover, title, percent, bar, streak and a play button.
- Live Activity: her "Reading · title" pill with the rainbow clock, pause (pink ring) and stop, then the streak. The Lock Screen uses it on the first plum-to-teal reading gradient; the expanded Dynamic Island uses the same pieces by region; compact is the framed cover with the rainbow clock; minimal is the cover.
- `node native/scripts/preview-reading-surfaces.mjs` draws all of them in a browser from the real SwiftUI trees (stacks, overlays, shapes, gradient strokes and glows); it is an approximation, not a device rendering.

## Native boundary

`expo-widgets` 58.0.31 and one deduplicated `@expo/ui` 58.1.2. WidgetKit/ActivityKit views use the original bundled Muse editorial and UI fonts via an extension resource plugin. The App Group contains only a whitelisted book display snapshot, session display state, and small decoded cover JPEGs. No Supabase credentials, auth tokens, journal text or full domain records. Covers are fetched into the private cache; only resized images enter the group. Sign-out/account changes clear the widget, cached covers and activities, and invalidate in-flight updates.

Beta: `life.hellomuse.app.reading`, `group.life.hellomuse.app.reading`, `muse` scheme, Production. Dev: `life.hellomuse.app.dev.reading`, `group.life.hellomuse.app.dev.reading`, `muse-dev` scheme, Staging. EAS config includes the extension for signing; identifier/App Group registration and profiles are completed only during an approved native build.

Both Health purpose strings are retained to correct ITMS-90683; Health authorization still requests no write types. No migrations or web deployment belong to this feature.

## Verification

Passed: native typecheck; 30 existing native/session tests; 10 focused Reading integration tests (progress, streaks, audio, multiple titles, stale links, timer arithmetic, DST, activity reuse/end and sign-out race). Both variants generate valid native extension projects with separate groups, expected identifiers, Health descriptions, Live Activity metadata and font resources. Widget isolated-layout registry compilation also passed.

Commands: `npm --prefix native run typecheck`, `npm --prefix native test`, `node --test tests/native-reading-surfaces.test.mjs`, `node native/scripts/check-reading-native.mjs`, `npm --prefix native run bundle:ios`.

Preview: `node native/scripts/preview-reading-surfaces.mjs` produces `artifacts/reading-native/preview.html`; the screenshot shows those same component trees at 155pt. It uses fixture data and a labeled placeholder cover. This browser translation approximates SwiftUI, and is not a simulator/device screenshot.

Pending on the next approved binary: actual cover decoding, WidgetKit and Dynamic Island fidelity, VoiceOver/Dynamic Type/tinted rendering, cold/background/warm links, lock/suspend/termination timer display, pause/resume/finish/save, extension signing and account-switch cleanup on a physical iPhone. No claim of full native compilation or device QA is made by local checks.

Build approval and submission approval are separate. `build:beta` no longer auto-submits. Do not start an Expo cloud build or submit to TestFlight without Stephanie’s explicit go-ahead.
