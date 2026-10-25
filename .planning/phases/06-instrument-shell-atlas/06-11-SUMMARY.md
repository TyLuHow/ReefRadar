---
phase: 06-instrument-shell-atlas
plan: 11
subsystem: ui
tags: [data-table, table-view, view-transition, url-state, selection-sync, show-table, error-boundary, playwright, vitest]
status: complete

requires:
  - phase: 06-instrument-shell-atlas (plan 03)
    provides: SORT_COLUMNS, SortState, useExploreActions (setSort, setView, selectSite, clearSelection), useExploreStore hoveredId
  - phase: 06-instrument-shell-atlas (plan 07)
    provides: MarkLayer reads and writes hoveredId
  - phase: 06-instrument-shell-atlas (plan 09)
    provides: the sound lens, SoundPlot error state, useLens
  - phase: 06-instrument-shell-atlas (plan 10)
    provides: the Inspector nearest-sites list
provides:
  - DataTable additive optional props sort, onSortChange, emptyTitle, emptyBody, errorTitle, errorBody (defaults unchanged); DataTableSort type
  - TableView, TABLE_COLUMNS, sortToDescriptor, descriptorToSort (src/features/explore/TableView.tsx)
  - useView hook and the View ToggleGroup (Map | Table) in AtlasHeader
  - Map/Table centre-slot swap under a ViewTransition keyed by view
  - "Show table" on the no-WebGL notice and on the sound plot error state; SoundPlotBoundary (render error boundary)
affects: [06-12, 06-13, 06-15, 06-18]

actuals:
  tokens: 15300
  tasks: 3
  commits: 4

tech-stack:
  added: []
  patterns:
    - "A shared component gains control by optional props whose absence keeps the old behaviour: sort given means controlled, sort absent means the internal useState(initialSort) path"
    - "A view is reached the way a visitor reaches it in e2e (open the map, press Table), because openExplore waits for a map instance that the Table view never builds"
    - "A row hover is the shared hoveredId; the row shows it through data-force-hover (the hover-state variant), because React Aria overwrites a passed data-hovered"

key-files:
  created:
    - dashboard-next/src/features/explore/TableView.tsx
    - dashboard-next/tests/unit/explore-show-table.test.tsx
  modified:
    - dashboard-next/src/features/instrument/DataTable.tsx
    - dashboard-next/src/features/instrument/index.ts
    - dashboard-next/src/features/explore/AtlasHeader.tsx
    - dashboard-next/src/features/explore/ExploreWorkspace.tsx
    - dashboard-next/src/features/explore/AtlasStage.tsx
    - dashboard-next/src/features/explore/SoundPlot.tsx
    - dashboard-next/tests/unit/data-table.test.tsx
    - dashboard-next/tests/e2e/explore.spec.ts
    - dashboard-next/tests/e2e/explore-keyboard.spec.ts

key-decisions:
  - "Controlled sort is decided by the presence of `sort`; `onSortChange` is also called in the self-sorting table, so an owner can observe without controlling"
  - "TableView pre-sorts rows by site id before DataTable sorts them, so equal keys keep a stable site-id order in both directions"
  - "The table shows a location-only site's Status cell with the dashed mark and the site's own status word; Evidence says 'Location only'"
  - "The skip link 'Skip to Atlas' targets the table section in the Table view (TableView takes the same id), so the link never dangles"
  - "The camera controls (Show all, Zoom in, Zoom out) render only in the place lens of the Map view; in the Table view there is no map to move"
  - "The Atlas header wraps (min-h 60, flex-wrap, actions ml-auto) and the workspace grid column is minmax(0, 1fr): with the View toggle the strip needs about 689 px, the column at 1280 px has 591, and the unwrapped strip widened the whole page by 98 px and resized the map on a Copy link press"
  - "A render error in the sound plot is caught by SoundPlotBoundary (reported once through features/monitoring, message never shown) and becomes the plot error state with Show table; the Atlas then draws no marks over it"

patterns-established:
  - "Show table is the one recovery action for every Atlas surface that cannot draw: ErrorState (retryLabel='Show table') and EmptyState (action) both call setView('table')"

requirements-completed: [ATLAS-06, ATLAS-01, ATLAS-04]

coverage:
  - id: D1
    description: "View ToggleGroup (Map | Table) pushes one history entry, swaps the centre slot, removes the Layout toggle and the camera controls in the Table view; the table shows exactly the filtered sites with 'Showing k of N sites'"
    requirement: "ATLAS-06"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore.spec.ts#table: rows select the same site as the map"
        status: pass
    human_judgment: false
  - id: D2
    description: "Seven columns in SORT_COLUMNS order; Evidence, Recording and the dashed location-only mark are computed from the contract and the audio manifest; Status sorts in HABITAT_STATUSES order; Recording sorts 1 or 0"
    requirement: "ATLAS-04"
    verification:
      - kind: unit
        ref: "tests/unit/data-table.test.tsx#TableView: the URL sort and the Status order (06-11)"
        status: pass
      - kind: e2e
        ref: "tests/e2e/explore.spec.ts#table: columns, evidence and recording are computed from the data"
        status: pass
    human_judgment: false
  - id: D3
    description: "Sort lives in the URL (history replace, default site:asc omitted), is restored on reload, and a column outside SORT_COLUMNS is refused"
    requirement: "ATLAS-06"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore.spec.ts#table: sort in the URL"
        status: pass
      - kind: unit
        ref: "tests/unit/data-table.test.tsx#refuses a column outside SORT_COLUMNS (T-06-11-01)"
        status: pass
    human_judgment: false
  - id: D4
    description: "DataTable controlled sort and custom copy; with no new props every pre-existing DataTable test passes unchanged"
    requirement: "ATLAS-06"
    verification:
      - kind: unit
        ref: "tests/unit/data-table.test.tsx#DataTable: controlled sort and custom copy (06-11)"
        status: pass
    human_judgment: false
  - id: D5
    description: "One tab stop in the grid, arrows, Home, End, Enter selects without moving focus, Space on the selected row clears it, Tab leaves"
    requirement: "ATLAS-06"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore-keyboard.spec.ts#table: one tab stop, arrows, Home, End, Enter"
        status: pass
    human_judgment: false
  - id: D6
    description: "Selection from the map, from the table and from the Inspector's nearest list update the ring, the Inspector and the URL together, with no console or page error across the Map/Table swaps (assumption A3)"
    requirement: "ATLAS-01"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore.spec.ts#selection sync: map, table and nearest list update the ring, Inspector and URL together"
        status: pass
    human_judgment: false
  - id: D7
    description: "Show table appears on the no-WebGL notice and on the sound plot error states (missing variance, render error); the table shows the workspace empty wording and Clear filters restores every site"
    requirement: "ATLAS-06"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore.spec.ts#table: without WebGL the map says so and Show table opens the same sites; #table: the empty state uses the site wording and clears the filters"
        status: pass
      - kind: unit
        ref: "tests/unit/explore-show-table.test.tsx"
        status: pass
    human_judgment: false
  - id: D8
    description: "Hover link: a row sets the shared hovered id and gives its row the panel-hover treatment; the mark ring on the other side cannot be seen in the same view"
    requirement: "ATLAS-01"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore.spec.ts#table: hovering a row sets the shared hover, and leaving gives it back"
        status: pass
    human_judgment: true
    rationale: "The map and the table are never on screen together (D-02), so the ring-follows-row half is only observable by a person who hovers a row, switches view and sees the hover state; the shared-store half is tested. Check on a local build."
  - id: D9
    description: "Map/Table crossfade smoothness (200 ms, instant under reduced motion) and the wrapped two-row header at 1280 px"
    verification: []
    human_judgment: true
    rationale: "Visual judgement; frame timing and screenshots are Phase 6 plan 18 (explore.visual baselines)"

duration: 200min
completed: 2026-10-24
---

# Phase 6 Plan 11: Table View, View Toggle and Show Table Summary

**The Atlas centre slot is now a Map | Table choice in the URL: the Phase 4 DataTable (made controllable by additive optional props, defaults untouched) shows the same filtered sites and selection in seven computed columns with sort in the URL, shared hover, full keyboard operation and the workspace empty wording, and "Show table" is the recovery action wherever the map or the sound plot cannot draw.**

## Performance

- **Tasks:** 3 (one tracer, one TDD, one auto)
- **Files:** 11 (2 created, 9 modified)
- **Commits:** 4 task commits (tracer 4f28ed6, RED 285e906, GREEN fcdf378, Task 3 1601e33) plus this summary

## Accomplishments

- **Tracer (Task 1, 4f28ed6).** `TableView`, the `View` ToggleGroup and `useView`, the `ViewTransition`-keyed centre slot, and the e2e "table: rows select the same site as the map" (history +1, the lens toggle gone, the row count equal to the filtered count, Enter on a row selects, Back on the Map the mark is pressed with its ring). The tracer gate (auto mode): the verify command passed before the commit and was re-run against the same code before expansion.
- **DataTable (Task 2, RED 285e906, GREEN fcdf378).** `sort` and `onSortChange` (controlled when `sort` is given) and `emptyTitle`, `emptyBody`, `errorTitle`, `errorBody`; the 25 pre-existing data-table tests pass unchanged. 10 new tests failed first. TableView maps the URL sort to the RAC descriptor and back (allowlisted by SORT_COLUMNS), sorts Status by HABITAT_STATUSES order and Recording by 1 or 0, and binds `onSelectionChange` (Space), hover and the workspace copy.
- **Fallbacks and sync (Task 3, 1601e33).** "Show table" on the no-WebGL notice (now an EmptyState) and on the plot's error state; a render error boundary around the sound plot; the empty state; the e2e for selection sync across map, table and nearest list with a console and page-error watch over the swaps; sort in the URL; the columns; the empty state; hover; no-WebGL; the table keyboard test.

## A3 outcome (ViewTransition over the WebGL canvas)

The centre slot is wrapped in a `ViewTransition` (`enter` and `exit` `motion-view`, `update` and `default` none, the same classes as the Inspector). The Map to Table to Map swaps in "selection sync" ran with the live canvas in the outgoing tree and raised no console error and no page error, and the map reloaded each time. A3 holds; no instant-swap fallback was needed. Under reduced motion `--duration-view` is 0 (tokens.css), which the swap inherits.

## Verification

| Command | Result |
|---------|--------|
| `npm run lint` | 0 errors, 20 warnings (the pre-existing 20; none in this plan's files) |
| `npm run typecheck` | clean |
| `npm test` (full unit suite) | 101 files, 1875 tests pass |
| `node scripts/check-feature-fence.mjs` / `check-contract-fence.mjs` (repo root) | OK / OK |
| `npx playwright test --project=e2e explore.spec.ts explore-keyboard explore-url explore-inspector reduced-motion` (production build with the e2e flags, private port 3191) | 88 passed on the build before the keyboard test fix; the keyboard table test then passed alone on the same build (this plan adds 8 e2e tests) |
| `git diff --stat dashboard-next/tests/e2e/fixtures.spec.ts-snapshots` | empty |

`tests/e2e/fixtures-route.spec.ts` (named in the plan's verify line) does not pass in this environment, before or after this plan: six tests (Direction switcher, Reduced motion toggle, switching keeps the other query parameters, and the three "pinned first column and the thumbs are filled in" tests) fail on an unmodified build of the base commit 03d285c as well, and a further handful of fixtures tests (agree cell, interactive legend, evidence cell, numerals) fail intermittently on both builds (a different one each run; the page hydrates slowly under software GL here). None of them concerns this plan's files. They were not touched.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The unwrapped Atlas header widened the page at 1280 px**
- **Found during:** Task 3 (explore-url "Copy link copies the address" began to fail)
- **Issue:** with the View toggle the header needs about 689 px, but the centre column at 1280 px (between the 289 px rail and the 400 px Inspector) has 591. The grid column had no minimum of zero, so the flex row grew to 1378 px; "Copy link" becoming "Link copied" resized the column by 11 px, which resized the map and wrote a camera to the URL after the copy.
- **Fix:** the header is `min-h` (not a fixed height), wraps, and keeps its actions right-aligned with `ml-auto`; the workspace grid column is `minmax(0, 1fr)`. The strip is two rows at 1280 px and one row from about 1440 px, as UI-SPEC allows ("the header wraps to two rows" when narrow).
- **Files modified:** AtlasHeader.tsx, ExploreWorkspace.tsx
- **Commit:** 1601e33

**2. [Rule 1 - Bug] DataTable never shows its empty state on its own**
- **Found during:** Task 3 (the empty-state e2e)
- **Issue:** `state="empty"` must be passed; with filters that match nothing the table rendered a bare header.
- **Fix:** TableView passes `state` from the row count.
- **Files modified:** TableView.tsx
- **Commit:** 1601e33

**3. [Rule 2 - Missing critical functionality] Sound plot render errors had no boundary**
- **Found during:** Task 3 (06-09 listed it as a gap)
- **Fix:** `SoundPlotBoundary` in SoundPlot.tsx and `plotFailed` in AtlasStage (no marks over the error). It reports once and never shows the message.
- **Files modified:** SoundPlot.tsx, AtlasStage.tsx
- **Commit:** 1601e33

**4. [Rule 3 - Blocking] Row hover cannot be passed as `data-hovered`**
- **Found during:** Task 2 (React Aria sets `data-hovered` itself and overwrites a passed value)
- **Fix:** the row carries `data-force-hover` (the `hover-state` variant already honours it, so the row gets the same `panel-hover` fill) and `data-site-hovered` for the test.
- **Files modified:** TableView.tsx
- **Commit:** fcdf378

### Additions within the plan's intent

- `tests/unit/explore-show-table.test.tsx` is a new file outside the plan's `files_modified` list, added to cover the plot error state and the boundary (neither is reachable from a fixture-mocked e2e).
- `useView` is exported from AtlasHeader.tsx beside `useLens`, because url-state.ts is outside this plan's files.
- The e2e helper `openTable` opens the map and presses Table, since `openExplore` waits for a map instance that a page opened on `?view=table` never builds.
- The keyboard test tolerates the DataTable's focusable scroll region as a tab stop before the grid (the seven columns do not fit the centre column without scrolling sideways), so "one tab stop" is asserted for the grid itself.

**Total deviations:** 4 auto-fixed (2 bugs, 1 missing critical, 1 blocking), 0 architectural. **Impact:** none on the plan's goals.

## Known Stubs

None that fake data. Documented gaps (not recorded in `.planning/WINDOWS.md`, which the orchestrator owns in this wave):

- **Sound lens without WebGL2.** `AtlasStage` still shows "This browser cannot draw the map." in both lenses (now with Show table), although UI-SPEC says By sound should still work (SVG, no WebGL). Making it work means giving `MarkLayer` a map-less mode; that is larger than this plan and was not attempted. File: dashboard-next/src/features/explore/AtlasStage.tsx.
- **Hover link across views.** The map and the table are never on screen together, so the ring-follows-row behaviour is only visible after switching view with the hover still held; the shared-store half is tested (see coverage D8).

## Threat Flags

None beyond the plan's register. T-06-11-01 (the sort column is allowlisted by the URL parser, and `descriptorToSort` refuses anything else), T-06-11-02 (every cell is React text from contract fields or the manifest) and T-06-11-03 (additive optional props with unchanged defaults; the existing DataTable tests pass unchanged and no fixtures baseline is touched) are implemented as planned.

## Issues Encountered

- `node_modules` and `public/maplibre/` were absent in the worktree: `npm ci` and `node scripts/copy-maplibre-worker.mjs` (no package changes).
- A stray `npmci.log` was written one directory too high at first and was deleted at once. A temporary base-commit worktree (and its server and build) was used to prove the fixtures-route failures pre-exist; it was removed, as were the scratch Playwright configs, the scratch specs, `test-results` and the logs.
- Playwright wrote a scratch config to dashboard-next only transiently; no scratch file is committed.

## Self-Check: PASSED

- Files: TableView.tsx, explore-show-table.test.tsx and this summary exist; the nine modified files are committed.
- Commits 4f28ed6, 285e906, fcdf378 and 1601e33 are in `git log` on `worktree-agent-a5f55829cf61501c9`, on top of the base 03d285c.
- STATE.md, ROADMAP.md and `.planning/WINDOWS.md` were not modified.
