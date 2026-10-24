---
phase: 06-instrument-shell-atlas
plan: 05
subsystem: ui
tags: [maplibre, semantic-zoom, hexagon, overlap-offsets, camera, reduced-motion, playwright, vitest]

requires:
  - phase: 06-instrument-shell-atlas (plan 03)
    provides: cameraRequest store (fit-bounds, center, zoom-by), url-state (selectCluster, useCamera), clusterAnnouncement
  - phase: 06-instrument-shell-atlas (plan 04)
    provides: deriveClusters, filterSites, FacetCard, FilterRail, hiddenSelected handling
provides:
  - geometry.ts: WORLD_MAX_ZOOM 4, CLUSTER_MAX_ZOOM 6, SITE_FLY_ZOOM 7, CLUSTER_FIT_MAX_ZOOM 15, FIT_PADDING, MARK_SPACING, HEXAGON_SIZE, hexagonPoints, hexagonPath, zoomLevelOf, parseDurationMs
  - offsets.ts: resolveOffsets, ringCapacity, Placed, Resolved (pure, shared by hexagons and sites)
  - atlas-copy.ts: markLabel, clusterLabel, markGroupLabel, OFFSET_CAPTION, TILES_FAILED
  - MarkLayer with three zoom levels (hexagons without names, hexagons with names, site marks), leader lines and crosses
  - AtlasStage cameraRequest consumer on --duration-atlas-fly, cluster fit, site fly-in, tiles-failed line, spread-apart caption
  - Atlas header Show all sites / Zoom in / Zoom out and a "Fly to {Place}" button on every Place row
  - --duration-atlas-fly token (600ms; 0ms in both reduced-motion blocks)
affects: [06-06, 06-07, 06-10, 06-11, 06-13, 06-15, 06-18]

actuals:
  tokens: 26000
  tasks: 3
  commits: 4

tech-stack:
  added: []
  patterns:
    - "Marks are DOM buttons positioned imperatively from map.project() plus a stored screen offset; offsets are resolved on moveend and when the marks change, never per frame"
    - "A CSS duration token is read from the surface root and parsed with its unit (the production minifier rewrites 600ms as .6s and 0ms as 0s)"
    - "Camera moves from controls go through the store's cameraRequest (consumed once per seq); the resulting moveend writes the camera to the URL like a gesture"
    - "A mark's 44 px hit area is a circle, so at the 24 px minimum spacing no neighbour reaches another mark's centre"

key-files:
  created:
    - dashboard-next/src/features/explore/geometry.ts
    - dashboard-next/src/features/explore/offsets.ts
    - dashboard-next/src/features/explore/atlas-copy.ts
    - dashboard-next/tests/unit/explore-geometry.test.ts
    - dashboard-next/tests/unit/explore-offsets.test.ts
  modified:
    - dashboard-next/src/features/explore/MarkLayer.tsx
    - dashboard-next/src/features/explore/AtlasStage.tsx
    - dashboard-next/src/features/explore/ExploreWorkspace.tsx
    - dashboard-next/src/features/explore/AtlasHeader.tsx
    - dashboard-next/src/features/explore/FacetCard.tsx
    - dashboard-next/src/features/explore/FilterRail.tsx
    - dashboard-next/src/styles/tokens.css
    - dashboard-next/tests/unit/tokens.test.ts
    - dashboard-next/tests/e2e/explore.spec.ts

key-decisions:
  - "The resolver lays groups out, then merges any groups whose placed marks come within the spacing and lays out again, until nothing is closer than the spacing; one pass (the plan's sketch) can leave two groups' rings closer than the spacing"
  - "Requested camera moves are not marked as URL-driven: the moveend after a fly writes lat, lng and z (history replace), so a copied link keeps the new view"
  - "A selected site that the filters hide is drawn on its own at the hexagon levels only when no hexagon holds it; otherwise the hexagon carries the ring"
  - "The tiles-failed line is sticky for the life of the Atlas (any non-fatal basemap error sets it)"

patterns-established:
  - "Hexagon level: one button per place with data-cluster, aria-pressed for the selected cluster, accessible name 'Place, n sites: a Degraded, ...; m location only'"
  - "Selection of a site below zoom 6 centres it at zoom 7 only when the selection arrives without a URL camera change (a Back or Forward follows its own entry's camera)"

requirements-completed: [ATLAS-02, ATLAS-04, ATLAS-01]

coverage:
  - id: D1
    description: "Below zoom 4 one hexagon per place with filtered sites carries the exact filtered count; from 6 site marks replace them; clicking a hexagon selects the cluster with one history push, no site, and flies into its sites"
    requirement: "ATLAS-02"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore.spec.ts#explore semantic zoom > semantic zoom: hexagons, cluster selection, sites"
        status: pass
    human_judgment: false
  - id: D2
    description: "The overlap resolver: strict grouping, id-ordered rings with ring capacities 6/12/18/25, no two marks closer than the spacing (seeded clouds of 2 to 60 points, three spacings, duplicates), input-order independence, anchors preserved"
    requirement: "ATLAS-02"
    verification:
      - kind: unit
        ref: "tests/unit/explore-offsets.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "The seven real region hexagons stay 48 px apart at the default fit of Atlas widths 752, 592 and 390; the 21 South Sulawesi sites spread into rings at zoom 7 with no pair under 24 px"
    requirement: "ATLAS-02"
    verification:
      - kind: unit
        ref: "tests/unit/explore-offsets.test.ts#resolveOffsets: the real contract"
        status: pass
    human_judgment: false
  - id: D4
    description: "In the browser, colliding hexagons are spread (leader lines, caption, centres at least 47 px apart), Florida Keys is reachable, and after the South Sulawesi fit every site is a separate mark at least 23 px from its nearest neighbour with leader lines and the caption"
    requirement: "ATLAS-02"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore.spec.ts#explore semantic zoom > colliding hexagons ... and > the 21 South Sulawesi sites ..."
        status: pass
    human_judgment: false
  - id: D5
    description: "Hexagon geometry (flat-top, circumscribed circle, equal sides, closed path), zoom thresholds and levels, and parseDurationMs for ms, s and minified forms"
    requirement: "ATLAS-02"
    verification:
      - kind: unit
        ref: "tests/unit/explore-geometry.test.ts"
        status: pass
    human_judgment: false
  - id: D6
    description: "--duration-atlas-fly is 600ms on the surface root and 0ms in both reduced-motion blocks (CSS), and computes to 0 in a reduced-motion browser where Zoom in is an instant jump"
    requirement: "ATLAS-02"
    verification:
      - kind: unit
        ref: "tests/unit/tokens.test.ts#motion"
        status: pass
      - kind: e2e
        ref: "tests/e2e/explore.spec.ts#explore camera controls > reduced motion jumps instead of flying, > the fly token is 600ms"
        status: pass
    human_judgment: false
  - id: D7
    description: "Zoom in and Zoom out move the live camera by one level; Show all returns to the world level; a place's Fly to button fits it without changing the selection; one matching site is centred at zoom 7; the buttons are at least 44 by 44"
    requirement: "ATLAS-02"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore.spec.ts#explore camera controls > zoom, show all and the place fly-to; > Show all centres a single matching site at zoom 7"
        status: pass
    human_judgment: false
  - id: D8
    description: "When basemap tiles fail the marks stay and one line reads 'Map tiles could not be loaded. Sites are still shown.', without the fatal notice"
    requirement: "ATLAS-02"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore.spec.ts#tiles failed: one line under the header, the marks stay"
        status: pass
    human_judgment: false
  - id: D9
    description: "Status is never colour alone on the map: each site mark's name has the status word, location-only adds the dash and 'location only', a hexagon's name lists the status counts and the location-only count"
    requirement: "ATLAS-04"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore.spec.ts#every contract site is a button; a location-only site says so in its name and draws dashed"
        status: pass
      - kind: e2e
        ref: "tests/e2e/explore.spec.ts#semantic zoom: hexagons, cluster selection, sites (hexagon names are matched by place label)"
        status: pass
    human_judgment: false
  - id: D10
    description: "The /explore page at the world, regions and sites levels has no serious or critical axe violation"
    verification:
      - kind: e2e
        ref: "scratch axe run (not committed) at three camera positions: 0 serious or critical"
        status: pass
    human_judgment: false
  - id: D11
    description: "Semantic zoom thresholds (4 and 6) feel right against the real clusters; hexagon place names do not collide with neighbours at region zoom; hexagon and strip legibility in the three directions (visual quality)"
    verification: []
    human_judgment: true
    rationale: "UI-SPEC unresolved row 'Semantic zoom thresholds' is a tuned visual judgement; no visual baseline for /explore exists yet (06-15 adds the fixtures section). Check on a local production build: world view into South Sulawesi and Florida Keys"

duration: 95min
completed: 2026-10-24
status: complete
---

# Phase 6 Plan 05: Semantic Zoom, Overlap Offsets and Camera Controls Summary

**The Atlas now reads as seven region hexagons with exact filtered counts at world zoom, place names from zoom 4, and site marks from zoom 6; a hexagon click selects its cluster and flies in, colliding hexagons and the stacked South Sulawesi sites are spread by one deterministic ring resolver with leader lines and a stated caption, and Zoom in, Zoom out, Show all, per-place Fly to and a site fly-in all run on the 600 ms fly token (a jump under reduced motion).**

## Performance

- **Duration:** about 95 min
- **Tasks:** 3 (one tracer, one TDD, one auto)
- **Files:** 14 (5 created, 9 modified)
- **Commits:** 4 task commits (tracer, RED, GREEN, camera controls) plus this summary

## Accomplishments

- **Tracer (Task 1, a6ab030).** `geometry.ts`, the hexagon glyph (ground fill, 2 px ink outline, casing, count in the data face, 6 px proportion strip in ordinal order by counts only, place name with a 4 px halo at the regions level), the zoom-level switch in `MarkLayer`, the `cameraRequest` consumer in `AtlasStage` on `--duration-atlas-fly`, a cluster fit (48 px padding, `maxZoom` 15), the cluster announcement from the filtered count, and the e2e "semantic zoom". The tracer's verify was run before the commit and again on the next build (auto mode, `workflow.auto_advance`) before the expansion tasks were committed: both passed, so expansion went ahead.
- **Resolver (Task 2, RED 859a7f7, GREEN 68aa3ec).** `resolveOffsets` with strict grouping, id-ordered rings of capacity 6, 12, 18, 25, a fixed start angle straight up, and a merge-until-stable loop. 14 unit tests, including the seven real centroids at three widths and the 21 South Sulawesi sites. `MarkLayer` resolves hexagons (48 px) and site marks (24 px, 32 px on coarse pointers) separately on `moveend`, draws a 1 px ink leader line to a 6 px ink cross, and reports "something is displaced" so `AtlasStage` shows the caption.
- **Camera controls (Task 3, b348e23).** Three 44 x 44 icon buttons with tooltips in the Atlas header, a `Locate` "Fly to {Place}" button at the end of every Place row (through a new `rowAction` slot on `FacetCard`), a site fly-in to zoom 7 when a site is selected below zoom 6, Show all centring a single match at zoom 7, and the tiles-failed line.

## Verification

| Command | Result |
|---------|--------|
| `npx vitest run tests/unit/explore-offsets.test.ts tests/unit/explore-geometry.test.ts tests/unit/tokens.test.ts` | 14 + 8 + token tests passed |
| `npm test` (full unit suite) | 96 files, 1767 tests passed |
| `npm run typecheck` | clean |
| `npm run lint` | 0 errors, 20 warnings (the pre-existing 20; none in explore files) |
| `npx playwright test tests/e2e/explore.spec.ts tests/e2e/explore-url.spec.ts` (production build, private port 3185) | 25 passed (9 explore-url, 16 explore) |
| `npx playwright test tests/e2e/reduced-motion.spec.ts tests/e2e/fixtures-route.spec.ts` | 161 passed |
| `grep -c "\-\-duration-atlas-fly" src/styles/tokens.css` | 3 |
| `grep -c "resolveOffsets" MarkLayer.tsx` | 3 |
| `grep -c "Fly to" FilterRail.tsx` / `grep -c "Show all sites" AtlasHeader.tsx` | 2 / 1 |

The e2e ran against a private port (3185) with a scratch Playwright config and a scratch screenshot/axe spec, all deleted afterwards along with `test-results`. The `--project=e2e` form named in the plan was run through that scratch config (same project definition, no webServer block, so it never reused another agent's server).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The fly token is minified, so `parseFloat` read 600ms as 0.6**
- **Found during:** Task 3 (the reduced-motion e2e read `0s` where the test expected `0ms`; the default test read `.6s`)
- **Issue:** the production CSS minifier rewrites `--duration-atlas-fly: 600ms` as `.6s` and `0ms` as `0s`. `parseFloat` of `.6s` is 0.6, so every camera move would have run for 0.6 ms (an invisible jump) in a production build. The plan's own "parse to ms" instruction does not say to read the unit.
- **Fix:** `parseDurationMs` in `geometry.ts` reads `ms` and `s` (and returns 0 for anything else), used by `flyMs`; unit tests cover `600ms`, `.6s`, `0.6s`, `0s`, junk; the e2e helper converts the same way.
- **Files modified:** src/features/explore/geometry.ts, AtlasStage.tsx, tests/unit/explore-geometry.test.ts, tests/e2e/explore.spec.ts
- **Commit:** b348e23

**2. [Rule 1 - Bug] A neighbour's square hit area covered a displaced mark's centre**
- **Found during:** Task 2 (Playwright reported `ind_N1` intercepting the click on `ind_D1`)
- **Issue:** a 44 px square `::after` reaches 31 px on the diagonal, so at the 24 px spacing the next mark's hit area covered this mark's own centre and a click on it selected the neighbour.
- **Fix:** the site hit area is a 44 px circle (`after:rounded-full`, radius 22 under the 24 px spacing), so every mark centre is hit by its own mark only (UI-SPEC exemption E-1 keeps the overlap elsewhere).
- **Files modified:** src/features/explore/MarkLayer.tsx
- **Commit:** 68aa3ec

**3. [Rule 1 - Bug] One layout pass can leave two groups' rings closer than the spacing**
- **Found during:** Task 2 (design, before the RED run: the plan's required test "never leaves two marks closer than the spacing" cannot hold for independently laid-out groups)
- **Fix:** after laying every group out, any two groups whose placed marks are closer than the spacing are merged and laid out again, until stable (one group at worst, which the ring construction keeps apart by design). The result is still a pure, order-independent function of the input.
- **Files modified:** src/features/explore/offsets.ts
- **Commit:** 68aa3ec

**4. [Rule 3 - Blocking] The 06-04 filter e2e tests counted site marks at the default camera**
- **Found during:** Task 1
- **Issue:** the default camera is now the world level (hexagons, no site buttons), so two 06-04 tests that count `button[data-mark]` against the contract's site count would fail.
- **Fix:** those tests open (or `goto`) a camera at the sites level (`lat=0&lng=0&z=6`, built from `CLUSTER_MAX_ZOOM`). Their assertions are unchanged.
- **Files modified:** tests/e2e/explore.spec.ts
- **Commit:** a6ab030

### Additions within the plan's intent

- `parseDurationMs`, `zoomLevelOf`, `ZoomLevel` and `FIT_PADDING` in `geometry.ts` (the plan lists the constants and the hexagon functions only).
- `MarkLayer` takes `clusterId`, `onSelectCluster`, `hiddenSelected` and `onDisplacedChange` props; `AtlasStage` takes `clusterId` and `onSelectCluster`. `markName` moved to `atlas-copy.ts` as `markLabel` (no other importer existed).
- Requested camera moves (hexagon fit, header buttons, Fly to) are deliberately not wrapped in the 06-03 programmatic-move flag: that flag would suppress the URL write of the new camera, and the animated move ends after the synchronous flag is cleared anyway. The camera is written once on the resulting `moveend` (history replace), so a copied link keeps the view.
- The selected-site fly-in skips a selection that arrives together with a URL camera change (Back and Forward follow their own entry's camera) and the first render (a restore).
- `SelectionAnnouncer` takes the filtered sites: a cluster announcement reads "Selected cluster {Place}, {n} sites." with the filtered count, read once when the cluster becomes selected.
- A selected site hidden by the filters whose place has no hexagon is drawn on its own at the hexagon levels (the plan's prohibition: the selected site stays drawn).
- E2E beyond the two named tests: the reduced-motion jump and the token values in a production build, Show all on a single match, and the 44 x 44 size of the three header buttons.

**Total deviations:** 4 auto-fixed (3 bugs, 1 blocking), 0 architectural. **Impact:** none on the plan's goals; the token-unit fix is the one that would have silently disabled all camera animation in production.

## TDD Gate Compliance

Task 2: `test(06-05)` 859a7f7 failed on a missing module (the whole file), then `feat(06-05)` 68aa3ec made all 14 tests pass. Task 1 is a tracer with e2e verification as specified; Task 3 is an auto task.

## Known Stubs

- The hexagon "Locate" and header buttons act on the place lens only; the By-sound lens and its toggle arrive in 06-11 (the header shows the camera controls unconditionally for now, because only the place lens exists). File: dashboard-next/src/features/explore/AtlasHeader.tsx. Not recorded in `.planning/WINDOWS.md` (a shared file the orchestrator owns in this wave).
- The "select a site below zoom 6 flies to zoom 7" rule is implemented in `AtlasStage` but, as the plan states, its e2e belongs to 06-10 (the Inspector's nearest list is the first surface that can select a site from a low-zoom camera). Not asserted here.
- The keyboard model of the mark layer is still the 06-01 one (one tab stop, Tab to reach a mark); the arrow-key cone navigation, Home, End and Escape of UI-SPEC "Keyboard (one composite)" are not in this plan's files.

## Threat Flags

None beyond the plan's register. T-06-05-01 (union-find plus an all-pairs check, run on `moveend` and when the marks change, never per frame; 54 marks), T-06-05-02 (only slugs from `deriveClusters` over the contract reach the camera; the cluster request looks the slug up and returns when it is unknown) and T-06-05-03 (a non-fatal tile error keeps the marks and shows one line; `isFatalMapError` still routes to the no-map notice) are implemented as planned.

## Issues Encountered

- `node_modules` was absent in the worktree; `npm ci` from the committed lockfile was run (no package changes).
- Playwright's `--project=e2e` with the repo config would start its own `next build && next start` on port 3100; a scratch config pointed at a server started by hand on port 3185 instead, so the shared port was never touched.
- With the token now parsed correctly, a camera fly really takes 600 ms, so an e2e that measures mark positions must wait for the fly to end (offsets are resolved on `moveend`; mid-flight the marks follow the camera with the previous offsets and can briefly overlap). The new South Sulawesi test waits for `isMoving()` to be false.
- The fixtures route (`MotionSection`, `TokensSection`) still lists four duration tokens; the fifth is covered by `tokens.test.ts` and could be added to the fixtures section in 06-15.

## Self-Check: PASSED

- Files: geometry.ts, offsets.ts, atlas-copy.ts, explore-geometry.test.ts, explore-offsets.test.ts and this summary exist in the worktree; the nine modified files are committed.
- Commits: a6ab030, 859a7f7, 68aa3ec, b348e23 exist on `worktree-agent-ac8f17d726863f456`.
- STATE.md, ROADMAP.md and `.planning/WINDOWS.md` were not modified; the scratch Playwright config, the scratch spec, `test-results` and the logs were deleted.
