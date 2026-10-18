---
phase: 06-instrument-shell-atlas
plan: 02
subsystem: design-gate
tags: [mockups, gate-board, atlas, spectrogram, contract-data, playwright]
requires:
  - contracts/bucket (contract v2, sites, embeddings)
  - dashboard-next/src/data (audio manifest, citations)
  - dashboard-next/src/styles/tokens.css (three direction blocks)
provides:
  - "D-04 gate board: mockups/index.html with the Atlas default beside Sound-space First, Specimen Drawer, The Score, Investigation Docket, plus Nocturne and Poster variants"
  - "build-gate-board.mjs generator with --only, --no-capture and the --check gate"
affects: [06-18 (owner review of alternatives)]
tech-stack:
  added: []
  patterns:
    - "every printed number is looked up in a computed-value table (buildTable); an unknown key throws"
    - "generator imports the app's own status-shapes.ts and spec.ts so geometry and spectrogram spec are the real ones"
key-files:
  created:
    - .planning/phases/06-instrument-shell-atlas/mockups/build-gate-board.mjs
    - .planning/phases/06-instrument-shell-atlas/mockups/index.html
    - .planning/phases/06-instrument-shell-atlas/mockups/atlas-default.html
    - .planning/phases/06-instrument-shell-atlas/mockups/atlas-default-nocturne.html
    - .planning/phases/06-instrument-shell-atlas/mockups/atlas-default-poster.html
    - .planning/phases/06-instrument-shell-atlas/mockups/sound-space-first.html
    - .planning/phases/06-instrument-shell-atlas/mockups/specimen-drawer.html
    - .planning/phases/06-instrument-shell-atlas/mockups/the-score.html
    - .planning/phases/06-instrument-shell-atlas/mockups/investigation-docket.html
    - .planning/phases/06-instrument-shell-atlas/mockups/README.md
    - .planning/phases/06-instrument-shell-atlas/mockups/.gitattributes
    - ".planning/phases/06-instrument-shell-atlas/mockups/captures/ (12 PNGs)"
  modified: []
decisions:
  - "Atlas default is the build target; the board is recorded for the owner's review in 06-18 (autonomous run proceeds on the default)"
requirements: [ATLAS-01]
status: complete
duration: ~1h
completed: 2026-10-18
actuals:
  tokens: 20000
  tasks: 3
  commits: 3
---

# Phase 6 Plan 02: Design-gate board Summary

The D-04 gate board: the Atlas default and four structural alternatives as static HTML generated from the real contract, with 12 PNG captures and a `--check` gate that proves nothing on them was typed by hand.

## What was built

- **Generator** (`build-gate-board.mjs`): loads contract v2, verifies `sites.json` and `embeddings.f32` against the manifest sha256 and byte length (T-06-02-01), decodes float32-le, parses the three direction blocks from tokens.css, imports `status-shapes.ts` and `spec.ts`, computes the magma table from d3-scale-chromatic. STFT per the Phase 4 spec (1024 Hann, hop 256, fixed -120 to -50 dB) for each committed excerpt, downsampled to 192 x 64 and embedded as base64 levels.
- **Boards**: Atlas default (rail, hexagon cluster Atlas, Inspector site view of ind_H1, Bench with real spectrogram), Sound-space First (equal-unit plot, method line, tray, minimap, nearest list, brushed listening queue), Specimen Drawer (one tile per contract site, similarity rank only, "Grouped by label" panel, location-only row), The Score (healthy and degraded pair as two staves, shared axis, one playhead, margin with recording date and recorder-clock time), Investigation Docket (three steps with frozen URLs and contract version, local-only statement).
- **Variants and index**: Atlas default in Nocturne and Poster tokens at 1440; `index.html` with one card per board (capture, link, requirements, integrity checks) and the line "Atlas is the build target unless the owner picks an alternative at the Phase 6 review."
- **Captures**: five boards at 1440 and 768, two variants at 1440 (12 PNGs).

## Verification

- `node .../build-gate-board.mjs --check` exits 0: 8 pages byte-identical to a fresh render, 264 computed values recomputed from a second independent file read, no banned phrase, no typed count.
- Gate proof: after appending one character to `atlas-default.html`, `--check` exited **1**; after `build-gate-board.mjs --no-capture` restored it, `--check` exited **0**.
- Counts: drawer canvases 9 (equals manifest excerpts), Atlas default 1, Score 2; 12 PNGs, 5 at 768; `grep -rl mockups dashboard-next/src` prints nothing; no change under dashboard-next/.
- Every `data-rank` element is a bare integer (5 on Sound-space First, 47 on Specimen Drawer).

## Deviations from Plan

### Auto-fixed / additions

**1. [Rule 2 - Missing critical functionality] LF line endings pinned**
- **Found during:** Task 1 commit (git warned LF would become CRLF on checkout, which would break byte-for-byte `--check`)
- **Fix:** added `mockups/.gitattributes` (`* text eol=lf`, `*.png binary`) and `--check` normalises CRLF when reading pages. Both are inside the plan's mockups directory.
- **Commit:** 34f3025

**2. [Rule 3 - Blocking] dashboard-next dependencies installed in the worktree**
- `npm ci --ignore-scripts` in the worktree's `dashboard-next` (lockfile install, no new packages; node_modules is gitignored).

**3. Interpretation notes (no behavior change)**
- Sound-space First also shows the UI-SPEC brushed-region listening queue (brush box is a fixed fraction of the plot extent; membership counts are computed and cross-checked against the table).
- At 1440 world zoom two cluster hexagons (Caribbean Coast and Florida Keys) would overlap, so the Atlas applies the spec's deterministic spread with leader lines and prints the spread caption only when something moved.
- Below 1024 the Bench is rendered as a section after the Inspector (the Bench is not duplicated, to keep exactly one canvas on the page).

## Known Stubs

None intended. The basemap is deliberately not drawn (plain graticule, stated on each board); the pages are throwaway mockups, not shipped features.

## Threat Flags

None. The pages request web fonts from fonts.googleapis.com when opened (T-06-02-03, accepted); inline scripts only draw canvases (T-06-02-04, accepted).

## Notes for the owner

- Needs Node 22.18 or newer (imports the app's `.ts` modules directly) and `npm ci` in `dashboard-next`.
- Captures use Google Fonts when reachable and fall back to system fonts otherwise.
- Human check outstanding (by design, D-04): open `mockups/index.html` and judge the alternatives; the decision belongs to the 06-18 review.

## Self-Check: PASSED

- Files present: generator, 8 HTML pages, README, .gitattributes, 12 PNGs (verified by `ls`/`test -s`).
- Commits present: ed6e34c, 99ec4fd, 34f3025.
