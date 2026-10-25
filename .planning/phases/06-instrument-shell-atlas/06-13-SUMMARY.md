---
phase: 06-instrument-shell-atlas
plan: 13
subsystem: ui
tags: [inspector-sheet, bottom-sheet, responsive, filters-sheet, bench, camera-padding, react-aria, a11y, playwright]
status: complete

requires:
  - phase: 06-instrument-shell-atlas (plan 03)
    provides: store fields sheetSnap, sheetOpenedOnce, filtersOpen and their setters; useSelection; the live region
  - phase: 06-instrument-shell-atlas (plan 04)
    provides: FilterRail, activeFilterCount, the rail hidden below 1280
  - phase: 06-instrument-shell-atlas (plan 11)
    provides: the wrapping Atlas header and the minmax grid
  - phase: 06-instrument-shell-atlas (plan 12)
    provides: BenchBody, usePlaybackStopAnnouncer, PlaybackReporter, CompareChips, Dialog size prop
  - phase: 04-design-system-instrument-primitives
    provides: Sheet, SurfaceModalOverlay (React Aria modal machinery), Button, StatusMark
provides:
  - InspectorSheet (Peek, Half, Full), snapAfterDrag and snapHeights (pure drag maths, exported)
  - Filters button in the Atlas header and the Phase 4 Sheet titled Filters (right from 640, bottom below) with a Show k sites footer
  - FilterRail variant 'docked' | 'sheet'
  - Bench section at the end of the Site view below 1024 px, with the compare chips
  - Camera inset while the sheet is at Half (fit padding, centre offset, bring-into-view of a covered selection)
  - useMediaQuery and the three layout queries (explore/use-media-query.ts)
  - peekLine, peekSelected, showSitesButton, filtersButton (workspace-copy)
affects: [06-14, 06-15, 06-17, 06-18]

actuals:
  tokens: 15500
  tasks: 3
  commits: 3

tech-stack:
  added: []
  patterns:
    - "The Full snap is a second mount of the Inspector content inside the Phase 4 React Aria modal (SurfaceModalOverlay, Modal, Dialog); the aside behind it keeps only its handle row, so the focus trap, the hidden page, Escape and focus restore are not hand-rolled"
    - "A drag follows the pointer by writing the aside's inline height directly (pointer capture, no state, no frame loop) and removes the inline style on release, so the CSS height transition does the snap"
    - "A one-time camera aim above a bottom panel uses fitBounds bottom padding and easeTo offset (never persistent camera padding), so the URL camera stays the geographic centre of the whole map"

key-files:
  created:
    - dashboard-next/src/features/explore/InspectorSheet.tsx
    - dashboard-next/src/features/explore/use-media-query.ts
    - dashboard-next/tests/e2e/explore-sheet.spec.ts
  modified:
    - dashboard-next/src/features/explore/ExploreWorkspace.tsx
    - dashboard-next/src/features/explore/AtlasHeader.tsx
    - dashboard-next/src/features/explore/AtlasStage.tsx
    - dashboard-next/src/features/explore/FilterRail.tsx
    - dashboard-next/src/features/explore/views/SiteView.tsx
    - dashboard-next/src/features/explore/workspace-copy.ts
    - dashboard-next/src/features/ui/index.ts
    - dashboard-next/tests/e2e/explore-keyboard.spec.ts

key-decisions:
  - "Peek mounts no Inspector content; Half mounts it in the aside; Full mounts it in the dialog. A snap change therefore remounts the content (a playing clip stops), so the sheet calls playback.reset() on every snap change and nothing is announced for a stop the person caused"
  - "The sheet owns the stop-on-change announcement (usePlaybackStopAnnouncer in InspectorSheet) and hands the reporter to the Site view through InspectorPlaybackContext, because the Site view remounts for every site and cannot compare commits itself"
  - "The Bench section below 1024 px also carries the CompareChips, so the compare set and its dialog (which live in the strip header, absent below 1024) stay reachable"
  - "The camera inset applies at Half only (50dvh, capped at 60% of the map height); at Peek (56 px) it is negligible and at Full a modal covers the whole map"
  - "The inset is computed from the snap at apply time, not measured: the sheet is still rising (200 ms) when the camera request is consumed"
  - "The docked filter rail stays mounted behind hidden below 1280 so its live-region announcements keep working; the sheet variant renders no FilterAnnouncer"

patterns-established:
  - "Handle controls that are not part of the drag (Open details) sit outside the drag area, because pointer capture on the parent would swallow their press"

requirements-completed: [ATLAS-01, ATLAS-05, ATLAS-07]

coverage:
  - id: D1
    description: "Below 1024 px the Inspector is a bottom sheet: Peek (56 high, one line), Half (50dvh, non-modal aside, map interactive) and Full (modal dialog, aria-modal true, titled by the Inspector heading, focus on that heading). The first selection of a session opens Half; a later selection keeps the snap the visitor chose"
    requirement: "ATLAS-07"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore-sheet.spec.ts#sheet: half on first selection, full, Escape steps down"
        status: pass
      - kind: e2e
        ref: "tests/e2e/explore-sheet.spec.ts#sheet: peek content and remembered snap"
        status: pass
    human_judgment: false
  - id: D2
    description: "Escape steps down one snap (Full to Half to Peek) and never clears the selection; closing Full returns focus to the handle button; Tab and Shift+Tab stay inside the Full dialog; Half and Peek never take focus"
    requirement: "ATLAS-07"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore-keyboard.spec.ts#sheets: focus return (Inspector Full)"
        status: pass
      - kind: e2e
        ref: "tests/e2e/explore-sheet.spec.ts#sheet: half on first selection, full, Escape steps down"
        status: pass
    human_judgment: false
  - id: D3
    description: "The handle row drags (pointer capture, touch-action none) and snaps by direction past 25% of the way to the next snap; a drag never selects or clears anything"
    requirement: "ATLAS-07"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore-sheet.spec.ts#sheet: dragging the handle snaps by direction with a 25% threshold and never touches the selection"
        status: pass
    human_judgment: true
    rationale: "A mouse drag is asserted; touch drag physics on a real tablet are the UI-SPEC manual review row 'Dragging the bottom sheet' (06-18 manual checks)"
  - id: D4
    description: "Below 1280 px the rail is behind a Filters button (with (n) while filters are active) that opens the Phase 4 Sheet titled Filters (right, bottom below 640) with the same cards, live counts and a primary Show k sites footer that closes it; Escape closes it and focus returns to the Filters button; from 1024 to 1279 the docked Inspector is 360 wide"
    requirement: "ATLAS-05"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore-sheet.spec.ts#filters behind a button below 1280"
        status: pass
      - kind: e2e
        ref: "tests/e2e/explore-keyboard.spec.ts#sheets: focus return (Filters)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Below 1024 px the Bench is a section at the end of the Inspector's Site view (ready well 160 high, compact Transport, attribution line); there is no strip under the Atlas"
    requirement: "ATLAS-01"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore-sheet.spec.ts#bench: the Site view holds the Bench section below 1024"
        status: pass
    human_judgment: false
  - id: D6
    description: "When the sheet is up, the selected mark is kept above it: a mark the half sheet would cover is brought into view, and fits and centred moves aim at the part above the sheet"
    requirement: "ATLAS-01"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore-sheet.spec.ts#sheet: a mark the sheet would cover is brought into view above it"
        status: pass
    human_judgment: false
  - id: D7
    description: "How the sheet, the two-row header and the Full dialog look at 390, 768 and 1100 px wide, and how the drag feels under a finger"
    verification: []
    human_judgment: true
    rationale: "Visual and touch judgement; reviewed here from screenshots at 768, 390 and 1100 only (see Known gaps for the phone header). Explore visual baselines are plan 18"

duration: 150min
completed: 2026-10-25
---

# Phase 6 Plan 13: Inspector Bottom Sheet and Responsive Workspace Summary

**Below 1024 px the Inspector is a draggable Peek, Half and Full bottom sheet (Full is the Phase 4 React Aria modal), the filters live behind a Filters button in the Phase 4 Sheet below 1280 px, the Bench joins the Site view, and the camera keeps the selected mark above the sheet.**

## Performance

- **Tasks:** 3 (one tracer, two auto)
- **Files:** 11 (3 created, 8 modified)
- **Commits:** 3 task commits (10e382f, b1133c8, 873a65f) plus this summary

## Accomplishments

- **Tracer (Task 1, 10e382f).** InspectorSheet with the three snaps, an `absolute` aside inside the workspace root, and Full as `SurfaceModalOverlay` plus RAC `Modal` and `Dialog`. The e2e at 768 x 1024 walks the whole path: first selection opens Half, a second mark is clicked through the live map, Expand details opens a dialog with `aria-modal="true"` and focus on the Inspector heading, Escape returns to Half with focus on the handle button, Escape again goes to Peek, the URL keeps `site`. Tracer gate (auto mode): the verify passed before the commit and every later run re-ran it before expansion.
- **Responsive workspace (Task 2, b1133c8).** Filters button and Phase 4 Sheet below 1280 (FilterRail `variant="sheet"`, footer `Show {k} sites`), two-row Atlas header below 1024, the Bench section (with the compare chips) at the end of the Site view, and camera aim above the sheet.
- **Drag, Peek, focus return (Task 3, 873a65f).** Pointer-capture drag on the handle row with a pure, exported `snapAfterDrag` (25% rule, multi-step on a long drag); the Peek line and an Open details button outside the drag area; e2e for the remembered snap, a mouse drag through every snap, and focus return for both sheets.

## Verification

| Command | Result |
|---------|--------|
| `npm run lint` (dashboard-next) | 0 errors, 20 warnings (the pre-existing 20; none in this plan's files) |
| `npm run typecheck` | clean |
| `npm test` | 102 files, 1908 tests pass (semantic-tokens and copy-claims included) |
| `node scripts/check-feature-fence.mjs` / `check-contract-fence.mjs` (repo root) | OK / OK |
| `npx playwright test --project=e2e` on explore*, a11y, reduced-motion, routes, fixtures-route, fixtures-a11y, fixtures-keyboard, fixtures-compare, fixtures-compositions (production build with the e2e flags, private port 3193) | 441 passed, 1 failed once: the drag test (a timing flake in the test, fixed; see Deviations 3) |
| `npx playwright test explore-sheet.spec.ts --repeat-each=4 --workers=4` after the fix | 24 passed |
| `npx playwright test explore-sheet.spec.ts explore-keyboard.spec.ts` | 13 passed (this plan adds 8 e2e tests: 6 in explore-sheet, 2 in explore-keyboard) |
| axe (wcag2a, wcag2aa) on the sheet at Half, Full, Peek and with the Filters sheet open (scratch spec, deleted) | 0 violations in all four |
| `git diff --quiet dashboard-next/src/features/ui/Sheet.tsx` | exit 0 (unchanged) |
| `grep -c SurfaceModalOverlay InspectorSheet.tsx` / `setPointerCapture` | 4 / 1 |

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The Full dialog covered the lower part of the header**
- **Found during:** Task 2 (screenshot at 768 x 1024)
- **Issue:** the plan sizes Full as `100dvh - --size-atlas-header - 3px` (63 px), but the workspace header is about 98 px where the contract chip wraps, so the dialog hid the chip and the rule.
- **Fix:** the CSS formula stays as the first-paint fallback; on open the dialog's height is set from the measured bottom of the workspace's first row (`snapHeights` uses the same measure for the drag).
- **Files modified:** InspectorSheet.tsx
- **Commit:** b1133c8

**2. [Rule 2 - Missing critical functionality] The compare set was unreachable below 1024 px**
- **Found during:** Task 2 (06-12 put the compare chips and dialog in the Bench strip header, which renders nothing below 1024)
- **Fix:** the Bench section in the Site view renders `CompareChips` above `BenchBody`, so the chips and the Compare recordings dialog stay available on tablet and phone.
- **Files modified:** views/SiteView.tsx
- **Commit:** b1133c8

**3. [Rule 1 - Bug] The drag e2e read the handle row mid-transition**
- **Found during:** final regression run (one failure, passed on rerun)
- **Issue:** the test measured the drag area while the previous snap's 200 ms height transition was still moving it, so the next mouse press could miss it.
- **Fix:** the helper waits 350 ms before each measurement. 24 of 24 passed afterwards with 4 workers.
- **Commit:** 873a65f

### Additions within the plan's intent

- `explore/use-media-query.ts` (a new file outside `files_modified`): the plan calls for a `useMediaQuery` helper inside ExploreWorkspace, but AtlasHeader-adjacent code and SiteView need the same hook; one shared file avoids three copies. Bench.tsx keeps its own private copy (06-12's file, left untouched).
- `AtlasStage` brings a selection into view not only on a low-zoom fly: when the sheet is at Half and a selected mark would sit under it (or off the map) at a zoom where no selection fly happens, the camera pans to the visible area. Without it the sheet that a mark's own click raises would cover that mark.
- `peekLine`, `peekSelected`, `showSitesButton` and `filtersButton` were added in Task 1's commit (the tracer used `peekLine` and `peekSelected`).
- The table view reserves bottom padding equal to the sheet (56 px, or 50dvh at Half) so its last rows are reachable under the sheet.
- The Atlas header's View and Layout toggles use a 12 px gap below 640 so both fit one row at 390 px.

**Total deviations:** 3 auto-fixed (2 bugs, 1 missing functionality), 0 architectural. **Impact:** none on the plan's goals.

## Known gaps (not stubs; nothing fakes data)

- **The phone map is almost hidden at Half.** At 390 x 844 the workspace header (the Phase 4 InstrumentHeader, whose links wrap to three rows until the Menu button of 06-14) and the three-row Atlas header leave about 50 px of map above a 422 px Half sheet. The sheet follows the spec (50dvh); the header height is 06-14's and the Atlas header rows are as specified. Revisit in the 06-18 visual review.
- **Snap changes remount the Inspector content.** Going Half to Full (or to Peek) stops a playing clip (Full and Half hold the content in two different places; Peek holds none). The stop is silent because it is the person's own act. Keeping one mount would need the content portalled between hosts, which is outside this plan.
- **The Escape step-down works from inside the sheet only.** Escape pressed while focus is on the map keeps its Phase 06-07 meaning (clear the mark selection), so a visitor lowers the sheet with the handle button or by Escape while focus is in it.
- **Touch dragging on a real device is unverified.** The drag is asserted with a mouse (pointer events are the same code path); the iPad or Android check is the human-check on Task 3 and a 06-18 manual row.
- **The Filters sheet's footer is part of the scrolling body** (the Phase 4 Sheet has no action row); it sticks to the bottom edge, and Sheet.tsx is unchanged as the plan requires.

## Known Stubs

None.

## Threat Flags

None beyond the plan's register. T-06-13-01 (the Full snap reuses the Phase 4 RAC modal: trap, hidden page, Escape and focus restore are React Aria's; asserted by the Tab and Shift+Tab loop), T-06-13-02 (pointer capture released on up and cancel, no frame loop, the snap computed once on release) and T-06-13-03 (sheet snap and filters-open state stay in the zustand store and never in the URL; asserted by the URL checks after each snap) are implemented as planned.

## Issues Encountered

- `node_modules` and `public/maplibre/` were absent in the worktree: `npm ci` and `node scripts/copy-maplibre-worker.mjs` (no package changes).
- Every Playwright run used a private production server on port 3193 and a scratch config; the scratch config, two scratch screenshot and axe specs, build and server logs and `test-results` were deleted. The tree is clean.
- A scratch axe run showed no violations, so no a11y spec was added.

## Self-Check: PASSED

- Files: InspectorSheet.tsx, use-media-query.ts and explore-sheet.spec.ts exist; the eight modified files are committed.
- Commits 10e382f, b1133c8 and 873a65f are in `git log` on `worktree-agent-a156dc820385f385f`, on top of the base 7dba76f.
- STATE.md, ROADMAP.md and `.planning/WINDOWS.md` were not modified.
