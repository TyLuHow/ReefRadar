---
phase: 06-instrument-shell-atlas
plan: 10
subsystem: ui
tags: [contract, embeddings, sha256, cosine-similarity, nearest-sites, inspector, numpy-reference, playwright, vitest]
status: complete

requires:
  - phase: 06-instrument-shell-atlas (plan 08)
    provides: SiteView sections, inspector-copy.ts, InspectorPanel view switch, useContract/QueryClient context
  - phase: 06-instrument-shell-atlas (plan 05)
    provides: the AtlasStage rule that a site selected below zoom 6 flies to zoom 7
provides:
  - fetchVerifiedBytes, loadEmbeddings, EmbeddingMatrix (contract client; sha256, byte length and count x dim x 4 verified, float32 little-endian decoded with DataView)
  - useEmbeddings (barrel export; useProjection's query policy)
  - rankNearest (float64 cosine, norms cached per matrix, self excluded, ties by site_id)
  - NearestSites Inspector section (rank only, dataset and place beside each neighbour, subtitle, caveat, honest absences, skeleton loading)
  - nearestSubtitle, NEAREST_CAVEAT, NEAREST_NO_EMBEDDING, NEAREST_UNAVAILABLE
  - nearest-reference.py and nearest-reference.json (numpy float64 top five for all 48 embedded sites)
affects: [06-09, 06-11, 06-13, 06-17]

actuals:
  tokens: 13000
  tasks: 3
  commits: 3

tech-stack:
  added: []
  patterns:
    - "A binary contract artifact is fetched through fetchVerifiedBytes (the module's single fetch call) and decoded explicitly; the JSON half (fetchVerified) is built on it"
    - "A committed independent reference (Python generator beside its JSON) is the test oracle for a numeric ranking; the code is fixed, never the reference"
    - "A section whose data cannot be verified shows one honest line and no list, never a fallback list"

key-files:
  created:
    - dashboard-next/src/features/explore/nearest.ts
    - dashboard-next/src/features/explore/views/NearestSites.tsx
    - dashboard-next/tests/fixtures/nearest-reference.py
    - dashboard-next/tests/fixtures/nearest-reference.json
    - dashboard-next/tests/unit/explore-nearest.test.ts
    - dashboard-next/tests/unit/contract-embeddings.test.tsx
  modified:
    - dashboard-next/src/features/contract/client.ts
    - dashboard-next/src/features/contract/hooks.ts
    - dashboard-next/src/features/contract/index.ts
    - dashboard-next/src/features/explore/inspector-copy.ts
    - dashboard-next/src/features/explore/views/SiteView.tsx
    - dashboard-next/tests/unit/contract-client.test.ts
    - dashboard-next/tests/e2e/explore-inspector.spec.ts

key-decisions:
  - "fetchVerified is split into an exported fetchVerifiedBytes (the one fetch call, credentials omit, no headers) and the JSON half built on it, so the no-preflight scan still sees exactly one call site"
  - "loadEmbeddings also checks row_site_ids.length equals count, in addition to the byte length against the manifest bytes and count x dim x 4; all three raise the same ContractIntegrityError"
  - "Focus after pressing a row: selecting remounts the Site view (the ViewTransition is keyed by the selection), so the pressed rank is held in a module variable and the same row position takes focus on the new mount"
  - "The 'selected neighbour' row treatment named in Task 3 has no reachable case: the selected site is excluded from its own list, so no row can be the current selection. It is not built"
  - "NearestSites reads sites through useReferenceSites (cached) rather than a prop, so SiteView's props stay stable; if any ranked neighbour is missing from the sites, the section reads unavailable instead of a short list"

patterns-established:
  - "Rank-only lists print provenance (dataset and place) next to each row and carry a one-line confound caveat"

requirements-completed: [ATLAS-07, ATLAS-01]

duration: 70min
completed: 2026-10-24
---

# Phase 6 Plan 10: Nearest Sites Summary

**Inspector nearest-sites list ranked by float64 cosine over verified SurfPerch embeddings, proven equal to a committed numpy reference for all 48 embedded sites, rank only with dataset and place beside each row.**

## Accomplishments

- Contract module: `fetchVerifiedBytes`, `loadEmbeddings` (sha256, `bytes`, `count x dim x 4` and row count checked; little-endian decode with `DataView`), `useEmbeddings` exported from the barrel. One `fetch(` call remains in `client.ts`.
- `rankNearest` equals the numpy float64 top five for every one of the 48 embedded sites, never lists the site itself, breaks ties by site_id and returns null for a site with no row.
- `NearestSites` in the Site view after the evidence line: "NEAREST SITES", the method subtitle (dim from the manifest, `count - 1` others), five 44 px rows (rank, status mark, id, "{Dataset} · {Place}"), the confound caveat. A location-only site and an unverifiable embeddings file each read their own line with no list; loading holds five 44 px skeleton rows.
- Pressing a row selects that site (`site=` push), focus stays on the same row position, and below zoom 6 the existing Atlas rule flies the map to zoom 7 (asserted in e2e).

## Task Commits

1. Task 1 (tracer): `cb0082c` feat(06-10): nearest sites from verified embeddings in the Inspector
2. Task 2: `afa94f3` test(06-10): numpy float64 reference for all 48 sites and embeddings loader integrity tests
3. Task 3: `6bb4eb1` feat(06-10): complete the nearest-sites section with subtitle, caveat, absences and loading

Tracer gate: the tracer's e2e verify was re-run end to end after the commit (auto mode) and passed before expansion.

## Verification

- `npx vitest run` (whole suite): 100 files, 1846 tests pass. `npm run typecheck`: clean. `npm run lint`: 0 errors (20 pre-existing warnings, none in files of this plan).
- `node scripts/check-contract-fence.mjs` and `node scripts/check-feature-fence.mjs`: OK.
- `npx playwright test --project=e2e tests/e2e/explore-inspector.spec.ts` (private port 3190): 7 of 7 pass, including "nearest sites", "nearest: location-only site" and "nearest: low-zoom fly-in".
- `py -3.12 dashboard-next/tests/fixtures/nearest-reference.py` regenerates `nearest-reference.json` with no diff.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Test regex matched the subtitle's own words**
- **Found during:** Task 3
- **Issue:** the no-score assertion `/similarity:?\s*[-\d.]/` matched "cosine similarity." in the required subtitle.
- **Fix:** the pattern now requires a digit after "similarity" (`/similarity:?\s*[-−]?\d/`); the section text is otherwise unchanged.
- **Files modified:** dashboard-next/tests/unit/explore-nearest.test.ts
- **Commit:** 6bb4eb1

### Plan items not built

- The "selected neighbour row uses the collection selected treatment" clause (Task 3, item 2) has no reachable case, since the current selection is excluded from its own list. Documented in key-decisions; no dead code added.
- Task 1's e2e used a placeholder check until the reference existed; Task 3 replaced it with the full comparison to `nearest-reference.json`.

### Incident

A scripted Python rewrite of `explore-nearest.test.ts` truncated the file (default cp1252 write of a non-ASCII character). The file was restored from the Task 2 commit and the Task 3 tests were re-added with the Edit tool before anything was committed; no committed content was affected.

## Known Stubs

None.

## Threat Flags

None. The embeddings fetch stays within the existing contract trust boundary (T-06-10-01 sha256 and double byte-length check, T-06-10-02 single fetch with credentials omit and no headers, scanned by contract-no-preflight.test.ts; T-06-10-03 generator verifies sha256 and regenerates with no diff; T-06-10-04 norms cached per matrix).

## Self-Check: PASSED

Created files exist (nearest.ts, NearestSites.tsx, nearest-reference.py and .json, explore-nearest.test.ts, contract-embeddings.test.tsx); commits cb0082c, afa94f3 and 6bb4eb1 are in `git log`.
