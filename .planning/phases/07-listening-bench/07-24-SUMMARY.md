---
phase: 07-listening-bench
plan: 24
subsystem: ui
tags: [confounds, compare, provenance, source-line, explore, vitest, playwright, tdd]
status: complete

requires:
  - phase: 07-listening-bench
    provides: SourceLine and the manifest-based source facts (07-08), the three-clip CompareDeck and its row hooks (07-09), the listen type scale (07-07), regionIdForSite (07-03)
provides:
  - confounds.ts (diffClips, confoundLines, formatDistance, countryForSite, ClipFacts, ConfoundsResult)
  - ConfoundsBlock, the always-visible "What differs between these recordings" status region
  - CompareRow differs (semibold place, date, time) and footer (the row's own source line)
  - the explore compare dialog showing the block above the deck and a source line under every well
affects: [07-12, 07-13, 07-15, 07-20]

actuals:
  tokens: 10500
  tasks: 2
  commits: 3
plan_head_before: 23935380bd0ed53779e2d0184018bab38baf729a
plan_head_after: df9983072f5f437b41156005510a758c562b5262
commits: 3

tech-stack:
  added: []
  patterns:
    - "Confounds are one pure function over plain facts (ClipFacts) plus one component, so /listen and the ladder reuse them by building facts from their own clips"
    - "A value that is not known (contract not loaded, no coordinates, no dataset name) is said in words, never dropped and never guessed"
    - "A row is keyed by excerpt id; two excerpts of one site stay two rows, and one site is 'Same site', never 'Different sites'"

key-files:
  created:
    - dashboard-next/src/features/instrument/confounds.ts
    - dashboard-next/src/features/instrument/ConfoundsBlock.tsx
    - dashboard-next/tests/unit/confounds.test.ts
    - dashboard-next/tests/unit/compare-row-confounds.test.tsx
    - dashboard-next/tests/e2e/compare-confounds.spec.ts
  modified:
    - dashboard-next/src/features/instrument/CompareRow.tsx
    - dashboard-next/src/features/instrument/index.ts
    - dashboard-next/src/features/explore/CompareDialog.tsx
    - dashboard-next/src/features/explore/useCompareClips.ts
    - dashboard-next/tests/e2e/explore-bench.spec.ts

key-decisions:
  - "The dialog's separate compare attribution line (data-testid compare-attribution) is removed: every ready or errored row now carries its own SourceLine with dataset, site, recorded time, DOI and licence plus the source chip, so the same attribution is on screen per recording; explore-bench.spec.ts asserts it per row"
  - "Place is compared by the contract's place label when every clip has one, otherwise by country for all clips (never half and half); values read as countries when the countries differ, as place labels otherwise"
  - "Distance is the largest pairwise haversineKm over the clips' contract coordinates and appears only on the 'Same place group' line (UI-SPEC); the 'Place differs' line carries no distance"
  - "formatDistance chooses the unit from the unrounded distance: 1.999 km prints '2,000 m', 2.0 km prints '2.0 km'"
  - "The recorded line is still one plain sentence when nothing differs; it splits into spans only to set a differing date or time in semibold, so every existing text assertion keeps matching"

requirements-completed: [LISTEN-07, LISTEN-02]

coverage:
  - id: D1
    description: "Opening a two-country comparison in /explore shows, directly above the first row, a role=status block that names place, date, time of day and dataset with their values, the timezone line (several countries only) and the other-reasons sentence"
    requirement: LISTEN-07
    verification:
      - kind: e2e
        ref: "dashboard-next/tests/e2e/compare-confounds.spec.ts#a two-country comparison says place and date differ, and the time of day does not"
        status: pass
      - kind: e2e
        ref: "dashboard-next/tests/e2e/compare-confounds.spec.ts#the default trio shares one date and hour, and the block says only the sites differ"
        status: pass
    human_judgment: false
  - id: D2
    description: "diffClips and confoundLines state every dimension in the fixed order with values in slot order: same place group with the computed distance, same site, no-coordinate and unknown-dataset wording, same-minute clips reporting the same date and time of day, formatDistance rounding"
    requirement: LISTEN-07
    verification:
      - kind: unit
        ref: "dashboard-next/tests/unit/confounds.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "In each row the differing date or time (and the site id for a differing place) is set in semibold, and each row carries its own source line under its well with DOI and licence"
    requirement: LISTEN-02
    verification:
      - kind: unit
        ref: "dashboard-next/tests/unit/compare-row-confounds.test.tsx"
        status: pass
      - kind: e2e
        ref: "dashboard-next/tests/e2e/compare-confounds.spec.ts#rows set the differing date in semibold and each row carries its own source line"
        status: pass
      - kind: e2e
        ref: "dashboard-next/tests/e2e/explore-bench.spec.ts#compare: chips and dialog"
        status: pass
    human_judgment: false
  - id: D4
    description: "Whether the block and the semibold fields read clearly at a glance in the dialog at desktop and phone width (layout, spacing, hierarchy against the rows)"
    requirement: LISTEN-07
    verification: []
    human_judgment: true
    rationale: "No test judges visual hierarchy or readability; the 07-UI-SPEC manual review covers it"

duration: 25 min
completed: 2026-12-22
---

# Phase 7 Plan 24: Compare confounds block and per-row source lines Summary

**Opening a comparison in /explore now says up front, in a status block above the rows, which of place (with the computed distance between sites), date, time of day and dataset differ and that sound can differ for other reasons than the reef's condition, sets the differing date, time or site in semibold in each row, and gives each row its own source line with DOI and licence.**

## Performance

- **Duration:** about 25 min of agent time
- **Completed:** 2026-12-22
- **Tasks:** 2 (1 tracer, 1 TDD)
- **Files:** 10 touched (5 created, 5 modified)

## Accomplishments

- `confounds.ts` is pure and typed on plain facts. `diffClips` returns the four dimensions (same or differs, values in slot order, whether any value is unknown), the largest pairwise distance (`haversineKm` over contract coordinates, null if any clip has none), the single site id when every clip is from one site, and `multiCountry`. `confoundLines` prints the UI-SPEC sentences in the fixed order Place, Date, Time of day, Dataset, then the timezone line (only for several countries) and the closing sentence. `countryForSite` gives the country from the id prefix through `regionIdForSite`, so the block works before the contract has loaded.
- `formatDistance(1.0634)` reads "1,060 m", `1.999` "2,000 m", `2.0` "2.0 km", `12.44` "12.4 km". The four committed South Sulawesi ladder clips give "Same place group: South Sulawesi, Indonesia. Different sites, up to 1,060 m apart."
- `ConfoundsBlock` is a `role="status"` section with the 3 px ink start rule, the heading "What differs between these recordings" (16 px, 600), one `data-confound` paragraph per line, and renders nothing for fewer than two clips.
- `CompareRow` takes `differs` (`place`, `date`, `time`) and `footer`. The recorded line stays one plain sentence unless a part differs, then that part is a semibold span (weight, never colour). The footer sits under the well in the same column.
- `useCompareClips` returns `facts` (from the manifest excerpt and the contract site, keyed by excerpt id) and sets `differs` and a `SourceLine` footer (with chip) on every row; the dialog renders the block above the deck.

## Task Commits

1. **Task 1 (tracer): confounds block above the explore compare rows** - `500b6a7` (feat)
2. **Task 2 RED: failing tests for distance, same-site, row markers and footer** - `8c2b826` (test)
3. **Task 2 GREEN: distance, semibold fields and per-row source lines** - `df99830` (feat)

## TDD notes

Task 1 shipped the whole four-dimension diff and the sentences (the tracer needs them end to end), so of the 20 tests in the RED commit 11 failed and 9 passed on arrival. The 11 failing tests failed on assertions for the planned behaviour (no distance in the "Same place group" line, wrong `formatDistance` output, no "Same site" or "Distance not available." wording, no `data-recorded-line`, `data-site-id` or `data-row-footer` hooks in the row), against a Task 1 `formatDistance` that printed kilometres only. `gsd_run check tdd-red-evidence` was not run (plan is `type: execute`, `workflow.tdd_mode` is off); the RED assessment is by reading the failures.

## Verification

Tracer feedback gate (auto mode): the tracer's `<verify>` (typecheck plus `compare-confounds.spec.ts`) passed before Task 2, so "Tracer verified end-to-end, expanding" applied.

- `npm run typecheck` clean; `npm run lint` 0 errors (19 pre-existing warnings, none in this plan's files); `npm test` 120 files, 2200 tests pass; `check-feature-fence.mjs` and `check-contract-fence.mjs` OK from the repository root.
- `compare-confounds.spec.ts` 3 of 3; with `explore-bench`, `compare-three` and `fixtures-compare` 42 of 42; `explore-targets`, `explore-a11y`, `explore-keyboard` and `explore-fixes` 52 of 52 (run through the scratchpad Playwright config, one worker).
- Acceptance: `grep -c ConfoundsBlock CompareDialog.tsx` is 2 (>= 1); `confounds.test.ts` holds a test for every behaviour bullet; `compare-deck.test.tsx` still passes unchanged.

## Deviations from Plan

### Auto-fixed Issues

None needed fixing.

### Plan interpretation

- **[Rule 2 - Missing critical] Unknown values are said, not guessed.** `ClipFacts.datasetName` is `string | null` (the plan typed it `string`): before the contract loads the dataset is unknown, and "Same dataset" would be a guess. The line reads "Dataset not available."; the contract-not-loaded place reads "Same place group: {country}. Distance not available." from `countryForSite`.
- **[Rule 1 - Correctness] "Same site" line.** Two excerpts of one site (for example a reference clip and a ladder clip) are not "different sites", so that case reads "Same site: {site id}." The plan and UI-SPEC do not cover it.
- **Compare attribution line removed** as the plan allowed (see key-decisions); `explore-bench.spec.ts` was updated to assert the DOI and licence per row source line instead of the removed `compare-attribution` test id.
- **Place in the row.** The recorded line holds no place, so a differing place is marked by setting the row's site id in semibold; the plan's text names only the recorded line.
- **Extra test file.** The CompareRow tests are in `tests/unit/compare-row-confounds.test.tsx` rather than the plan's `confounds.test.ts` (which cannot hold JSX); a `.tsx` file also keeps `compare-deck.test.tsx` untouched.

**Total deviations:** 2 small auto-added behaviours, 3 interpretations. **Impact:** none on scope; the stated behaviour of the plan holds.

## Deferred Issues

None. The pre-existing 07-08 note about region-source links under 44 px in `explore-targets.spec.ts` did not reproduce in this run (52 of 52 passed).

## Known Stubs

None.

## Threat Flags

None. T-07-30 is mitigated: every dimension is always listed, computed from the manifest and contract with no typed value, and the closing sentence states other causes; `confounds.test.ts` covers the identical-minute, same-day-different-hour, two-country, mixed-dataset and no-coordinates cases.

## Self-Check: PASSED

- Created files found: confounds.ts, ConfoundsBlock.tsx, confounds.test.ts, compare-row-confounds.test.tsx, compare-confounds.spec.ts.
- Commits `500b6a7`, `8c2b826`, `df99830` are on the branch.
