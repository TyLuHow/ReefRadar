---
phase: 06-instrument-shell-atlas
plan: 04
subsystem: ui
tags: [filters, facets, react-aria, disclosure, nuqs, maplibre, playwright, vitest]

requires:
  - phase: 06-instrument-shell-atlas (plan 03)
    provides: url-state setters (setFacet, setFacetMode, clearFilters), filterStateOf, countLine, AtlasHeader, live region store
provides:
  - derive.ts filter engine: passesFilters, filterSites, facetCounts, facetValues, deriveClusters, activeFilterCount, isHiddenByFilters, RESTORATION_LADDER, type Cluster
  - FacetCard (disclosure, ProvenanceChip, Include/Exclude, value rows with live counts) and FilterRail (header, Clear filters, four cards)
  - useFilters (the eight filter keys on their own subscription)
  - filtered set shared by the map and the count line; empty state and hidden-selection handling in AtlasStage
affects: [06-05, 06-06, 06-07, 06-11, 06-13]

actuals:
  tokens: 15000
  tasks: 3
  commits: 4

tech-stack:
  added: []
  patterns:
    - "Facet counts: filter the sites by every OTHER facet, then count each site's values; every value is a key, zeros included"
    - "useFilters rebuilds the FilterState from a serialised key, so memos keyed on it survive pans and selections"
    - "A disabled control that needs a reason is wrapped in a Focusable span carrying the tooltip and an sr-only copy of the reason"

key-files:
  created:
    - dashboard-next/src/features/explore/derive.ts
    - dashboard-next/src/features/explore/FacetCard.tsx
    - dashboard-next/src/features/explore/FilterRail.tsx
    - dashboard-next/tests/unit/explore-filters.test.ts
  modified:
    - dashboard-next/src/features/explore/ExploreWorkspace.tsx
    - dashboard-next/src/features/explore/AtlasStage.tsx
    - dashboard-next/src/features/explore/AtlasHeader.tsx
    - dashboard-next/src/features/explore/url-state.ts
    - dashboard-next/src/features/explore/workspace-copy.ts
    - dashboard-next/tests/e2e/explore.spec.ts

key-decisions:
  - "Evidence groups share the card's mode: each group is OR inside, Exclude inverts each group's test, and the groups combine with AND"
  - "isHiddenByFilters takes an optional third argument (the full contract sites) so a junk id is never reported hidden"
  - "'Restoration ladder only' is a toggle row (pressing it again clears the status filter) with a computed count, so the preset can be undone"
  - "Filter changes are announced by an effect on the serialised filters; going from an active filter to none reads 'Filters cleared. N sites shown.'"

patterns-established:
  - "Rows and counts for a facet come from facetValues plus facetCounts; no id, label or count is typed in a component"
  - "A selected site that the filters hide is passed to AtlasStage as hiddenSelected: drawn with its ring, in no count"

requirements-completed: [ATLAS-05, ATLAS-04]

coverage:
  - id: D1
    description: "Choosing a status narrows the map marks and the count line together and writes status=healthy with history replace"
    requirement: "ATLAS-05"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore.spec.ts#filters: a status narrows the map, the count and the URL"
        status: pass
    human_judgment: false
  - id: D2
    description: "Facet counts equal a brute-force recount over the real contract for every facet and 200 seeded random filter states; a card's own selection never zeroes its siblings"
    requirement: "ATLAS-05"
    verification:
      - kind: unit
        ref: "tests/unit/explore-filters.test.ts#facetCounts"
        status: pass
    human_judgment: false
  - id: D3
    description: "Include and Exclude, OR within and AND across facets, the two Evidence groups with AND inside the card"
    requirement: "ATLAS-05"
    verification:
      - kind: unit
        ref: "tests/unit/explore-filters.test.ts#filterSites and passesFilters"
        status: pass
    human_judgment: false
  - id: D4
    description: "Exclude mode writes status_x=1; Include/Exclude is disabled until a value is chosen; zero-count rows are disabled, a selected zero-count row stays enabled; filters that match nothing show the empty state and Clear filters recovers"
    requirement: "ATLAS-05"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore.spec.ts#filters: exclude mode, zero-count rows and the empty state"
        status: pass
    human_judgment: false
  - id: D5
    description: "The Evidence card counts acoustic references, location-only sites and recordings from the contract and the audio manifest, with the dashed mark on Location only"
    requirement: "ATLAS-04"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore.spec.ts#filters: the Evidence card counts both roles and recordings, computed from the contract"
        status: pass
    human_judgment: false
  - id: D6
    description: "Value ordering (ordinal statuses; Place and Dataset by label with localeCompare('en'), ties by id), clusters, activeFilterCount, isHiddenByFilters, the ladder preset values"
    requirement: "ATLAS-05"
    verification:
      - kind: unit
        ref: "tests/unit/explore-filters.test.ts#facetValues, #deriveClusters, #helpers"
        status: pass
    human_judgment: false
  - id: D7
    description: "A selected site hidden by the filters stays drawn with its ring on the map and is absent from every count"
    requirement: "ATLAS-05"
    verification:
      - kind: unit
        ref: "tests/unit/explore-filters.test.ts#helpers (isHiddenByFilters); AtlasStage passes hiddenSelected to MarkLayer"
        status: pass
    human_judgment: false
  - id: D8
    description: "How the rail looks and reads (card density, chip wording, dashed mark legibility, tooltip reachability for the disabled mode toggle) in the three directions (visual quality)"
    verification: []
    human_judgment: true
    rationale: "No visual baseline for /explore exists yet (06-15 adds the fixtures section); the rail layout, the Why panel contents of a card-level chip and the disabled-toggle tooltip need a human look at the preview"

duration: 60min
completed: 2026-10-24
status: complete
---

# Phase 6 Plan 04: The Faceted Filter Rail Summary

**A docked 288 px rail with four facet cards (Status and restoration stage, Place, Dataset, Evidence) narrows the map marks and the "k of N sites" count together, with Include/Exclude per card, exact live counts proven equal to a brute-force recount of the real contract, honest zero-count and empty states, and every choice in the URL with history replace.**

## Performance

- **Duration:** about 60 min (the run was interrupted once by an API rate limit and resumed from its commits)
- **Tasks:** 3 (one tracer, one TDD, one auto)
- **Files:** 10 (4 created, 6 modified)
- **Commits:** 4 task commits plus this summary

## Accomplishments

- **Tracer (Task 1, 539a592).** Status card in the rail, `filterSites` feeding the map and the count line, `useFilters`, the e2e "a status narrows the map, the count and the URL". Tracer verify passed end to end before the commit and the tree was unchanged afterwards (auto mode), so expansion went ahead.
- **Filter engine (Task 2, RED 6c4891a, GREEN e91059b).** Every facet, Include/Exclude, the two Evidence groups, `facetCounts` (own selection ignored, zeros kept as keys), `facetValues` ordering, `deriveClusters` (slug, region, label, members by id, centroid, bounds), `activeFilterCount`, `isHiddenByFilters`, `RESTORATION_LADDER`. 25 tests: 200 seeded states (mulberry32) per facet against an independently written reference predicate, plus explicit behaviour tests. Expectations are computed from `contracts/bucket/v1/sites.json` and the audio manifest.
- **Full rail (Task 3, 86b1e9d).** `FacetCard` is a React Aria `Disclosure` inside a `DisclosureGroup` (Status and Place open, Dataset and Evidence closed, "{n} selected" when collapsed with a filter). Include/Exclude `ToggleGroup` disabled until a value is chosen, with the "Choose a value first." tooltip. Rail header "Showing k of N sites" plus Clear filters, the "Restoration ladder only" preset, the Unknown explainer line, the Evidence groups "Acoustic position" and "Audio" with the dashed mark beside Location only, loading and empty states, and a polite announcement after every change. `AtlasStage` shows "No sites match." / "Clear the filters to see all sites." with a Clear filters button over the basemap, and keeps a filtered-out selected site drawn with its ring.

## Verification

| Command | Result |
|---------|--------|
| `npx vitest run tests/unit/explore-filters.test.ts` | 25 passed |
| `npm test` (full unit suite, includes semantic-tokens and copy-claims) | 94 files, 1745 tests passed |
| `npm run typecheck` | clean |
| `npm run lint` | 0 errors, 20 warnings (the pre-existing 20; none in explore files) |
| `npx playwright test --project=e2e tests/e2e/explore.spec.ts tests/e2e/explore-url.spec.ts` | 17 passed (9 explore-url, 8 explore) |
| `grep -c "Choose a value first." FacetCard.tsx` | 1 |
| `grep -c "Restoration ladder only" FilterRail.tsx` | 1 |
| `grep -c "No sites match." AtlasStage.tsx ExploreWorkspace.tsx` | 1 and 0 (total 1) |
| `grep -c "aria-label=\"Filters\"" FilterRail.tsx` | 1 |
| `grep -c "export function" derive.ts` | 7 |

The e2e ran against a private port (3184) with a scratch Playwright config that was deleted afterwards.

## Deviations from Plan

### Auto-fixed Issues

None needing a fix: every verification passed on its first run after the code was written.

### Additions within the plan's intent

- `useFilters()` added to `url-state.ts` (a 06-03 module): the eight filter keys on their own subscription, with a stable object identity, so a pan or a selection does not recompute the filtered set.
- `isHiddenByFilters(siteId, filtered, all?)` takes an optional third argument. The plan's two-argument form cannot tell a contract id from junk; with `all` supplied, a non-contract id is never "hidden".
- `FacetCard` takes `groups` (the Evidence card's two titled groups) and `preface` (the preset row) in addition to `values`; it has no `defaultExpanded` prop because the `DisclosureGroup` in `FilterRail` owns which cards are open.
- The "Restoration ladder only" row is a toggle with a computed count (pressing it again clears the status filter), so the preset can always be undone.
- Card-level `ProvenanceChip` panels are built from the contract (joined dataset names and licences, a `doiNote` saying each dataset has its own DOI). Fields a facet cannot answer still read "Not recorded" in the Why panel.
- `data-count-line` on the AtlasHeader count and `data-facet` / `data-facet-row` / `data-showing-line` hooks for the e2e.
- The zero-match e2e case is reached through the URL (`?dataset=...&status=...`): the disabled-zero-count rule correctly makes that combination impossible to click into, which is itself asserted.

**Total deviations:** 0 auto-fixed, 6 additions. **Impact:** none on the plan's goals.

## TDD Gate Compliance

Task 2: `test(06-04)` commit 6c4891a failed (18 of 25 tests, missing exports) followed by `feat(06-04)` e91059b that made all 25 pass. Task 1 is a tracer with e2e verification as specified.

## Known Stubs

- The Place card has no fly-to ("Locate") buttons yet; the plan assigns them to 06-05.
- The filter rail is hidden below 1280 px (`hidden xl:block`); the right Sheet that carries it there is 06-13. Not recorded in `.planning/WINDOWS.md` (a shared file; recording it here would conflict with the other wave-3 worktrees).
- The Inspector's "This site is hidden by the current filters." line is not added here (the Inspector is another plan's file); `hiddenSelected` makes the map side work and `isHiddenByFilters` is ready for it.

## Threat Flags

None beyond the plan's register. T-06-04-01 (the engine compares only against contract-derived values; unknown values match nothing and are dropped by sanitize), T-06-04-02 (counts are O(facets x sites), memoised on sites and filters) and T-06-04-03 (every count is computed; the brute-force test and the copy-claims gate pass) are implemented as planned.

## Issues Encountered

- `node_modules` was absent in the worktree; `npm ci` from the committed lockfile was run (no package changes).
- A disabled React Aria control cannot take focus or hover reliably, so the Include/Exclude tooltip sits on a focusable wrapper span with `pointer-events-none` on the disabled group and the reason repeated as `sr-only` text. A human check of the tooltip on hover is listed under coverage D8.

## Self-Check: PASSED

- Files: derive.ts, FacetCard.tsx, FilterRail.tsx, explore-filters.test.ts and this summary exist in the worktree; the six modified files are committed.
- Commits: 539a592, 6c4891a, e91059b, 86b1e9d exist on `worktree-agent-aa272dec469338eb1`.
- STATE.md and ROADMAP.md were not modified; the scratch Playwright config and logs were deleted.
