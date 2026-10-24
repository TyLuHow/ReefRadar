---
phase: 06-instrument-shell-atlas
plan: 08
subsystem: ui
tags: [inspector, cluster-view, site-view, compare-set, provenance, playwright, vitest]

requires:
  - phase: 06-instrument-shell-atlas (plan 03)
    provides: useSelection, useExploreActions (toggleCompare, clearFilters), compareAddReason, compareSlot, COMPARE_REASON_TEXT, recordedSiteIds, the transient store (announce, requestCamera)
  - phase: 06-instrument-shell-atlas (plan 04)
    provides: filterSites, isHiddenByFilters, deriveClusters
  - phase: 06-instrument-shell-atlas (plan 05)
    provides: the fit-bounds camera request, FIT_PADDING and CLUSTER_FIT_MAX_ZOOM
  - phase: 06-instrument-shell-atlas (plan 06)
    provides: InspectorPanel view switch, notAvailableRows, the Overview and Dataset views
provides:
  - ClusterView (Back to overview, CLUSTER eyebrow, place name, Fly to, computed lines, static Legend, mini-table with add-to-compare, filtered footer, source chips, Clear selection)
  - full SiteView (Back to {Place}, filters note, reference label with assigner and definition, evidence line, source block with place and coordinates, not-available rows, compare, Copy link, Clear selection)
  - compareAddedAnnouncement, compareRemovedAnnouncement
  - coordinateLine, evidenceLine, NOT_RECORDED, HIDDEN_BY_FILTERS, clusterLines, clusterFooter, filtersHide
affects: [06-07, 06-10, 06-11, 06-13, 06-17]

actuals:
  tokens: 10000
  tasks: 3
  commits: 4

tech-stack:
  added: []
  patterns:
    - "A compare control reads the compare set from the URL with its own useQueryStates({ cmp }) subscription and announces after toggleCompare, which itself enforces compareAddReason"
    - "A disabled control's reason is a visible line (Site view) or sr-only text plus a wrapper title and a Tooltip (mini-table cell), because a disabled button receives no pointer or keyboard events"
    - "Cluster lines and legend count the sites that pass the filters (the hexagon's own count); the footer states shown of total and what the filters hide"

key-files:
  created:
    - dashboard-next/src/features/explore/views/ClusterView.tsx
  modified:
    - dashboard-next/src/features/explore/views/SiteView.tsx
    - dashboard-next/src/features/explore/InspectorPanel.tsx
    - dashboard-next/src/features/explore/inspector-copy.ts
    - dashboard-next/src/features/explore/compare.ts
    - dashboard-next/tests/unit/explore-inspector.test.tsx
    - dashboard-next/tests/e2e/explore-inspector.spec.ts

key-decisions:
  - "The Cluster view's two computed lines and the Legend count the filtered members (what the mini-table lists and what the hexagon shows); the footer carries 'Showing k of n' and 'Filters hide h' so the unfiltered total is still stated. clusterLines(cluster, filteredMembers?) falls back to all members when none are given"
  - "SiteView takes an optional `sites` prop (all contract sites) to decide whether the filters hide it; without it a site is never reported hidden. InspectorPanel passes it"
  - "SiteView reads the contract manifest (useContract) for the not-available rows and the dataset version in the Why panel, so it needs the QueryClient context like the Overview"
  - "Coordinates use toFixed(3) with U+2212 for negatives and no sign for a value that rounds to zero"

patterns-established:
  - "Cluster and Site views are siblings under InspectorPanel; hierarchy navigation (Back to overview, Back to {Place}) writes the URL selection and never history-navigates"

requirements-completed: [ATLAS-07, ATLAS-01, PERSIST-01]

coverage:
  - id: D1
    description: "Selecting a cluster fills the Inspector with the Cluster view: Back to overview, eyebrow CLUSTER, the place name, and a mini-table of the cluster's filtered sites in site_id order; Enter or a click on a row selects the site (site= pushed, cluster cleared) and the Site view's Back to {Place} selects the cluster again"
    requirement: "ATLAS-07"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore-inspector.spec.ts#cluster view and hierarchy"
        status: pass
    human_judgment: false
  - id: D2
    description: "Every mini-table row has a 44 px Add {id} to compare button: disabled with 'No recording for this site.' for a site without a committed recording, 'Compare holds up to 3 recordings.' when the set is full, 'Remove {id} from compare' for a member; adding announces 'Added {id} to compare as {A|B|C}.' and writes cmp"
    requirement: "PERSIST-01"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore-inspector.spec.ts#cluster add-to-compare and footer"
        status: pass
      - kind: unit
        ref: "tests/unit/explore-inspector.test.tsx#SiteView Add to compare (disabled reasons, add, full, remove) and compare announcements"
        status: pass
    human_judgment: false
  - id: D3
    description: "The footer reads 'Showing {k} of {n} sites in this cluster' and, when filters hide some, 'Filters hide {h} sites.' with a quiet Clear filters; the computed lines and the legend count the filtered members; Fly to {Place} shows only in the place lens"
    requirement: "ATLAS-07"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore-inspector.spec.ts#cluster add-to-compare and footer"
        status: pass
      - kind: unit
        ref: "tests/unit/explore-inspector.test.tsx#site and cluster copy (clusterLines, clusterFooter, filtersHide)"
        status: pass
    human_judgment: false
  - id: D4
    description: "The Site view shows the id wrapping at underscores, status mark and word, the reference label with definition in quotes, 'Assigned by' and a label chip (status_basis for unknown; label_note and period as notes), the evidence line, the Source block (dataset link, own-line DOI or 'Not recorded' with doi_note, licence, place, 3-decimal coordinates and 'Location precision: site'), the not-available rows and the actions"
    requirement: "ATLAS-07"
    verification:
      - kind: unit
        ref: "tests/unit/explore-inspector.test.tsx#SiteView"
        status: pass
    human_judgment: false
  - id: D5
    description: "A selected site hidden by the filters shows 'This site is hidden by the current filters.' with a quiet Clear filters; a site that passes shows neither"
    requirement: "ATLAS-01"
    verification:
      - kind: unit
        ref: "tests/unit/explore-inspector.test.tsx#SiteView hidden-by-filters note"
        status: pass
    human_judgment: false
  - id: D6
    description: "No status or reference label is shown without its assigner and its definition (or the status basis for an unknown site) beside it; every href passes safeHttpsUrl or doiUrl and contract text renders as React text only"
    requirement: "ATLAS-07"
    verification:
      - kind: unit
        ref: "tests/unit/explore-inspector.test.tsx#SiteView (labelled site, unknown site, DOI link, null DOI)"
        status: pass
    human_judgment: false
  - id: D7
    description: "How the Cluster and Site views look and read in the three directions: density of the mini-table, the wrapped long ids and definitions, the reason affordance on disabled add buttons for a sighted mouse user"
    verification: []
    human_judgment: true
    rationale: "No visual baseline for /explore exists yet (06-15 adds it). A disabled button gets no pointer events, so the reason is a native title on a wrapper plus sr-only text; whether that is discoverable enough needs a human look at the preview"

duration: 55min
completed: 2026-10-24
status: complete
---

# Phase 6 Plan 08: Inspector Cluster and Site Views Summary

**A cluster now opens in the Inspector with honest computed counts, a status legend and a site mini-table whose rows select a site or join the compare set (recording required, three at most, with the reasons said), and a site shows its full reference label with assigner and definition, evidence line, sources, absences and actions, with Back moving up the hierarchy.**

## Performance

- **Duration:** about 55 min
- **Tasks:** 3 (one tracer, one TDD, one auto)
- **Files:** 7 (1 created, 6 modified)
- **Commits:** 4 task commits (tracer, RED, GREEN, Cluster) plus this summary

## Accomplishments

- **Tracer (Task 1, 0fef92a).** `ClusterView` (Back to overview, CLUSTER, place name, mini-table of the cluster's filtered sites sorted by site_id with `onRowAction`), the `InspectorPanel` route for a known cluster slug, and "Back to {Place}" on the Site view. The e2e opens `/explore/?cluster=florida-keys`, counts rows against the contract, presses Enter on the first row (site set, cluster cleared) and uses Back to return (cluster set, site cleared). Tracer verify passed before expansion (auto mode).
- **Full Site view (Task 2, RED 9c76908, GREEN edfd2d1).** Filters note with Clear filters, reference label block, evidence line with a dashed mark for location-only sites, Source block (dataset, own-line DOI or "Not recorded" with `doi_note`, licence, place, coordinates to 3 decimals with U+2212, "Location precision: site"), not-available rows from the manifest coverage, Add or Remove compare with visible reason text, Copy link to this site (header behaviour and messages), Clear selection. 25 new tests (47 in the file) read the real contract and audio manifest.
- **Full Cluster view (Task 3, b12fead).** Fly to {Place} (place lens only, fit-bounds with 48 px padding), computed lines, static Legend with the Evidence group, an action column with 44 x 44 Plus or X buttons (reasons, announcements), footer "Showing k of n" and "Filters hide h sites." with Clear filters, one source ProvenanceChip per dataset present, Clear selection. The e2e covers South Sulawesi: a disabled add for a site without a clip, an add for a site with one (cmp, "Added ... as A."), and a status filter that hides computed members.

## Verification

| Command | Result |
|---------|--------|
| `npx vitest run tests/unit/explore-inspector.test.tsx tests/unit/semantic-tokens.test.ts tests/unit/copy-claims.test.ts` | 91 passed |
| `npm test` (full unit suite) | 1814 passed |
| `npm run typecheck` | clean |
| `npm run lint` | 0 errors, 20 warnings (the pre-existing 20; none in explore files) |
| `npx playwright test` explore-inspector, explore, explore-url, a11y (production build, private port 3188) | 40 passed (4 in explore-inspector) |
| `grep -c onRowAction ClusterView.tsx` | 1 |
| `grep -c "Assigned by" SiteView.tsx` / `grep -c "Location precision: site" SiteView.tsx` | 1 / 1 |
| `grep -c "Fly to" ClusterView.tsx` / `grep -c compareAddReason ClusterView.tsx` | 2 / 3 |

The scratch Playwright config (and one scratch screenshot spec) were deleted afterwards.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical functionality] Reason for a disabled add button reachable without hover**
- **Found during:** Task 3 (screenshot check)
- **Issue:** a disabled button receives no pointer or keyboard events, so the Tooltip the plan names never opens on it; the reason ("No recording for this site.") would be invisible to a sighted mouse user and to assistive technology.
- **Fix:** the Tooltip stays, and the cell also carries the reason as sr-only text and as a native `title` on the wrapper. The Site view shows the reason as a visible line under the button.
- **Files modified:** src/features/explore/views/ClusterView.tsx, views/SiteView.tsx
- **Commit:** b12fead, edfd2d1

### Additions within the plan's intent

- `SiteView` gained an optional `sites` prop (all contract sites) so it can tell whether the filters hide the site; `InspectorPanel` passes it.
- `clusterLines(cluster, filteredMembers?)` counts the filtered members when given (the plan's signature); the Legend uses the same set, so the lines, the legend, the hexagon's count and the table rows agree, and the footer states the unfiltered total.
- An empty mini-table (every member hidden) shows "No sites in this cluster match the filters." through `renderEmptyState`.

**Total deviations:** 1 auto-fixed (missing accessibility affordance), 0 architectural. **Impact:** none on the plan's goals.

## TDD Gate Compliance

Task 2: `test(06-08)` 9c76908 failed (25 of 47 tests) followed by `feat(06-08)` edfd2d1 that made all pass (one assertion fixed first: the expected value 81.9275 rounds to .927 in binary floating point, so the test uses 81.9276). Task 1 is a tracer verified by e2e as specified; Task 3's behaviour is covered by the Task 2 copy tests and the Task 3 e2e.

## Known Stubs

None. Not recorded in `.planning/WINDOWS.md` (shared file). Items belonging to later plans, not stubs: the Site view's "Nearest sites" section (06-10) and narrow-screen Bench section (06-13); the Atlas hover link between rows and marks (`setHovered`) is not wired for mini-table rows.

## Threat Flags

None beyond the plan's register. T-06-08-01 (every href passes `safeHttpsUrl` or `doiUrl`, plain text otherwise, `rel="noopener noreferrer"`), T-06-08-02 (definitions, notes, status basis and period render as React text) and T-06-08-03 (`toggleCompare` enforces `compareAddReason`; the buttons are also disabled for the blocked reasons) are implemented as planned.

## Issues Encountered

- A first run of a combined git command was refused by the worktree guard; git calls were split into plain commands.
- An unsigned decimal test expectation (81.9275 to 3 places) was wrong, not the code; corrected in the test.

## Self-Check: PASSED

- Files: ClusterView.tsx exists; SiteView.tsx, InspectorPanel.tsx, inspector-copy.ts, compare.ts, explore-inspector.test.tsx, explore-inspector.spec.ts are modified and committed.
- Commits 0fef92a, 9c76908, edfd2d1, b12fead exist on `worktree-agent-aa84f6c73969f257d`.
- STATE.md, ROADMAP.md and WINDOWS.md were not modified; scratch Playwright files were deleted.
