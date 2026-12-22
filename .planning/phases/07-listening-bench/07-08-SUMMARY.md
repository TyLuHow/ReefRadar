---
phase: 07-listening-bench
plan: 08
subsystem: ui
tags: [provenance, source-line, reference-label, citations, playwright, vitest, tdd]
status: complete

requires:
  - phase: 07-listening-bench
    provides: marrs short_name in the checked citation record (07-05), pressBeforeBytes transport and the featured player (07-04, 07-01)
provides:
  - source-line.ts (formatRecorderTime, sourceLineFacts, sourceLineFactsFrom, sourceLineText, whyPanelDataFromExcerpt)
  - SourceLine, the one source line for every audio surface
  - ReferenceLabelCluster, full and compact, built on RLabel kind reference
  - data-rlabel on RLabel (and data attribute pass-through)
  - the featured facts block (source line, source chip, cluster) and the No recording selected state
affects: [07-09, 07-10, 07-13, 07-17, 07-21, 07-22, 07-23]

actuals:
  tokens: 7000
  tasks: 2
  commits: 3
plan_head_before: 02631db66a8fa7507e8ab0f8f175d5318e9fc980
plan_head_after: 0c3979af0d376e3c106c5ff7ad8bde223aa27d38
commits: 3

tech-stack:
  added: []
  patterns:
    - "Source facts are pure data (sourceLineFactsFrom takes an explicit citation record), so a record with no DOI or an unsafe URL is testable without mocks"
    - "A missing fact is said in words ('DOI not recorded'), never dropped, and a value without a safe https URL is text, never a link"
    - "The reference-label cluster is the RLabel reference style plus content; the model style is never rendered in Phase 7"

key-files:
  created:
    - dashboard-next/src/features/instrument/source-line.ts
    - dashboard-next/src/features/instrument/SourceLine.tsx
    - dashboard-next/src/features/instrument/ReferenceLabelCluster.tsx
    - dashboard-next/tests/unit/source-line.test.tsx
    - dashboard-next/tests/e2e/listen-featured.spec.ts
  modified:
    - dashboard-next/src/features/instrument/RLabel.tsx
    - dashboard-next/src/features/instrument/index.ts
    - dashboard-next/src/features/listen/FeaturedPlayer.tsx

key-decisions:
  - "SourceLine links open in the same tab (no target=_blank, no sr-only suffix) so its text is exactly the UI-SPEC sentence; the Why panel keeps its own new-tab links"
  - "FeaturedPlayer takes an optional excerptId (default the featured constant, null for none), splitting FeaturedEmpty from FeaturedClip so no hook runs without a clip; 07-23 can drive it from the URL"
  - "RLabel passes data attributes through (rest props) so the compact cluster can mark itself data-compact without a visual change to any existing RLabel"
  - "The 07-01 caption and attribution lines under the well were replaced by the facts block; the attribution footer still names the dataset on the page"
  - "whyPanelDataFromExcerpt also carries datasetUrl (the citation page, safe https only) so the panel's Dataset row links"

patterns-established:
  - "data-source-line with data-site, data-recorded, data-doi, data-licence is the hook tests use to find the five facts on any surface"
  - "data-inline-links on the source-line paragraph marks the DOI and licence as prose links for the 44 px target sweep"

requirements-completed: [LISTEN-02, LISTEN-08, LISTEN-03]

duration: 12 min
completed: 2026-12-22
---

# Phase 7 Plan 08: Source line and reference-label cluster Summary

**The featured recording now shows one source line (ind_H1 · MARRS · recorded 2022-08-30 12:00 on the recorder clock (timezone unverified) · DOI 10.5522/04/29958062 · CC BY 4.0, DOI and licence linked only when safe, plus a "MARRS · CC BY 4.0" chip) and a reference-label cluster that says the status is the dataset's own label and who assigned it, through two components every later surface reuses.**

## Performance

- **Duration:** about 12 min of agent time
- **Completed:** 2026-12-22
- **Tasks:** 2 (1 tracer, 1 TDD)
- **Files:** 8 touched (5 created, 3 modified)

## Accomplishments

- `source-line.ts` is pure: it reads the manifest excerpt and the `marrs` citation (`short_name`, `doi`, `licence`, `licence_url`) and returns the five facts in fixed order, with `doiHref` through `doiUrl` and `safeHttpsUrl` and the licence href through `safeHttpsUrl`. The recording time is the recorder-clock string cut to `YYYY-MM-DD HH:MM`, with no conversion.
- `SourceLine` renders the sentence as one wrapping 16 px paragraph with `data-source-line`, `data-site`, `data-recorded`, `data-doi`, `data-licence`; DOI and licence are inline links only when they have a safe href, plain text otherwise ("DOI not recorded" when the record has none); `withChip` adds the source `ProvenanceChip`, whose Why panel already renders own-line 44 px DOI and licence links. No excerpt, no render.
- `ReferenceLabelCluster` is `RLabel kind="reference"` holding `StatusMark`, the dataset's `label_original` verbatim, "Assigned by {label_assigned_by}" and a `label` chip; an excerpt with no label reads "Unlabelled" and "Assigned by not recorded" inside the cluster; the compact form is one wrapping flex line with the assigner never truncated.
- `FeaturedPlayer`: facts block on the ground under the band (two columns from 1024 px, left column filled, right kept for the 07-23 chooser); with no clip it shows the kit EmptyState "No recording selected." / "Choose a recording to listen." and no source line. The well's loading and error states are the existing Phase 4 ones ("Drawing spectrogram…" at the final size; failure leaves the transport working).
- The instrument barrel exports `SourceLine`, `ReferenceLabelCluster`, `sourceLineFacts`, `sourceLineText`, `whyPanelDataFromExcerpt`, `formatRecorderTime` and related types.

## Task Commits

1. **Task 1 (tracer): featured source line** - `516138c` (feat)
2. **Task 2 RED: failing source-line and cluster tests** - `5839505` (test)
3. **Task 2 GREEN: reference-label cluster and the RLabel marker** - `0c3979a` (feat)

## Verification

Tracer feedback gate (auto mode): the tracer's `<verify>` (typecheck plus `listen-featured.spec.ts`) passed end to end before Task 2, so `⚡ Tracer verified end-to-end — expanding` applied.

- RED: the three cluster tests failed on the missing component while the nine source-line tests already passed; GREEN: all 12 pass.
- `npm run typecheck` clean; `npm run lint` 0 errors (19 pre-existing warnings, none in this plan's files); `npm test` 114 files, 2089 tests pass; `node scripts/check-feature-fence.mjs` OK; `semantic-tokens` and `copy-claims` pass.
- `listen-featured.spec.ts` 2 of 2 through the scratchpad Playwright config; `listen-playback`, `listen-bands`, `listen-type-scale`, `a11y` and `routes` specs still pass (44 passed in that run).
- Acceptance greps: `SourceLine` in FeaturedPlayer.tsx 2 (>= 1); `data-rlabel` in RLabel.tsx 1 (>= 1).

## Deviations from Plan

### Auto-fixed Issues

None needed fixing in the plan's own scope.

### Plan interpretation

- **[Rule 3 - Blocking] RLabel data-attribute pass-through.** The compact cluster needs a marker on the RLabel root; RLabel took no extra props. `RLabelProps` now extends `HTMLAttributes<HTMLDivElement>` (rest spread, root otherwise unchanged), a generic form of the plan's "add data-rlabel" edit. Commit `0c3979a`.
- **Source-line links open in the same tab.** The plan names only `rel="noopener noreferrer"`; a new-tab hint would put extra text inside the sentence, which the UI-SPEC fixes exactly.
- **`datasetUrl` added to `whyPanelDataFromExcerpt`** beyond the listed fields so the Why panel's Dataset row links (safe https only).

**Total deviations:** 1 blocking-type adjustment, 2 small interpretations. **Impact:** none on scope or behaviour.

## Deferred Issues

- `tests/e2e/explore-targets.spec.ts` "site selected" fails at 768 and 1440 on /explore: region-source reference links (`McWilliam et al. 2017 ...`, from `region-sources.ts`, rendered in the explore inspector) are under 44 px. This plan touches neither that file nor the explore inspector; it was found while running the wider target sweep and is pre-existing from this plan's point of view. Not fixed (out of scope).

## Known Stubs

None. The right column of the facts block is intentionally empty until 07-23 adds the chooser (the plan reserves it).

## Threat Flags

None. T-07-21 (link injection) is mitigated: every href goes through `safeHttpsUrl`, DOIs through `doiUrl`, `rel="noopener noreferrer"`, and the unit test shows `javascript:` and `http:` licence URLs and a missing DOI render as text.

## Self-Check: PASSED

- Created files found: source-line.ts, SourceLine.tsx, ReferenceLabelCluster.tsx, source-line.test.tsx, listen-featured.spec.ts.
- Commits `516138c`, `5839505`, `0c3979a` are on the branch.
