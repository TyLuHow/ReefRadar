---
phase: 06-instrument-shell-atlas
plan: 15
subsystem: ui
tags: [fixtures, explore, nuqs, playwright, axe, design-directions]

requires:
  - phase: 06-instrument-shell-atlas
    provides: "ExploreWorkspace (06-01..06-13), FilterRail sheet variant (06-13), InspectorSheet, SoundPlot, MarkLayer"
  - phase: 04-design-system-instrument-primitives
    provides: "/dev/fixtures route, StateCell/FixtureSection, direction switcher, axe/reduced-motion/target gates"
provides:
  - "/dev/fixtures/explore-workspace/ with five live workspace cells (place-selected, sound, table, cluster, filters)"
  - "ExploreWorkspace embedded mode (no h1, no skip links, no attribution row, fills its frame)"
  - "SHOTS_IN_EXPLORE_PROJECT: the slug stays out of the fixtures-shots expected baseline set"
  - "Target sweep exemption kind mark (E-1) with a computed cap; sentence-link recording for the method line and the map attribution"
affects: [06-16 explore-shots project, 06-18 CI baselines]

actuals:
  tokens: 9700
  tasks: 2
  commits: 2

tech-stack:
  added: []
  patterns:
    - "Embedded workspace: one nuqs testing adapter per cell, camera computed from contract sites at render time"
    - "Section kept out of fixtures-shots by a named constant, guarded by two unit tests"

key-files:
  created:
    - dashboard-next/src/features/fixtures/sections/ExploreWorkspaceSection.tsx
    - dashboard-next/tests/e2e/fixtures-explore.spec.ts
  modified:
    - dashboard-next/src/features/explore/ExploreWorkspace.tsx
    - dashboard-next/src/features/explore/SoundPlot.tsx
    - dashboard-next/src/features/fixtures/registry.tsx
    - dashboard-next/src/features/fixtures/slugs.ts
    - dashboard-next/src/features/fixtures/state-manifest.ts
    - dashboard-next/tests/e2e/support/fixture-shots.ts
    - dashboard-next/tests/e2e/support/fixtures.ts
    - dashboard-next/tests/e2e/fixtures-targets.spec.ts
    - dashboard-next/tests/unit/fixtures-shots-config.test.ts
    - dashboard-next/tests/unit/fixtures-baselines.test.ts
    - dashboard-next/tests/unit/fixtures-registry.test.ts

key-decisions:
  - "Embedded UrlCleanup does not compare against window.location (nuqs emits every write to every hook of a key, so a load-time patch from one cell flipped the others)"
  - "Cell coupling after a user interaction is a known nuqs limit, stated in the section contract text and the section file; true isolation (urlKeys through eleven useQueryStates call sites) left out"
  - "Sentence links (method line, OSM attribution) are recorded as inline-link exemptions rather than resized"

requirements-completed: [ATLAS-01, ATLAS-08]

coverage:
  - id: D1
    description: "/dev/fixtures/explore-workspace/ mounts the real ExploreWorkspace in five cells, in Atlas, Nocturne and Poster"
    requirement: "ATLAS-01"
    verification:
      - kind: e2e
        ref: "dashboard-next/tests/e2e/fixtures-explore.spec.ts (renders in atlas|nocturne|poster; each of the five cells renders its state)"
        status: pass
      - kind: e2e
        ref: "dashboard-next/tests/e2e/fixtures-state-manifest.spec.ts#explore-workspace: 5 cells"
        status: pass
    human_judgment: false
  - id: D2
    description: "Zero serious or critical axe violations for the section in all three directions; no running animation and 0s transitions under reduced motion"
    requirement: "ATLAS-08"
    verification:
      - kind: e2e
        ref: "dashboard-next/tests/e2e/fixtures-a11y.spec.ts#explore-workspace in atlas|nocturne|poster"
        status: pass
      - kind: e2e
        ref: "dashboard-next/tests/e2e/reduced-motion.spec.ts#explore-workspace"
        status: pass
    human_judgment: false
  - id: D3
    description: "Coarse-pointer target sweep passes with map marks as the only size exemption, capped at site count x 3"
    requirement: "ATLAS-08"
    verification:
      - kind: e2e
        ref: "dashboard-next/tests/e2e/fixtures-targets.spec.ts#explore-workspace"
        status: pass
    human_judgment: false
  - id: D4
    description: "The slug is excluded from the fixtures-shots expected baseline set and no baseline name starts with explore-workspace"
    verification:
      - kind: unit
        ref: "dashboard-next/tests/unit/fixtures-shots-config.test.ts, fixtures-baselines.test.ts"
        status: pass
    human_judgment: false
  - id: D5
    description: "Whether the workspace reads well in Nocturne and Poster (the owner's design-alternatives review)"
    verification: []
    human_judgment: true
    rationale: "A visual design judgement; the shots are captured by the explore-shots project (06-16) and reviewed by the owner."

duration: 40min
completed: 2026-10-25
status: complete
---

# Phase 6 Plan 15: Explore workspace fixtures section Summary

**A dev-only "Explore workspace" fixtures section mounts the real ExploreWorkspace in five live cells (place-selected, sound, table, cluster, filters) against the committed contract, passing axe in Atlas, Nocturne and Poster, reduced motion and the coarse-pointer target sweep, with its shots left to the explore-shots project.**

## Performance

- **Duration:** about 40 min
- **Completed:** 2026-10-25
- **Tasks:** 2 (a tracer and one expansion task)
- **Files modified:** 13

## Accomplishments

- `ExploreWorkspace embedded`: no skip links, an h2 instead of the h1, no attribution row, `h-full` instead of `h-dvh`. The Inspector sheet was already `absolute` inside the workspace root, so it sits inside each cell's frame.
- `ExploreWorkspaceSection`: five cells, each a 900 px frame holding a workspace under its own `NuqsTestingAdapter` (`hasMemory`). The place camera is the selected site's contract coordinates; the cluster camera is fitted to the cluster's contract sites (`fitCamera`, Web Mercator). Nothing is typed. The filters cell is the real `FilterRail variant="sheet"` in a `SheetSurface` with `?status=healthy`.
- Registry, slugs (after `composition-explore`) and the manifest (five states) updated. `SHOTS_IN_EXPLORE_PROJECT` removes the slug from `ATLAS_SHOTS`; both guard tests assert the shrunken set and that no expected name starts with `explore-workspace`.
- `ensureMocked` now also stubs the OSM tile host for every fixtures spec.
- Target sweep: `mark` exemption (E-1) capped at the contract site count (54) times the three cells that draw marks (162), with a 24 px floor per mark.

Verification run (private port, then scratch config deleted): the six plan specs (fixtures-explore, fixtures-a11y, reduced-motion, fixtures-targets, fixtures-state-manifest, fixtures-keyboard) 262 passed; `npm run lint` 0 errors (20 pre-existing warnings, none in touched files); `npm run typecheck` clean; `npm test` 1916 passed; `check-dev-fixtures-excluded.mjs` OK on a flag-less build (run after Task 1 and again after Task 2).

## Task Commits

1. **Task 1 (tracer): embedded mode, section with the place-selected cell, registry, shot-set exclusion, tile stub** - `57af073`
2. **Task 2: sound, table, cluster and filters cells; target sweep and section e2e** - `a2292a3`

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] fixtures-registry.test.ts carries its own ordered slug list**
- **Found during:** Task 1
- **Issue:** the "follows the UI-SPEC section order" test failed for the new slug. The file is not in `files_modified`.
- **Fix:** added `explore-workspace` between `composition-explore` and `token-probe` in its `FINAL_ORDER`.
- **Commit:** `57af073`

**2. [Rule 1 - Bug] Cells contaminated each other through nuqs's global emitter**
- **Found during:** Task 2 (my cell test showed the Site table inside the place-selected cell)
- **Issue:** nuqs emits every write to every `useQueryStates` hook of the same key on the page, whatever its adapter. The table cell's load-time `UrlCleanup` patch (it compared the in-memory query against `window.location.search`, so every key looked dirty) set `view=table` in all cells.
- **Fix:** in embedded mode `UrlCleanup` passes `raw: null`, so a valid URL writes nothing. Verified by the cell test (place cell on the Atlas, sound cell on "By sound", no Site table in the place cell).
- **Files modified:** `src/features/explore/ExploreWorkspace.tsx`
- **Commit:** `a2292a3`

**3. [Rule 3 - Blocking] The target sweep found two kinds of sentence link that are not map marks**
- **Found during:** Task 2
- **Issue:** the sweep failed on the MapLibre "OpenStreetMap" attribution link (71 x 11) and on the sound lens's "Methods and limits" link (a wrapped inline link). The plan said marks were the only exemption.
- **Fix:** both are links inside a sentence (WCAG 2.5.8 inline exception), the same class the sweep already records for footers. `SoundPlot`'s method-line paragraph gets `data-inline-links`; the sweep also recognises the `.maplibregl-ctrl-attrib-inner` parent. Every such link is recorded and the expected names are asserted per slug (`Methods and limits`, `OpenStreetMap` twice for this section), so a new undersized link still fails.
- **Files modified:** `tests/e2e/fixtures-targets.spec.ts`, `src/features/explore/SoundPlot.tsx` (one attribute)
- **Commit:** `a2292a3`

**4. [Interface] `NuqsTestingAdapter` prop is `hasMemory`, imported from `nuqs/adapters/testing`**
- The plan said to read `nuqs/testing`; that entry only holds parser helpers. The adapter is at `nuqs/adapters/testing` (as the unit tests already use it).

**Total deviations:** 4 (1 bug, 2 blocking, 1 interface note). **Impact:** none on scope; two files outside `files_modified` were touched (`fixtures-registry.test.ts`, `SoundPlot.tsx`).

## Notes for the owner and for 06-16 / 06-18

- **Known limit (nuqs):** the cells open independent and stay independent while nobody writes, but a selection, lens or view change made in one cell is followed by the others until reload. The section's visible contract text says so. True isolation needs nuqs `urlKeys` threaded through the eleven `useQueryStates` call sites in `src/features/explore`; not done, to avoid touching production URL code for a review aid.
- **Camera:** `writeCamera` is a no-op outside `/explore`, as intended; each cell opens on the camera in its URL and nothing is written back. Not routed around.
- **Shots:** `explore-workspace` is excluded from `fixtures-shots`; 06-16's explore-shots project must capture it. Docker-pinned baselines were not regenerated.
- The 06-05 suggestion to add `--duration-atlas-fly` and `--duration-atlas-morph` to the fixtures MotionSection and TokensSection was outside this plan's `files_modified` and was not done.
- Known pre-existing failures and flakes listed in the brief were not touched or observed in the runs above.

## Known Stubs

None. The footer button in the filters cell ("Show N sites") and the sheet's close button are inert because the cell is a static `SheetSurface`; they are labelled review aids, not data stubs.

## Threat Flags

None. The nuqs testing adapter is imported only by fixtures code, and the flag-less build check confirms the fixtures marker is absent from all built files.

## Self-Check: PASSED

- Created files present: ExploreWorkspaceSection.tsx, fixtures-explore.spec.ts
- Commits `57af073` and `a2292a3` exist on the branch
- Plan acceptance criteria re-run: vitest (registry, shots-config, baselines), six Playwright specs, `check-dev-fixtures-excluded.mjs`, manifest grep count of 1 with five states
