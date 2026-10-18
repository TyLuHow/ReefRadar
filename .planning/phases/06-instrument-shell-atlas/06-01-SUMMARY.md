---
phase: 06-instrument-shell-atlas
plan: 01
subsystem: ui
tags: [nuqs, maplibre, nextjs, url-state, atlas, inspector, provenance, playwright]

requires:
  - phase: 04-design-system
    provides: instrument tokens, StatusMark and status-shapes, RLabel, ProvenanceChip, InstrumentHeader, state primitives
  - phase: 02-data-contract
    provides: useReferenceSites and the ContractSite shape
provides:
  - nuqs 2.10.1 pinned exactly in dashboard-next
  - /explore route (server layout with instrument fonts, surface root and NuqsAdapter; Suspense page)
  - AtlasStage (MapLibre basemap and camera only), MarkLayer (real button marks portalled into the canvas container)
  - url-state module (exploreParsers site/lat/lng/z, useExploreState, useSelection)
  - docked Inspector with the Site view (reference label, assigner, dataset, DOI, licence)
  - seven --size-* workspace layout tokens on the surface root
  - ConditionalShell carve-out for /explore, token-scanner coverage of the explore folders
  - e2e support (stubOsmTiles, openExplore, exploreMapState, isolatedSite) and explore.spec.ts
affects: [06-02, 06-03, 06-04, 06-05, 06-06, 06-07, 06-11, 06-15]

actuals:
  tokens: 12000
  tasks: 3
  commits: 2

tech-stack:
  added: [nuqs@2.10.1 (exact), "@standard-schema/spec@1.1.0 (nuqs dependency)"]
  patterns:
    - "Marks are a DOM overlay of real buttons portalled into map.getCanvasContainer(); transform written imperatively from map.project() on move, never in JSX"
    - "Surface root rendered by the server layout; NuqsAdapter mounted only in the explore layout"
    - "Selection lives in the URL (site= with history push); selection never moves focus"
    - "Explore e2e specs install mockApi and stub the OSM tile host through openExplore"

key-files:
  created:
    - dashboard-next/src/app/explore/layout.tsx
    - dashboard-next/src/app/explore/page.tsx
    - dashboard-next/src/features/explore/WorkspaceSkeleton.tsx
    - dashboard-next/src/features/explore/url-state.ts
    - dashboard-next/src/features/explore/ExploreWorkspace.tsx
    - dashboard-next/src/features/explore/AtlasStage.tsx
    - dashboard-next/src/features/explore/MarkLayer.tsx
    - dashboard-next/src/features/explore/InspectorPanel.tsx
    - dashboard-next/src/features/explore/views/SiteView.tsx
    - dashboard-next/src/features/explore/index.ts
    - dashboard-next/tests/e2e/support/explore.ts
    - dashboard-next/tests/e2e/explore.spec.ts
  modified:
    - dashboard-next/package.json
    - dashboard-next/package-lock.json
    - dashboard-next/src/features/map/index.ts
    - dashboard-next/src/styles/tokens.css
    - dashboard-next/src/components/layout/ConditionalShell.tsx
    - dashboard-next/tests/unit/conditional-shell.test.tsx
    - dashboard-next/tests/unit/semantic-tokens.test.ts
    - dashboard-next/tests/unit/tokens.test.ts

key-decisions:
  - "Surface root carries data-surface=instrument and no direction attribute (Atlas is the default; the scanner forbids the attribute string); overrides the UI-SPEC sentence naming it, behaviour identical"
  - "Marks are a DOM overlay, not circle layers and not react-map-gl Marker (UI-SPEC A-03, RESEARCH Pattern 2)"
  - "Mark button is a fixed 24 px box whose centre is the true position; the 44 px hit area is an ::after expansion; the selected ring is a 44 px child span"
  - "Casing is a separate ground-coloured stroke path under the mark (two paths) instead of paint-order on a single path, because the 1 px ink outline and the 1.5 px casing need different stroke widths on one shape"
  - "Camera is read from the URL once on mount and not written back in this plan; the camera-to-URL write belongs to 06-03"
  - "A drag that starts on a mark is not a selection: guarded in MarkLayer by pointer travel (5 px) as well as by MapLibre's own click suppression"

patterns-established:
  - "Inspector region: role=region, tabIndex 0, labelled by a heading id from useId; the aside carries the Inspector landmark name"
  - "isolatedSite(sites) picks the site whose nearest neighbour is farthest, so single-mark e2e clicks never hit an overlapping hit area"

requirements-completed: [ATLAS-01, ATLAS-02, ATLAS-04, ATLAS-07, PERSIST-01]

coverage:
  - id: D1
    description: "nuqs pinned at exactly 2.10.1 after the owner's legitimacy approval; evidence recorded below"
    verification:
      - kind: other
        ref: "node -e \"process.exit(require('./package.json').dependencies.nuqs==='2.10.1'?0:1)\" in dashboard-next"
        status: pass
    human_judgment: false
  - id: D2
    description: "Opening /explore shows every contract site as a button mark; clicking one writes site= to the URL, rings and focuses the mark, and the docked Inspector shows id, status, reference label with assigner, dataset, DOI and licence"
    requirement: "ATLAS-01, ATLAS-07, PERSIST-01"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore.spec.ts#tracer: selecting a site updates URL, ring and Inspector"
        status: pass
    human_judgment: false
  - id: D3
    description: "Wheel over a mark zooms, a drag from a mark pans without selecting, an empty-map click clears the selection (A1)"
    requirement: "ATLAS-02"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore.spec.ts#A1: wheel over a mark zooms, drag from a mark pans, empty click clears"
        status: pass
    human_judgment: false
  - id: D4
    description: "A view transition over the Atlas section with the live MapLibre canvas completes and the map stays loaded (A3)"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore.spec.ts#A3: a view transition over the map canvas completes"
        status: pass
    human_judgment: false
  - id: D5
    description: "Location-only sites are dashed and named ', location only'; every contract site is a button"
    requirement: "ATLAS-04"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore.spec.ts#every contract site is a button; a location-only site says so in its name and draws dashed"
        status: pass
    human_judgment: false
  - id: D6
    description: "/explore and /explore/... hide the legacy Navbar and Footer; /exploration/ and /explorer/ keep them"
    verification:
      - kind: unit
        ref: "tests/unit/conditional-shell.test.tsx"
        status: pass
      - kind: e2e
        ref: "tests/e2e/explore.spec.ts#renders its own header without the legacy Navbar and Footer"
        status: pass
    human_judgment: false
  - id: D7
    description: "Explore folders are in the semantic-token scanner with no hits; the seven --size-* tokens are guarded"
    verification:
      - kind: unit
        ref: "tests/unit/semantic-tokens.test.ts, tests/unit/tokens.test.ts#workspace layout size tokens (06-01)"
        status: pass
    human_judgment: false
  - id: D8
    description: "The mark colour and shape read correctly against the basemap and the Inspector reads well at 1280 and 1440 wide (visual quality, not asserted by a test)"
    verification: []
    human_judgment: true
    rationale: "No visual baseline exists for /explore yet (06-15 adds the fixtures section); layout and legibility need a human look at the preview"

duration: 40min
completed: 2026-10-18
status: complete
---

# Phase 6 Plan 01: Instrument Shell Tracer Summary

**The `/explore` workspace tracer: every contract site is a real button over one MapLibre basemap, a click writes `site=` to the URL via nuqs, rings and keeps focus on the mark, and the docked Inspector shows the site's reference label, assigner, dataset, DOI and licence. Wheel, drag and click on overlay marks reach MapLibre correctly (A1) and a view transition over the live canvas completes (A3).**

## Task 1: Package legitimacy gate for nuqs@2.10.1 (checkpoint, answered before this run)

The owner answered the `blocking-human` checkpoint in the orchestrator session on 2026-10-18. Owner answer, verbatim: "Approved — nuqs@2.10.1". Nothing was installed before that answer; the executor installed exactly that version in Task 2. Evidence recorded by the orchestrator:

- `npm view nuqs@2.10.1`: version 2.10.1; licence MIT; repository `git+https://github.com/47ng/nuqs.git`; dependencies `{ "@standard-schema/spec": "1.1.0" }`; peerDependencies `next >=14.2.0`, `react >=18.2.0 || ^19.0.0-0` (plus optional react-router, @remix-run/react, react-router-dom and @tanstack/react-router adapters); scripts: dev, knip, test, build, prepack, test:size, test:unit, test:types, test:browser, build:size-json. No preinstall, install or postinstall script.
- `npm view nuqs time`: 2.10.0 published 2026-08-20T08:10:12Z; 2.10.1 published 2026-08-25T10:59:58Z; 2.10.2 published 2026-10-08T12:20:23Z.
- Seam `package-legitimacy check --ecosystem npm nuqs`: verdict SUS, reasons `["too-new"]`, publishedAt 2026-10-08T12:20:23.186Z (judged on 2.10.2 only), weeklyDownloads 3385824, postinstall null, deprecated false. The same false positive is recorded in STATE for react-aria-components (04-05) and scipy (05-02): the pin is the older 2.10.1.
- Approval citations: 06-CONTEXT.md "URL format" bullet and DRIVING-QUESTIONS.md "Standing owner approvals (2026-10-01)".

Executor-side confirmation after install: `package.json` has `"nuqs": "2.10.1"` (exact); the lockfile diff adds only `nuqs@2.10.1` and `@standard-schema/spec@1.1.0` (both MIT, registry.npmjs.org tarballs with integrity hashes); no new install script appeared in the `npm install` output.

## Task 2: tracer (commit ac58bf2)

Built the whole path on one lens (place) with site marks only. Files are listed in the frontmatter. Verified: `npm run typecheck`, `stack-consolidation` and `platform-versions` unit tests, and `explore.spec.ts` (tracer, A1, A3) pass; `npm run build` lists `/explore` as a static route; `grep -c getCanvasContainer MarkLayer.tsx` = 2, `grep -c "nuqs/adapters/next/app" layout.tsx` = 1, `grep -c NEXT_PUBLIC_E2E_HOOKS AtlasStage.tsx` = 1.

Tracer gate (auto mode active, `workflow.auto_advance` true): the tracer's verify was re-run end to end after the commit and again after Task 3; it passed both times. Tracer verified end-to-end, expansion tasks may build on it.

### Settled assumptions (for later plans)

- **A1 (settled by e2e):** portalling the layer into `map.getCanvasContainer()` with `pointer-events: none` on the layer and `auto` on the buttons works. Wheel over a mark zooms; a mouse drag that starts on a mark pans (longitude changes) and leaves `site` unset; a click on the mark selects it; a click 200 px away on empty map clears it. MapLibre also suppresses the DOM click that follows a drag; MarkLayer additionally ignores a click whose pointer travelled more than 5 px.
- **A3 (probe result): pass.** `document.startViewTransition` over the Atlas section with the live canvas resolved `finished` within the 2 s limit, with no page error and no console error; `map.loaded()` stayed true and the marks stayed visible. **06-11 can use a view transition for the Map/Table swap; no "instant swap needed" fallback is required in Chromium.** (Only Chromium was exercised; Safari 16.4 lacks `startViewTransition` and needs the plan's reduced-motion/instant path anyway.)

## Task 3: shell carve-out and gates (commit 1dae10e)

`ConditionalShell` hides the legacy Navbar and Footer on `/explore` exactly or under `/explore/`; `/exploration/` and `/explorer/` keep them. The semantic-token scanner now covers `src/features/explore` and `src/app/explore` and finds nothing. A new tokens test guards the seven `--size-*` tokens (values, multiples of 4, declared once, only in the surface-root block, absent from every direction block). `src/features/explore/index.ts` exports `ExploreWorkspace` and `WorkspaceSkeleton`. Fence scripts exit 0; `legacy-baselines.test.ts` passes; full `npm test` is 91 files / 1666 tests green; `npm run lint` has 0 errors (20 pre-existing warnings, none in explore files); `routes.spec.ts` passes.

The Task 3 unit tests were written after the code they cover (the shell edit preceded its test), so there was no separate RED commit; the plan's `tdd="true"` gate is noted as not strictly followed for this task.

## Deviations from Plan

### Auto-fixed / additions

**1. [Rule 2 - Missing critical] Extra e2e coverage for must-haves the three named tests did not reach**
- **Found during:** Task 3
- **Issue:** the plan's must-haves require "/explore renders without the legacy Navbar and Footer" and the dashed location-only encoding with `, location only` names, but the named specs ("tracer", "A1", "A3") assert neither. At the time of the tracer commit the legacy shell still wrapped the page (it was removed in Task 3), which no test noticed.
- **Fix:** added two specs to `explore.spec.ts`: one for the absence of the legacy navigation and footer, one for one button per contract site with `, location only` names and dashed paths matching the location-only count.
- **Files modified:** dashboard-next/tests/e2e/explore.spec.ts
- **Commit:** 1dae10e

**2. [Rule 1 - Test too strict] Licence link assertion**
- **Found during:** Task 2
- **Issue:** the first draft asserted a licence link by name; the isolated site's licence ("Public domain (U.S. Government work)") has no `licence_url`, so it correctly renders as plain text, and the unescaped licence string was also being used as a regex.
- **Fix:** assert that every `a[target=_blank]` in the Inspector carries `rel="noopener noreferrer"` (the dataset link is always present).
- **Commit:** ac58bf2

### Minor implementation choices within the plan's discretion

- The ground casing is a separate stroke-only path under the mark (two paths), not `paint-order: stroke` on one path.
- The mark glyph is rendered in a fixed 24 px button so growing from 20 to 24 on selection does not shift the true position.
- `InspectorPanel` is the labelled scroll region inside `<aside aria-label="Inspector">`, so the landmark name is not duplicated.

## Known Stubs

None that block the plan's goal. By design for this tracer slice (later plans fill them, all recorded in the plan): no filter rail, no Atlas header, no Map/Table or lens toggles, no clusters or semantic zoom, no overlap offsets, no keyboard arrow navigation (only the roving tab stop), no camera write to the URL, no cleanup/notice for an unknown `site` value (it is treated as no selection), no Bench, no tablet bottom sheet (the Inspector is always docked), and `InstrumentHeader` still uses its in-page hash links.

## Threat Flags

None beyond the plan's register. T-06-01-01 (the `site` value is only compared to contract ids and rendered as text), T-06-01-02 (links via `safeHttpsUrl`/`doiUrl`, `rel="noopener noreferrer"`), T-06-01-03 (`window.__exploreMap` only under the e2e hook flag) and T-06-01-05 (imperative positioning) are implemented as planned. The `/api/client-error/` POST that MapLibre errors can trigger is the existing Next route, not an API Gateway call.

## Issues Encountered

- One full-suite run had a single failure in a timing-based performance test (`performance.now()` over a large synthetic input) while other suites ran in parallel; the identical rerun passed with 1666/1666. Not related to this plan and not touched.
- `NEXT_PUBLIC_DEV_FIXTURES` unset still listed `/dev/fixtures` in the build route table in this environment; `/explore` is present either way. Not investigated (outside this plan).

## Self-Check: PASSED

- Files: all 12 created files and 8 modified files exist in the worktree (verified with `git diff --numstat 7d30b16..HEAD`).
- Commits: `ac58bf2` (Task 2) and `1dae10e` (Task 3) exist on `worktree-agent-ab875da36a3222bf3`.
- STATE.md and ROADMAP.md were not modified (orchestrator owns them).
