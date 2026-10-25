---
phase: 06-instrument-shell-atlas
plan: 09
subsystem: ui
tags: [sound-space, pca-projection, morph, css-transition, tray, reduced-motion, playwright, vitest]

requires:
  - phase: 06-instrument-shell-atlas (plan 05)
    provides: geometry.ts (parseDurationMs, hexagons, zoom levels), offsets, the camera request channel, atlas-copy.ts
  - phase: 06-instrument-shell-atlas (plan 07)
    provides: MarkLayer roving keyboard, hoveredId, LabelChip, nearest-centre presses
provides:
  - geometry.ts: PROJECTION_PADDING, fitProjection, TRAY_MIN_PLOT_WIDTH, trayPlacement
  - atlas-copy.ts: projectionFacts, axisTitle, methodLine, VARIANCE_MISSING, METHODS_LINK_*, trayHeading, TRAY_EXPLAINER, TRAY_EMPTY, soundAnnouncement, PLACE_ANNOUNCEMENT, oneSiteLine, SOUND_GROUP_LABEL
  - SoundPlot: zero lines, axis titles, always-on method line, not-positioned tray, loading, empty, one-site and error states
  - --duration-atlas-morph token (700ms; 0ms in both reduced-motion blocks)
  - By place / By sound ToggleGroup (aria-label Layout), useLens hook, MarkLayer lens morph, basemap fade, frozen camera in the sound lens
affects: [06-10, 06-11, 06-13, 06-15, 06-18]

actuals:
  tokens: 52000
  tasks: 3
  commits: 4

tech-stack:
  added: []
  patterns:
    - "The morph is a CSS transform transition that exists only while the layer carries data-morphing: set the attribute, flush style, switch the position lens, write every transform in one pass, clear the attribute on a timer read from the token"
    - "Marks of both lenses stay mounted during the glide (hexagons fade, sites glide); a lens-change is detected in render (state adjusted during render) so the first committed frame already has them"
    - "Sound geometry is measured from the DOM (data-plot-area, data-tray-mark) and re-read by a ResizeObserver and a captured scroll listener; MarkLayer and SoundPlot call the same fitProjection over the same box"
    - "The sound lens puts the map (z-10, pointer-events none) over the plot (z-0) so marks sit above the zero lines and the tray rows beneath stay clickable; marks opt back in to pointer events"

key-files:
  created:
    - dashboard-next/src/features/explore/SoundPlot.tsx
  modified:
    - dashboard-next/src/features/explore/MarkLayer.tsx
    - dashboard-next/src/features/explore/AtlasStage.tsx
    - dashboard-next/src/features/explore/AtlasHeader.tsx
    - dashboard-next/src/features/explore/FilterRail.tsx
    - dashboard-next/src/features/explore/geometry.ts
    - dashboard-next/src/features/explore/atlas-copy.ts
    - dashboard-next/src/styles/tokens.css
    - dashboard-next/tests/unit/tokens.test.ts
    - dashboard-next/tests/unit/explore-geometry.test.ts
    - dashboard-next/tests/e2e/explore.spec.ts

key-decisions:
  - "fitProjection(domainSites, box) takes the domain separately from anything filtered; callers pass every contract site, so filtering cannot slide a mark. 8% of the box is clear on each side (never less than a mark radius), the smaller of the two fits is the shared scale, the plane is letterboxed and centred"
  - "Positions come from site.projection and the variance and dim from the manifest (artifacts.projection.explained_variance_ratio, artifacts.embeddings.dim); projection.json is not fetched. The total is rounded from the exact sum"
  - "A location-only site never gets a plot position: its mark glides to its tray row's mark cell and is then aria-hidden, tabindex -1 and pointer-events none; a hidden-selected location-only site is not drawn in the sound lens"
  - "The map container is z-10 over the plot with pointer-events none in the sound lens; the plot's click-on-empty clears the selection"

patterns-established:
  - "Lens in the URL is read by useLens (own nuqs subscription, exported from AtlasHeader) in the stage and the rail"
  - "Place-only controls (Show all, Zoom in, Zoom out, Fly to) are absent, not disabled, in the sound lens"

requirements-completed: [ATLAS-03, ATLAS-04]

coverage:
  - id: D1
    description: "By place / By sound toggle (aria-label Layout) pushes one history entry and the lens key changes before the morph; marks glide to PCA positions, the selected ring is present before, during and after the glide, and returning removes the lens key and keeps lat, lng and z"
    requirement: "ATLAS-03"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore.spec.ts#lens: morph to sound and back keeps the selection ring"
        status: pass
    human_judgment: false
  - id: D2
    description: "The method line quotes the rounded exact sum of the two components and the embeddings dim from the manifest, links to /about, and is VARIANCE_MISSING when no variance is recorded"
    requirement: "ATLAS-03"
    verification:
      - kind: unit
        ref: "tests/unit/explore-geometry.test.ts#the sound-space copy (06-09)"
        status: pass
      - kind: e2e
        ref: "tests/e2e/explore.spec.ts#lens: morph to sound and back keeps the selection ring"
        status: pass
    human_judgment: false
  - id: D3
    description: "fitProjection: equal pixels per unit, extremes at least 8% inside, every 20 px mark inside the box (also in a 300 x 120 box), y inverted, order independent, location-only sites take no part"
    requirement: "ATLAS-03"
    verification:
      - kind: unit
        ref: "tests/unit/explore-geometry.test.ts#fitProjection (06-09): the real projected sites"
        status: pass
    human_judgment: false
  - id: D4
    description: "Tray: heading count computed, rows by site id and following the filters, 44 px, selecting a row updates URL and Inspector, empty tray reads the stated line, floating marks aria-hidden with tabindex -1 and lying over their rows' cells, map-only controls absent"
    requirement: "ATLAS-04"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore.spec.ts#lens: tray and states"
        status: pass
    human_judgment: false
  - id: D5
    description: "trayPlacement is beside at 720 and below at 719; trayHeading singular and plural; announcement and one-site strings"
    requirement: "ATLAS-04"
    verification:
      - kind: unit
        ref: "tests/unit/explore-geometry.test.ts#trayPlacement (06-09)"
        status: pass
    human_judgment: false
  - id: D6
    description: "The switch is announced ('Sound layout. n sites placed by sound, m without an acoustic position.' / 'Place layout.'); a wheel over the plot moves nothing and writes no URL; a selected cluster rings exactly its member marks at 28 px"
    requirement: "ATLAS-03"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore.spec.ts#lens: the switch is announced, the camera is fixed, and the cluster is ringed"
        status: pass
    human_judgment: false
  - id: D7
    description: "Token --duration-atlas-morph is 700ms and 0ms in both reduced-motion blocks; under reduced motion the layer is never marked morphing, no animation runs, focus stays on the toggle, the ring stays and the plot unmounts at once"
    requirement: "ATLAS-03"
    verification:
      - kind: unit
        ref: "tests/unit/tokens.test.ts#motion"
        status: pass
      - kind: e2e
        ref: "tests/e2e/explore.spec.ts#lens: reduced motion switches at once, focus stays on the toggle and nothing animates; #lens: the morph token is 700ms without reduced motion"
        status: pass
    human_judgment: false
  - id: D8
    description: "Morph smoothness and legibility: marks glide together in straight lines in about 0.7 s with no wave by status, the basemap and plot cross-fade, hexagons fade, the ring stays on the selection; overlapping marks and axis titles under marks are acceptable; tray rows read well"
    verification: []
    human_judgment: true
    rationale: "Visual judgement (UI-SPEC backstop row 'Morph smoothness'); frame timing is Phase 16's budget. Check on a local production build with real tiles, with and without OS reduced motion"

duration: 190min
completed: 2026-10-24
status: complete
---

# Phase 6 Plan 09: Sound-Space Lens, Morph and Not-Positioned Tray Summary

**The Atlas now has a By place / By sound lens: the same mark buttons glide in straight lines over a 700 ms token from their map positions to the contract's PCA positions on equal-unit linear scales (fitted once to all projected sites, 8% padding) while the basemap fades and the zero lines, axis titles and an always-on method line (percentages and 1280 read from the manifest) fade in; the six location-only sites glide into a labelled tray of selectable 44 px rows and are never given a position; reduced motion makes the switch instant.**

## Performance

- **Duration:** about 190 min (interrupted once by an API rate limit; resumed from the committed tracer)
- **Tasks:** 3 (one tracer, one TDD, one auto)
- **Files:** 11 (1 created, 10 modified)
- **Commits:** 4 task commits (tracer 2279fdf, RED a662279, GREEN 8b11ba1, tray and states 1930efd) plus this summary

## Accomplishments

- **Tracer (Task 1, 2279fdf).** `--duration-atlas-morph` token, `fitProjection`, the header ToggleGroup, `MarkLayer` morph (CSS transform transition only while `data-morphing` is set, hexagons retained and faded, accent ring a child of the mark), `AtlasStage` basemap and attribution fade with the camera frozen, `SoundPlot` zero lines, axis titles and method line, and the e2e "morph to sound and back keeps the selection ring". The tracer feedback gate (auto mode, `workflow.auto_advance`): the e2e verify passed before the commit and again on every later build before expansion tasks were committed.
- **Boundaries (Task 2, RED a662279, GREEN 8b11ba1).** 23 unit tests over the real contract files: fit geometry, 20 px marks inside the box, order independence, a subset domain visibly moving marks (why callers pass every site), tray threshold 720/719, axis titles, half-up rounding at exactly x.5, total rounded from the exact sum (22.8 gives 23, not 22), VARIANCE_MISSING, singular and plural strings. RED failed on the missing tray and copy exports; GREEN added `trayPlacement`, `TRAY_MIN_PLOT_WIDTH` and the strings.
- **Tray and states (Task 3, 1930efd).** The tray (beside at 720 px and up, below under it, scrolling), rows by site id following the filters, a second roving group (arrows, Home, End), floating location-only marks (aria-hidden, tabindex -1, no pointer events) that glide to their rows' mark cells, loading, no-match, one-site and variance-missing error states, cluster rings (2 px ink, 28 px) on member marks, the selected id beside its mark (flipping left near the right edge), place-only controls absent in the sound lens, and the polite announcement after a switch.

## Verification

| Command | Result |
|---------|--------|
| `npx vitest run tests/unit/explore-geometry.test.ts tests/unit/tokens.test.ts` | pass (23 geometry/copy tests; token tests include the morph token) |
| `npm test` (full unit suite) | 1841 passed |
| `npm run typecheck` | clean |
| `npm run lint` | 0 errors, 20 warnings (the pre-existing 20; none in explore files) |
| `npx playwright test tests/e2e/explore.spec.ts explore-keyboard explore-url explore-inspector reduced-motion` (production build with the e2e hook flag, private port 3189) | 78 passed (5 lens tests) |
| `grep -c "\-\-duration-atlas-morph" src/styles/tokens.css` | 3 |
| `grep -c "explained_variance_ratio" SoundPlot.tsx atlas-copy.ts` | 0 + 2 (in atlas-copy.ts; SoundPlot reads it through `projectionFacts`) |
| `grep -c "TRAY_MIN_PLOT_WIDTH" geometry.ts` / `grep -c "No acoustic position" atlas-copy.ts` / `grep -c "aria-hidden" MarkLayer.tsx` | 2 / 2 / 12 |

The e2e ran against a production build served on private port 3189 with a scratch Playwright config (same project definition, no webServer block); the config, a scratch screenshot spec, `test-results` and the server logs were deleted afterwards.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] The plan's lens e2e would select a location-only site**
- **Found during:** Task 1 (the shared `TARGET` is `sanctsound_fk03`, a location-only site: in the sound lens its mark is floating and aria-hidden, so the role locator no longer finds it)
- **Fix:** the lens tests use `ACOUSTIC`, the isolated acoustic-reference site; location-only behaviour is tested in the tray test.
- **Files modified:** tests/e2e/explore.spec.ts
- **Commit:** 2279fdf

**2. [Rule 3 - Blocking] Overlays under the map would have been hidden**
- **Found during:** Task 1 (the map container is now z-10 so marks sit over the plot's zero lines)
- **Fix:** the tiles-failed line, the spread-apart caption and the place empty state take `z-20`; the place empty state waits for the plot to unmount so "No sites match." never appears twice.
- **Files modified:** dashboard-next/src/features/explore/AtlasStage.tsx
- **Commit:** 2279fdf, 1930efd

**3. [Rule 2 - Missing critical functionality] The selected id label ran into the tray**
- **Found during:** Task 3 (visual check: a mark near the plot's right edge put its id over a tray row)
- **Fix:** `place()` writes `data-label-side`; within 120 px of the plot's right edge the label sits on the mark's left.
- **Files modified:** dashboard-next/src/features/explore/MarkLayer.tsx
- **Commit:** 1930efd

### Additions within the plan's intent

- `useLens` is exported from `AtlasHeader.tsx` (own nuqs subscription) so the stage and the rail read the lens without editing `url-state.ts`, which is outside the plan's file list.
- The tray is a second roving group after the plot's mark group (Tab goes marks, then tray; arrows, Home and End within each), not one composite group: the rows live in `SoundPlot`'s DOM, outside the mark layer. Each site still has exactly one focusable control.
- `fitProjection` keeps at least a mark radius clear on each side as well as 8% of the box, so marks stay fully inside in very small boxes.
- `AtlasStage` calls `useReferenceSites()` itself for the full site list and the manifest (react-query cache, no extra fetch), because `ExploreWorkspace.tsx` is not in this plan's files.
- Hexagons are kept mounted and faded during a morph that starts at a hexagon level; sites are kept mounted when returning to such a level.

**Total deviations:** 3 auto-fixed (1 bug, 1 blocking, 1 missing critical), 0 architectural. **Impact:** none on the plan's goals.

## Known Stubs

None that fake data. Documented gaps (none recorded in `.planning/WINDOWS.md`, which the orchestrator owns in this wave):

- The sound lens needs the map to have loaded: with no WebGL2 the stage shows "This browser cannot draw the map." in both lenses, although UI-SPEC says By sound should still work (SVG, no WebGL). File: dashboard-next/src/features/explore/AtlasStage.tsx. A later plan (06-11, which adds the "Show table" action) should render the plot and marks without a MapLibre instance.
- The plot's error state ("The plot could not be drawn." / "The table has the same sites.") is shown for a contract with no explained variance only; there is no render error boundary around the plot, and the "Show table" action arrives in 06-11. File: dashboard-next/src/features/explore/SoundPlot.tsx.

## Threat Flags

None beyond the plan's register. T-06-09-01 (the method line reads only the sha256-verified manifest; a missing value shows VARIANCE_MISSING and the error state, never a default figure), T-06-09-02 (positions only from the Zod-validated sites artifact; location-only sites have a null projection and take part in nothing) and T-06-09-03 (one CSS transition per switch, no frame loop, the token is 0 under reduced motion) are implemented as planned.

## Issues Encountered

- `node_modules` and `public/maplibre/` were absent in the worktree: `npm ci` and `node scripts/copy-maplibre-worker.mjs` (no package changes).
- A previous `next start` kept port 3189 after its background task ended and served the wrong build after a rebuild; the stale process was found with `netstat` and stopped before each restart.
- The "Component 1" axis title can sit under a mark (marks are above the plot); this is the plan's layering (marks over the plot) and is listed for the visual review.

## Self-Check: PASSED

- Files: SoundPlot.tsx, 06-09-SUMMARY.md exist; the ten modified files are committed.
- Commits: 2279fdf, a662279, 8b11ba1, 1930efd exist on `worktree-agent-adf6707e0fd44d686`; `git merge-base --is-ancestor 722344a HEAD` succeeds.
- STATE.md, ROADMAP.md and `.planning/WINDOWS.md` were not modified; the scratch Playwright config, the scratch spec, `test-results` and the logs were deleted.
