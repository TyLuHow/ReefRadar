---
phase: 06-instrument-shell-atlas
plan: 07
subsystem: ui
tags: [keyboard, roving-tabindex, cone-navigation, label-chip, hover-link, hit-testing, playwright, vitest]

requires:
  - phase: 06-instrument-shell-atlas (plan 03)
    provides: useSelection (selectSite, selectCluster, clearSelection), the explore store (hoveredId, setHovered, requestCamera), SelectionAnnouncer
  - phase: 06-instrument-shell-atlas (plan 05)
    provides: MarkLayer with semantic zoom levels, overlap offsets and 44 px circular hit areas, atlas-copy.ts, the camera request channel
provides:
  - cone-nav.ts: nextByCone, firstById, lastById, nearestMark (pure, id-ordered, deterministic)
  - LabelChip: the shared aria-hidden label chip in the Tooltip box
  - atlas-copy.ts: chipText, clusterChipText
  - MarkLayer keyboard map (arrows, Home, End, Escape; Enter and Space as the button click), roving tab stop, hover ring through hoveredId, nearest-centre presses (E-1)
  - tests/e2e/explore-keyboard.spec.ts (later plans extend it)
affects: [06-08, 06-10, 06-11, 06-15, 06-17]

actuals:
  tokens: 24000
  tasks: 3
  commits: 4

tech-stack:
  added: []
  patterns:
    - "One delegated handler set on the mark group (keydown, focus, pointer move/out, press capture, click) instead of listeners per mark"
    - "Roving tab stop held as { key, selection }: valid only for the selection it was chosen under, so a new selection returns the stop to the selected mark"
    - "A press is resolved at pointerdown (capture) to the nearest centre within 22 px and acted on at click, so a drag still wins over a click"
    - "The chip is always mounted, aria-hidden, and toggled by visibility plus opacity on --duration-base; its anchor lives in state and is refreshed at moveend"

key-files:
  created:
    - dashboard-next/src/features/explore/cone-nav.ts
    - dashboard-next/src/features/explore/LabelChip.tsx
    - dashboard-next/tests/unit/explore-cone-nav.test.ts
    - dashboard-next/tests/e2e/explore-keyboard.spec.ts
  modified:
    - dashboard-next/src/features/explore/MarkLayer.tsx
    - dashboard-next/src/features/explore/atlas-copy.ts

key-decisions:
  - "Enter and Space are not intercepted: a focused button's own click selects through the same path as a press, so there is one selection code path. A keyboard click (detail 0) is never treated as the end of a drag"
  - "Arrow navigation considers only marks inside the map container (plus the current mark), so focus never moves to a mark the visitor cannot see; Home and End use every mark of the level, so they do not depend on the camera"
  - "A mark that takes keyboard focus beyond the map edge is brought into view with a centre request at the current zoom (focus must not be obscured)"
  - "MapLibre's canvas (tabindex 0, role region 'Map') is taken out of the tab order: its keyboard handler is off, so it was a dead stop in front of the marks"
  - "Cone navigation keys are the entry keys ('site:...' and 'cluster:...'), so at the hexagon levels clusters sort before orphan site marks and both orders stay stable"

patterns-established:
  - "Hover link: pointer over a mark sets hoveredId to its site id or cluster slug at once; the 32 px ink ring reads hoveredId, so 06-11's table rows can set the same id"
  - "Touch: lastPointerType 'touch' suppresses hover and the focus chip; the press still selects"

requirements-completed: [ATLAS-01, ATLAS-02]

coverage:
  - id: D1
    description: "The mark layer is one tab stop; arrows move focus to a mark without selecting or touching the URL; Enter selects, keeps focus and announces 'Selected ...'; Escape clears the selection and keeps focus; Tab leaves the group"
    requirement: "ATLAS-01"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore-keyboard.spec.ts#marks: one tab stop, arrows, Enter, Escape"
        status: pass
    human_judgment: false
  - id: D2
    description: "nextByCone boundaries (30, 45 and 46 degrees on all four arrows), nearest wins, id tie-break, null for empty, unknown and coincident; firstById and lastById in code-point order; nearestMark radius inclusive, id tie-break, null when none is near"
    requirement: "ATLAS-01"
    verification:
      - kind: unit
        ref: "tests/unit/explore-cone-nav.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "Focus shows one aria-hidden chip whose text equals '{site_id} · {Status} · {Dataset}' computed from the contract, with no audio, image or canvas inside; hover shows it after the delay with a 32 px ring and leaving removes both; Home and End focus the first and last site id and select nothing"
    requirement: "ATLAS-01"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore-keyboard.spec.ts#marks: chip on focus and hover, Home and End"
        status: pass
    human_judgment: false
  - id: D4
    description: "Where two marks 28 to 38 px apart have overlapping hit areas, a press 35 percent along goes to the first and one 65 percent along goes to the second, and focus follows the selected mark (E-1)"
    requirement: "ATLAS-02"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore-keyboard.spec.ts#marks: where hit areas overlap, a press goes to the nearest centre"
        status: pass
    human_judgment: false
  - id: D5
    description: "A touch tap selects a mark and never shows the chip (D-09)"
    requirement: "ATLAS-01"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore-keyboard.spec.ts#marks: a tap selects and never shows the chip"
        status: pass
    human_judgment: false
  - id: D6
    description: "The /explore page with a chip showing has no serious or critical axe violation"
    verification:
      - kind: e2e
        ref: "scratch axe run at z10 with a focused mark (not committed): 0 serious or critical"
        status: pass
    human_judgment: false
  - id: D7
    description: "Chip placement and the hover ring feel right against real tiles: chip above the mark, flipped below at the top edge, clamped at the sides; ring legible on the basemap; arrow movement across dense Florida Keys and South Sulawesi marks feels predictable (visual and feel judgement)"
    verification: []
    human_judgment: true
    rationale: "Tuned visual and interaction feel; no visual baseline for /explore exists yet (06-15 adds the fixtures section). Check on a local production build with real tiles"

duration: 75min
completed: 2026-10-24
status: complete
---

# Phase 6 Plan 07: Mark Keyboard, Label Chip and Nearest-Centre Presses Summary

**The map marks are now a complete keyboard and pointer instrument: one tab stop with spatial arrow navigation (45 degree cone, nearest wins, ties by id), Home and End, Enter to select, Escape to clear, an aria-hidden label chip on hover (300 ms) or focus with no sound or thumbnail, a hover ring linked through the shared hovered id, and presses where hit areas overlap resolved to the nearest centre.**

## Performance

- **Duration:** about 75 min
- **Tasks:** 3 (one tracer, one TDD, one auto)
- **Files:** 6 (4 created, 2 modified)
- **Commits:** 4 task commits (tracer, RED, GREEN, chip and hover) plus this summary

## Accomplishments

- **Tracer (Task 1, f493e39).** `cone-nav.ts` (`nextByCone`, `firstById`, `lastById`) and a keyboard map on the `MarkLayer` group: arrows, Home, End, Escape, with a roving tab stop that follows focus and returns to the selected mark when the selection changes. The e2e "one tab stop, arrows, Enter, Escape" proves Tab in and Tab out of the group, an arrow that never touches the URL, Enter that selects and keeps focus with the live region reading "Selected ...", and Escape that clears and keeps focus. The tracer's verify was re-run on the next build (and with the rest of the explore specs) before the expansion tasks were committed: it passed, so expansion went ahead.
- **Pure functions (Task 2, RED edc961e, GREEN 7c021f2).** `explore-cone-nav.test.ts` (12 tests) first failed on the three `nearestMark` cases, then `nearestMark` made it pass. The tracer already carried the cone and ordering functions it needed, so the RED run failed only for the new function.
- **Chip, hover and presses (Task 3, 1aa2f20).** `LabelChip` (Tooltip box, aria-hidden, status shape plus text, flipped below at the top edge, clamped to the layer, opacity on `--duration-base`), `chipText` and `clusterChipText`, hover through `hoveredId` with a 32 px ink ring (a hexagon gets a hexagonal ring), focus chip at once, none after touch, and a capture-phase press resolver that sends a press to the mark with the nearest centre within 22 px. The per-mark pointer handlers were replaced by one handler set on the group.

## Verification

| Command | Result |
|---------|--------|
| `npx vitest run tests/unit/explore-cone-nav.test.ts` | 12 passed |
| `npm test` (full unit suite) | 1798 passed |
| `npm run typecheck` | clean |
| `npm run lint` | 0 errors, 20 warnings (the pre-existing 20; none in explore files) |
| `npx playwright test tests/e2e/explore-keyboard.spec.ts tests/e2e/explore.spec.ts` (production build, private port 3187) | 20 passed (4 keyboard, 16 explore) |
| `npx playwright test tests/e2e/explore-url.spec.ts tests/e2e/explore-inspector.spec.ts tests/e2e/explore-keyboard.spec.ts` | 15 passed |
| `grep -c nextByCone MarkLayer.tsx` / `grep -c nearestMark MarkLayer.tsx` / `grep -c aria-hidden LabelChip.tsx` | 2 or more / 2 or more / 2 |
| `grep -c "export function" cone-nav.ts` | 4 |

The e2e ran against a private port (3187) with a scratch Playwright config pointing at a server started by hand; the config, `test-results`, a scratch axe spec and the logs were deleted afterwards.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical functionality] MapLibre's canvas was a dead tab stop in front of the marks**
- **Found during:** Task 1 (Tab from the Atlas header landed on `<canvas tabindex="0" role="region" aria-label="Map">`, not on a mark)
- **Issue:** the plan states one Tab from the header reaches a mark. MapLibre sets the canvas to `tabindex="0"` for its own keyboard handler, which 06-01 turned off, so the stop had no keys behind it.
- **Fix:** `MarkLayer` sets the canvas to `tabindex="-1"` while mounted (restores it on unmount). The marks are the one tab stop of the map.
- **Files modified:** dashboard-next/src/features/explore/MarkLayer.tsx
- **Commit:** f493e39

**2. [Rule 2 - Missing critical functionality] A mark focused beyond the map edge took focus out of sight**
- **Found during:** Task 1 (the default tab stop is the first mark by site id, which is usually off screen at a sites-level camera; Home and End land anywhere)
- **Fix:** arrows consider only marks inside the map container (plus the current one), and a mark that receives focus outside the container is brought into view by a `center` camera request at the current zoom (the existing 06-03 channel; the resulting `moveend` writes the camera to the URL like any gesture).
- **Files modified:** dashboard-next/src/features/explore/MarkLayer.tsx
- **Commit:** f493e39

**3. [Rule 1 - Bug] A stale drag origin made a keyboard click look like the end of a drag**
- **Found during:** Task 1 (design: `endsDrag` compares the click position to the last pointerdown; Enter and Space produce a click at (0, 0))
- **Fix:** a click with `detail === 0` (no pointer behind it) is never a drag end.
- **Files modified:** dashboard-next/src/features/explore/MarkLayer.tsx
- **Commit:** f493e39

**4. [Rule 3 - Blocking] The plan's lint rule rejected reading offsets during render**
- **Found during:** Task 3 (`react-hooks/refs`: computing the chip position from the offsets ref in render)
- **Fix:** the chip's anchor is part of the chip state, set when it is shown and refreshed in `recompute` at each moveend, after the new offsets are stored.
- **Files modified:** dashboard-next/src/features/explore/MarkLayer.tsx
- **Commit:** 1aa2f20

### Additions within the plan's intent

- Enter and Space are the button's native click, not a keydown branch (one selection path; the plan's prose "selects and keeps focus" holds, and the e2e proves it).
- Keys with Ctrl, Meta, Alt or Shift are left to the browser (Alt+Left is Back); Escape is only handled while something is selected, so it can still reach dialogs.
- The chip shows the status shape (a `StatusMark`) ahead of its text, as the plan's "status shape and word" says; its text content equals `chipText`.
- A hovered hexagon gets a hexagonal 2 px ink ring (the 32 px circle does not fit a 44 px hexagon).
- Positions for the cone are keyed by entry key (`site:...`, `cluster:...`), not bare ids; the unit tests use plain ids because the functions are generic over string keys.

**Total deviations:** 4 auto-fixed (1 bug, 2 missing critical, 1 blocking), 0 architectural. **Impact:** none on the plan's goals; the canvas tab stop would have broken the "one Tab reaches a mark" acceptance.

## TDD Gate Compliance

Task 2: `test(06-07)` edc961e failed on three `nearestMark` tests (not a function), then `feat(06-07)` 7c021f2 made all 12 pass. The cone and ordering tests passed at RED because the tracer (a different task) had already implemented those functions it needed. Task 1 is a tracer with e2e verification as specified; Task 3 is an auto task.

## Known Stubs

None. (`hoveredId` is read and written here; the table-row side of the link arrives with the Table in 06-11, which only needs to call `setHovered` with a site id. Not a stub in this plan's surface.)

## Threat Flags

None beyond the plan's register. T-06-07-01 (chip text is contract fields rendered as React text), T-06-07-02 (cone navigation and nearest-centre are O(n) over at most 54 marks per key or press, one handler set on the group) and T-06-07-03 (one roving tab stop, chip aria-hidden so names are not doubled) are implemented as planned.

## Issues Encountered

- `node_modules` was absent in the worktree; `npm ci` from the committed lockfile was run (no package changes).
- `public/maplibre/` (the MapLibre worker, copied by `prebuild`) was missing when the first server started, so MapLibre logged "Worker failed to load" and the existing A3 test (which asserts no console errors) failed. It was an environment problem, not a code one: running `node scripts/copy-maplibre-worker.mjs` and restarting `next start` made all 20 specs pass. The directory is untracked build output.
- The build type-checks `tests/`, so the RED unit test was parked outside the repo while the tracer was built, then restored for Task 2.

## Self-Check: PASSED

- Files: cone-nav.ts, LabelChip.tsx, explore-cone-nav.test.ts, explore-keyboard.spec.ts and this summary exist in the worktree; MarkLayer.tsx and atlas-copy.ts changes are committed.
- Commits: f493e39, edc961e, 7c021f2, 1aa2f20 exist on `worktree-agent-ac1e2641522f1bc73`.
- STATE.md, ROADMAP.md and `.planning/WINDOWS.md` were not modified; the scratch Playwright config, the scratch spec, `test-results` and the logs were deleted.
