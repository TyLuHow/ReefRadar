---
phase: 06-instrument-shell-atlas
plan: 12
subsystem: ui
tags: [bench, spectrogram, transport, compare-deck, dialog, url-state, attribution, a11y, playwright, vitest]
status: complete

requires:
  - phase: 06-instrument-shell-atlas (plan 03)
    provides: exploreParsers bench and cmp, setBench, toggleCompare, selectSite, compareSlot, compareRemovedAnnouncement, recordedSiteIds, excerptForSite, useExploreStore announce
  - phase: 06-instrument-shell-atlas (plan 08)
    provides: the add-to-compare buttons and their announcements (the chips are the other half of the same set)
  - phase: 06-instrument-shell-atlas (plan 11)
    provides: the workspace grid with a minmax(0, 1fr) column and the wrapping Atlas header the strip sits under
  - phase: 04-design-system-instrument-primitives
    provides: Spectrogram, Transport, useTransport, useClipSpectrogram, CompareDeck, ProvenanceChip, Dialog, EmptyState
provides:
  - Bench (desktop strip) and BenchBody (reused by the Inspector below 1024 in 06-13), usePlaybackStopAnnouncer and PlaybackReporter
  - CompareChips, CompareDialog and useCompareClips (rows and transport clips for up to three compare members)
  - excerptStatus and excerptIdentity in features/instrument (fixtures path re-exports them)
  - excerptCitationId (lib/audio-manifest), benchAttribution, BENCH_EMPTY, BENCH_CLUSTER, benchNoClip, compareButtonLabel, playbackStopped (workspace-copy)
  - Dialog additive `size` prop (default unchanged, `large` is 960 px) and the DialogSize type
affects: [06-13, 06-15, 06-17, 06-18]

actuals:
  tokens: 15600
  tasks: 3
  commits: 4

tech-stack:
  added: []
  patterns:
    - "A hook that has to compare the previous commit with this one (stop-on-change) keeps a ref in the owner and hands the body a reporter object with methods, because the lint rule react-hooks/immutability forbids mutating a ref passed as a prop"
    - "Container queries (`@container`, `@min-[700px]:`) size the Bench body by the strip width, not the viewport: the 1280 px layout gives the strip about 630 px, too narrow for a readable time axis beside the Transport"
    - "A trigger and its dialog live in one component (CompareDialog), so a control that opens a dialog cannot exist without it (UI-SPEC A-12)"

key-files:
  created:
    - dashboard-next/src/features/explore/Bench.tsx
    - dashboard-next/src/features/explore/CompareChips.tsx
    - dashboard-next/src/features/explore/CompareDialog.tsx
    - dashboard-next/src/features/explore/useCompareClips.ts
    - dashboard-next/src/features/instrument/excerpt-identity.ts
    - dashboard-next/tests/unit/explore-bench.test.tsx
    - dashboard-next/tests/e2e/explore-bench.spec.ts
  modified:
    - dashboard-next/src/features/explore/ExploreWorkspace.tsx
    - dashboard-next/src/features/explore/workspace-copy.ts
    - dashboard-next/src/features/instrument/index.ts
    - dashboard-next/src/features/fixtures/parts/excerptIdentity.ts
    - dashboard-next/src/features/ui/Dialog.tsx
    - dashboard-next/src/features/ui/index.ts
    - dashboard-next/src/lib/audio-manifest.ts

key-decisions:
  - "The Bench body loads only `excerptForSite(site.site_id)`; a site without one renders the no-clip statement and asks the clip loader for nothing (a unit test asserts every request was null)"
  - "Default open state is literal: open when the URL says bench=1, or with no key exactly when the selected site has a recording. Selecting a site with no recording therefore collapses the strip, which unmounts the body"
  - "The stop-on-change announcement is owned by Bench (usePlaybackStopAnnouncer), not by the body, because the body is unmounted when the new site has no recording and the strip collapses; the body reports 'playing' only while the record names its own site and never on the commit that changes it"
  - "Collapsing with the button resets the record first, so a later selection does not announce a stop the person caused themselves"
  - "Below 1024 px the Bench renders null (06-13 mounts BenchBody in the Inspector), so a phone never decodes a clip into a hidden strip"
  - "Under 800 px of height the well is 160 high through a descendant selector on `[data-well]` and `[data-spectrogram-state]`, because the Spectrogram's own height class is keyed to viewport width"
  - "The compare dialog's body (and with it the clip decode for the set) mounts only when the dialog opens; the Bench's own clip is already cached by URL"

patterns-established:
  - "No Compare button unless two or more members exist, and the button is the dialog's trigger"

requirements-completed: [ATLAS-01, PERSIST-01]

coverage:
  - id: D1
    description: "A selected recorded site fills the Bench with its real committed clip: Phase 4 Spectrogram (panel) on the fixed scale, compact Transport, excerpt caption and the line 'Audio: {APA citation} · {licence}' with the DOI; nothing autoplays and the only audio requested is that site's excerpt"
    requirement: "ATLAS-01"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore-bench.spec.ts#bench: a recorded site's clip is drawn and attributed"
        status: pass
      - kind: unit
        ref: "tests/unit/explore-bench.test.tsx#a site with a clip asks only for that site's committed excerpt"
        status: pass
    human_judgment: false
  - id: D2
    description: "Empty states: nothing selected, a cluster, and a site without a clip (no Transport, no well, no audio request)"
    requirement: "ATLAS-01"
    verification:
      - kind: unit
        ref: "tests/unit/explore-bench.test.tsx#empty states"
        status: pass
      - kind: e2e
        ref: "tests/e2e/explore-bench.spec.ts#bench: a site with no clip says so and points to the Inspector, with no Transport and no well"
        status: pass
    human_judgment: false
  - id: D3
    description: "Header and collapse in the URL: bench=0 and bench=1 with history replace and no new history entry, default open by recording, aria-expanded and the two labels"
    requirement: "PERSIST-01"
    verification:
      - kind: unit
        ref: "tests/unit/explore-bench.test.tsx#open and collapsed (the bench key)"
        status: pass
      - kind: e2e
        ref: "tests/e2e/explore-bench.spec.ts#bench: collapsing writes bench=0 with no new history entry, and expanding writes bench=1"
        status: pass
    human_judgment: false
  - id: D4
    description: "Changing the selection stops playback, resets the transport and announces 'Playback stopped. Clip changed to {id}.' only when the clip was playing (also when the new site has no clip; not after a person's own collapse)"
    requirement: "ATLAS-01"
    verification:
      - kind: unit
        ref: "tests/unit/explore-bench.test.tsx#changing the selection while playing"
        status: pass
      - kind: e2e
        ref: "tests/e2e/explore-bench.spec.ts#bench: selecting another site stops playback, resets the transport and says so in the live region"
        status: pass
    human_judgment: false
  - id: D5
    description: "Compare chips and the Compare recordings dialog: the button exists only with two or more members and always opens a dialog with one CompareDeck row per member that reaches ready; Escape returns focus to the button; removing down to one member leaves no Compare button; the dialog is not in the URL"
    requirement: "PERSIST-01"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore-bench.spec.ts#compare: chips and dialog"
        status: pass
      - kind: unit
        ref: "tests/unit/explore-bench.test.tsx#the compare set (06-12, UI-SPEC A-12)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Loading, error and unsupported wording are the Phase 4 ones"
    requirement: "ATLAS-01"
    verification:
      - kind: unit
        ref: "tests/unit/explore-bench.test.tsx#a site with a clip (loading, error, unsupported)"
        status: pass
    human_judgment: false
  - id: D7
    description: "Audible output: the clip plays, stops when the selection changes, and the compare dialog plays both clips on one playhead with level matching"
    verification: []
    human_judgment: true
    rationale: "Headless Chromium has no listener (UI-SPEC manual review row 'Audio output'); the specs assert readiness, no autoplay and the transport state machine only"
  - id: D8
    description: "How the strip, its two-row header and the compare dialog look at 1440 x 900 and 1280 x 720"
    verification: []
    human_judgment: true
    rationale: "Visual judgement; explore visual baselines are plan 18. Reviewed here from screenshots only: the body scrolls inside the strip, see Known gaps"

duration: 150min
completed: 2026-10-25
---

# Phase 6 Plan 12: The Bench and the Compare Dialog Summary

**The selected site's real, attributed 30 s clip now plays and draws in a collapsible Bench strip under the Atlas (Phase 4 Spectrogram and compact Transport, caption, and an "Audio: {APA} · {licence}" line with the DOI), selection changes stop playback and say so, and the compare set is a row of A/B/C chips whose Compare button always opens a large dialog with the Phase 4 CompareDeck on the members' own recordings.**

## Performance

- **Tasks:** 3 (one tracer, one TDD, one auto)
- **Files:** 14 (7 created, 7 modified)
- **Commits:** 4 task commits (tracer 36b2b5f, RED 0acf4e1, GREEN 7268da6, Task 3 2834e57) plus this summary

## Accomplishments

- **Tracer (Task 1, 36b2b5f).** `BenchBody` reads `excerptForSite`, loads that URL through `useClipSpectrogram`, builds transport clips memoised on the buffer (a new clip disposes the engine) and draws the panel Spectrogram with the contract's dataset name in its caption, the compact Transport, `excerptCaption` and `benchAttribution(excerptCitationId())`. The tracer gate (auto mode): the e2e verify was run before the commit and the same code was exercised again by every later run before expansion.
- **Header, states, URL (Task 2, RED 0acf4e1, GREEN 7268da6).** The 48 px header (LISTENING BENCH, id in `font-data text-lead`, StatusMark and status word, source ProvenanceChip, collapse button); the three empty states with the exact UI-SPEC copy; open state from `bench` or, with no key, from whether the site has a recording; the toggle writes `bench` with history replace. 10 of the 19 first tests failed first (RED), and the announcement logic then got a second design (see Deviations 1).
- **Compare (Task 3, 2834e57).** `useCompareClips` (three fixed hook calls), `CompareChips`, `CompareDialog`; `excerptIdentity` moved to `features/instrument` with the fixtures path re-exporting it (the 04-16 compare-deck tests and the fixtures-compare loading test pass unchanged).

## Verification

| Command | Result |
|---------|--------|
| `npx vitest run tests/unit/explore-bench.test.tsx tests/unit/compare-deck.test.tsx tests/unit/fixtures-compare-loading.test.tsx` | 66 passed (explore-bench alone: 33) |
| `npm test` (full unit suite) | 102 files, 1908 tests pass |
| `npm run lint` | 0 errors, 20 warnings (the pre-existing 20; none in this plan's files) |
| `npm run typecheck` | clean |
| `node scripts/check-feature-fence.mjs` / `check-contract-fence.mjs` (repo root) | OK / OK |
| `npx playwright test explore* fixtures-compare fixtures-compositions reduced-motion a11y` (production build with the e2e flags, private port 3192) | 174 passed, 1 failed: `a11y.spec.ts` "map has no new serious/critical violations" (see Issues) |
| `npx playwright test explore-bench.spec.ts` | 8 passed (this plan adds 8 e2e tests) |
| `grep -c "formatCitation" workspace-copy.ts` / `grep -c "excerptCitationId" audio-manifest.ts` | 3 / 1 |
| `grep -c "Playback stopped. Clip changed to" workspace-copy.ts` | 1 |
| `grep -c "Compare recordings" CompareDialog.tsx` / `grep -c "excerptIdentity" instrument/index.ts` | 1 / 1 |
| `git diff --stat` on `fixtures.spec.ts-snapshots` | empty (no baseline touched) |

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The planned announcement design would have missed a selection that collapses the strip**
- **Found during:** Task 2 (the "new site has no clip" unit test failed after the first implementation)
- **Issue:** the plan has the body track the previous status in a ref. But the default open rule collapses the strip when the newly selected site has no recording, which unmounts the body, so nothing was left to announce the stop.
- **Fix:** `usePlaybackStopAnnouncer(siteId)` in `Bench` owns a record of `{ id, playing }`; the body reports `playing` through a small reporter object only while the record names its own site and never on the commit that changes the site; the hook's effect runs after the body's, finds the previous commit's "playing" and announces. A person's own collapse calls `reset()` first, so it announces nothing.
- **Files modified:** Bench.tsx
- **Commit:** 7268da6

**2. [Rule 3 - Blocking] `Dialog` has no `size` prop**
- **Found during:** Task 3 (the plan's interfaces list "Dialog (size large)" but the Phase 4 Dialog is a fixed 560 px panel, too narrow for a CompareDeck)
- **Fix:** an additive optional `size?: 'default' | 'large'` (large is `min(960px, 100% - 32px)`), default unchanged, `DialogSize` exported from `@/features/ui`. No existing dialog changes and no baseline moves.
- **Files modified:** src/features/ui/Dialog.tsx, src/features/ui/index.ts (both outside the plan's files_modified)
- **Commit:** 2834e57

**3. [Rule 1 - Bug] The 1280 px strip drew an unreadable time axis**
- **Found during:** Task 2 (screenshot at 1280 x 720: the labels `0:000:050:10…` overlapped, because the strip is about 630 px and the Transport column took 224 of it)
- **Fix:** the body is a container (`@container`); from 700 px of strip width the Transport sits left in a 176 px column, below it the Transport sits above the well (full-width well, readable axis).
- **Files modified:** Bench.tsx
- **Commit:** 7268da6

**4. [Rule 1 - Bug] The header's collapse button dropped to the second row when the compare set wrapped**
- **Found during:** Task 3 (screenshot at 1440 x 900)
- **Fix:** the header is a flex row of a wrapping left group and a fixed top-end button; the quiet chip button keeps `no-underline!` so the id reads as a chip.
- **Files modified:** Bench.tsx, CompareChips.tsx
- **Commit:** 2834e57

### Additions within the plan's intent

- `usePlaybackStopAnnouncer` and `PlaybackReporter` are exported so 06-13 can mount `BenchBody` in the Inspector with the same announcement.
- Focus after removing a chip moves to the first remaining chip button (or the collapse button when none is left), because the removed button was focused and unmounts.
- `compareButtonLabel` (UI-SPEC copy) lives in workspace-copy.ts with the other computed strings.
- Unit tests beyond the plan's list: useCompareClips (slot order, excerpt-id keying, loading until the dataset name arrives, the three-member cap, an error row for a member with no recording), the moved `excerptIdentity` parity, and opening the dialog in jsdom.

**Total deviations:** 4 auto-fixed (3 bugs, 1 blocking), 0 architectural. **Impact:** none on the plan's goals.

## Known gaps (not stubs; nothing fakes data)

- **The strip body scrolls.** At 1440 x 900 the open strip is 320 high with a header of 48 (about 100 when the compare set wraps it); a 220 high well, its caption, the excerpt caption and the attribution do not all fit in what is left, so the body scrolls inside the strip. At 1280 x 720 it is 264 high with a 160 high well and the Transport above it. Nothing is cut; the owner may want to look at density in the 06-18 visual review. Not recorded in `.planning/WINDOWS.md` (the orchestrator owns it in this wave).
- **Below 1024 px there is no Bench yet.** `Bench` returns null there; 06-13 puts `BenchBody` in the Inspector's site view.
- **A stop announcement replaces "Selected {id} …"** in the single live region when both happen in one commit (the Bench effect runs after `SelectionAnnouncer`'s). Only the playing case is affected.
- **Collapsing while a clip plays stops it silently** (the body unmounts and the engine is disposed); it is the person's own act, so nothing is announced.
- **Compare level-matching and crossfade, and the real audio of every clip, are verified by ear only** (coverage D7; the plan's human-check).

## Threat Flags

None beyond the plan's register. T-06-12-01 (no URL value names a file: ids go through `excerptForSite`, and `useClipSpectrogram` still refuses anything but `/audio/*.wav`), T-06-12-02 (the attribution comes from `citations.json` through `formatCitation` and carries the DOI and licence; unit and e2e assert both) and T-06-12-03 (at most three clips, cached per URL; the compare set decodes nothing before the dialog opens, asserted in e2e) are implemented as planned.

## Issues Encountered

- `node_modules` and `public/maplibre/` were absent in the worktree: `npm ci` and `node scripts/copy-maplibre-worker.mjs` (no package changes).
- `tests/e2e/a11y.spec.ts` "map has no new serious/critical violations" (the legacy `/dashboard/map` page) times out at 30 s here, twice in a row: it waits for `networkidle` and that spec does not stub the OpenStreetMap tile host, which this environment cannot reach. It touches none of this plan's files; the other 14 a11y states passed.
- Every Playwright run used a private server on port 3192 and a scratch config, a scratch screenshot spec and the build logs; all were deleted, as were `test-results` and the server. The tree is clean.

## Self-Check: PASSED

- Files: Bench.tsx, CompareChips.tsx, CompareDialog.tsx, useCompareClips.ts, excerpt-identity.ts, explore-bench.test.tsx and explore-bench.spec.ts exist; the seven modified files are committed.
- Commits 36b2b5f, 0acf4e1, 7268da6 and 2834e57 are in `git log` on `worktree-agent-a8be8ca895d252422`, on top of the base 8dfe465.
- STATE.md, ROADMAP.md and `.planning/WINDOWS.md` were not modified.
