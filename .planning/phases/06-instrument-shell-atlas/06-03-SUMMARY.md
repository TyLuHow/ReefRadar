---
phase: 06-instrument-shell-atlas
plan: 03
subsystem: ui
tags: [nuqs, url-state, maplibre, history, a11y, live-region, playwright, vitest]

requires:
  - phase: 06-instrument-shell-atlas (plan 01)
    provides: exploreParsers (site, lat, lng, z), AtlasStage, ExploreWorkspace, InspectorPanel, e2e support
  - phase: 02-data-contract
    provides: useReferenceSites and the ContractSite shape
provides:
  - url-state module with all 18 UI-SPEC keys typed, plus useExploreActions, useCamera, useSelection (site and cluster), sanitizeExploreState, roundCamera, filterStateOf
  - camera to URL write (once per moveend, replace) and URL to camera apply (Back, Forward, pasted URL) without a move loop
  - ids, recordings and compare helper modules
  - transient explore store (announcement, notice, hover, camera request, sheet and filter-sheet state)
  - AtlasHeader (computed count, Copy link), skip links, polite live region, one-replace URL cleanup, attribution row
affects: [06-04, 06-05, 06-06, 06-07, 06-11, 06-15, 06-17]

actuals:
  tokens: 25000
  tasks: 3
  commits: 7

tech-stack:
  added: []
  patterns:
    - "Selection writers use the nuqs updater form and return {} for a no-op, so a click on empty map with nothing selected adds no history entry"
    - "Camera is written once per moveend with its own replace call; a flag plus a last-known-camera ref stop the URL from echoing back into the map"
    - "sanitizeExploreState takes the raw query so it can clean junk the parsers silently dropped; keys outside exploreParsers (cv) are never compared or written"
    - "Selection, cleanup and attribution live in small sibling components so a pan (a URL change) does not re-render the workspace"

key-files:
  created:
    - dashboard-next/src/features/explore/ids.ts
    - dashboard-next/src/features/explore/recordings.ts
    - dashboard-next/src/features/explore/compare.ts
    - dashboard-next/src/features/explore/store.ts
    - dashboard-next/src/features/explore/workspace-copy.ts
    - dashboard-next/src/features/explore/AtlasHeader.tsx
    - dashboard-next/tests/unit/explore-url.test.ts
    - dashboard-next/tests/unit/explore-workspace.test.tsx
    - dashboard-next/tests/e2e/explore-url.spec.ts
  modified:
    - dashboard-next/src/features/explore/url-state.ts
    - dashboard-next/src/features/explore/AtlasStage.tsx
    - dashboard-next/src/features/explore/ExploreWorkspace.tsx
    - dashboard-next/src/features/explore/InspectorPanel.tsx
    - dashboard-next/tests/e2e/support/explore.ts

key-decisions:
  - "The parsers drop what they cannot read, so cleaning needs the raw query: sanitizeExploreState takes an optional raw URLSearchParams and adds any explore key whose text is not the canonical serialisation of the sanitised state"
  - "A partial or non-finite camera is ignored and its stray keys are removed in the cleanup patch"
  - "Camera rounding works on the decimal text of the number (1.0005 is 1.001); multiplying first rounds it down"
  - "The Atlas centres on the selected site at zoom 7 when the URL has no camera (UI-SPEC Restore on load)"
  - "Sanitize runs once per loaded site list and uses window.location.search at that moment, so it never mistakes nuqs's throttled pending write for a dirty URL"
  - "Skip links focus their target explicitly on click (preventDefault) because a fragment link only scrolls"

patterns-established:
  - "URL history: push for site, cluster, view, lens, cmp; replace for filters, exclude flags, sort, bench, camera; never mixed in one setState call"
  - "A notice from the URL cleanup is shown in the Inspector until the next selection and announced once in the live region"

requirements-completed: [PERSIST-01, ATLAS-01]

coverage:
  - id: D1
    description: "A copied /explore URL reopened in a fresh browser context restores the selection and the camera to within the rounding step"
    requirement: "PERSIST-01"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore-url.spec.ts#fresh context restores selection and camera"
        status: pass
    human_judgment: false
  - id: D2
    description: "A selection pushes one history entry, a pan pushes none, Back undoes the selection and the camera follows Back and Forward without a move loop"
    requirement: "PERSIST-01"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore-url.spec.ts#history: select pushes, pan replaces, Back undoes the selection"
        status: pass
    human_judgment: false
  - id: D3
    description: "Rapid sequential selections settle on the last (A5), and ?cv survives a selection push"
    requirement: "PERSIST-01"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore-url.spec.ts#rapid sequential selections settle on the last"
        status: pass
      - kind: e2e
        ref: "tests/e2e/explore-url.spec.ts#cv survives a selection push"
        status: pass
      - kind: unit
        ref: "tests/unit/explore-url.test.ts#a key set and read back across a flush returns the set value (A5)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Every key has one typed parser, defaults are omitted, history is push or replace per key, site and cluster are exclusive, and the URL is validated against the contract and the audio manifest and cleaned with one replace"
    requirement: "PERSIST-01"
    verification:
      - kind: unit
        ref: "tests/unit/explore-url.test.ts (40 tests: parsers, history, selection, roundCamera, sanitizeExploreState, helpers)"
        status: pass
      - kind: e2e
        ref: "tests/e2e/explore-url.spec.ts#unknown id is cleaned with one replace"
        status: pass
    human_judgment: false
  - id: D5
    description: "Selecting a site anywhere keeps focus on the control used, one polite live region announces it, and two skip links are first in the tab order"
    requirement: "ATLAS-01"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore-url.spec.ts#a selection is announced in the live region and focus stays on the mark"
        status: pass
      - kind: e2e
        ref: "tests/e2e/explore-url.spec.ts#skip links come first in the tab order and move focus into the regions"
        status: pass
    human_judgment: false
  - id: D6
    description: "The Atlas header shows the computed site count and Copy link copies location.href, reads Link copied for 2 s and announces success or failure"
    requirement: "ATLAS-01"
    verification:
      - kind: unit
        ref: "tests/unit/explore-workspace.test.tsx#AtlasHeader"
        status: pass
      - kind: e2e
        ref: "tests/e2e/explore-url.spec.ts#the header counts the sites and Copy link copies the address"
        status: pass
    human_judgment: false
  - id: D7
    description: "An attribution row under the workspace carries the citation, DOI and licence of every dataset in the contract"
    verification:
      - kind: e2e
        ref: "tests/e2e/explore-url.spec.ts#the attribution row lists the citation of every dataset in the contract"
        status: pass
    human_judgment: false
  - id: D8
    description: "How the skip links, the Atlas header strip and the attribution row look and read in the three directions at 1440, 1024, 768 and 390 (visual quality)"
    verification: []
    human_judgment: true
    rationale: "No visual baseline for /explore exists yet (06-15 adds the fixtures section); layout and legibility need a human look at the preview"

duration: 35min
completed: 2026-10-24
status: complete
---

# Phase 6 Plan 03: URL State, Selection Focus and the Atlas Header Summary

**The /explore URL is now the complete, validated source of persisted view state: all 18 UI-SPEC keys have one nuqs parser, selection and compare push history while filters, sort, bench and camera replace it, a copied URL reopened in a fresh browser restores the selection and camera, and an invalid URL is cleaned with exactly one replace. Selection never moves focus and is announced through one polite live region; the Atlas header counts sites and copies the link.**

## Performance

- **Duration:** about 35 min
- **Tasks:** 3 (one tracer, two TDD)
- **Files:** 14 (9 created, 5 modified)
- **Commits:** 6 task commits plus this summary

## Accomplishments

- **Tracer (Task 1, commit 78696b9).** `roundCamera`, `cameraDiffers` and `useCamera` in url-state; `AtlasStage` writes `lat`, `lng`, `z` once on `moveend` with history replace and applies a Back, Forward or pasted camera with `jumpTo` under a flag plus a last-known-camera ref, so there is no move loop. The initial fit does not write (a bare `/explore/` stays bare). `separatedPair`, `historyLength` and `searchParam` added to the e2e support. Tracer verify re-run end to end after the commit (auto mode, `workflow.auto_advance`): passed, so expansion tasks went ahead.
- **Every key (Task 2, RED 81d15eb, GREEN 8d60143).** `view`, `lens`, `site`, `cluster`, `status`, `place`, `dataset`, `evidence`, the four `*_x` flags, `sort`, `cmp`, `bench`, `lat`, `lng`, `z`; `useExploreActions` with the right history per key; `sanitizeExploreState`; `ids.ts`, `recordings.ts`, `compare.ts`. 40 unit tests read the real contract sites and the real audio manifest.
- **Transient store, live region, header, cleanup (Task 3, RED 635a9f3, GREEN f802437).** `store.ts`, `workspace-copy.ts`, `AtlasHeader.tsx`; `ExploreWorkspace` gets skip links, the live region, `SelectionAnnouncer`, `UrlCleanup` and the attribution row (one `AttributionFooter` per dataset with a citation record); `InspectorPanel` shows the dropped-id notice.
- Pinned the 18-key list and the free-text refusal in a unit test (9144540), which is the verification for the plan's prohibition.

## Verification

| Command | Result |
|---------|--------|
| `npx vitest run tests/unit/explore-url.test.ts` | 40 passed |
| `npx vitest run tests/unit/explore-workspace.test.tsx` | 14 passed |
| `npm test` (full unit suite) | 93 files, 1718 tests passed |
| `npm run typecheck` | clean |
| `npm run lint` | 0 errors, 20 warnings (the pre-existing 20; none in explore files) |
| `npx playwright test --project=e2e tests/e2e/explore-url.spec.ts tests/e2e/explore.spec.ts` | 14 passed (9 in explore-url, 5 in explore) |
| `grep -c "history: 'replace'" url-state.ts` | 2 (at least 1 required) |
| `grep -c "moveend" AtlasStage.tsx` | 3 (at least 1 required) |
| `grep -c "status_x\|place_x\|dataset_x\|evidence_x" url-state.ts` | 13 (at least 4 required) |
| `grep -c "sanitizeExploreState" url-state.ts` | 1 |
| `grep -c "Skip to Atlas" ExploreWorkspace.tsx` / `role="status"` | 1 / 1 |

The e2e ran against a private port (3177) with a scratch Playwright config that was deleted afterwards, so a parallel agent's server was never reused.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] nuqs testing adapter import path**
- **Found during:** Task 2
- **Issue:** the plan names `nuqs/testing` as the home of `withNuqsTestingAdapter`; in nuqs 2.10.1 `nuqs/testing` exports only the parser round-trip helpers, and the adapter is at `nuqs/adapters/testing`.
- **Fix:** tests import `withNuqsTestingAdapter` and `UrlUpdateEvent` from `nuqs/adapters/testing`. The testing adapter also flushes on a timer even with zero rate limit, so the tests wait out one short tick after each action.
- **Files modified:** tests/unit/explore-url.test.ts, tests/unit/explore-workspace.test.tsx
- **Commit:** 8d60143, f802437

**2. [Rule 2 - Missing critical] The raw query is needed to clean junk the parsers drop**
- **Found during:** Task 2
- **Issue:** a literal parser turns `view=sideways`, `status=healthy,bogus` or `sort=nope:asc` into a clean parsed state, so a sanitiser that only sees the parsed state would never know the address bar is dirty and could not clean it.
- **Fix:** `sanitizeExploreState` accepts an optional `raw` query and adds any explore key whose raw text differs from the canonical serialisation of the sanitised state. `UrlCleanup` passes `window.location.search` once per loaded site list. `cv` is never compared. Without `raw` the function behaves exactly as the plan describes.
- **Files modified:** src/features/explore/url-state.ts
- **Commit:** 8d60143

**3. [Rule 1 - Bug] No-op selection writes would add duplicate history entries**
- **Found during:** Task 2 (reading the nuqs source)
- **Issue:** nuqs does not skip an update that leaves the URL unchanged, and a push of an unchanged URL adds a history entry. `AtlasStage` calls `clearSelection` on every click on empty map, and a second click on the selected mark calls `selectSite` again.
- **Fix:** the selection writers use the updater form and return `{}` when nothing would change, which queues nothing.
- **Files modified:** src/features/explore/url-state.ts
- **Commit:** 8d60143

**4. [Rule 1 - Bug] The two e2e that failed on the first run**
- **Found during:** Task 1
- **Issue:** my edit adding `onMoveEnd` and `loaded.current = true` to the Map element had silently not applied (a scripted replace on CRLF source), so the pan never wrote the URL.
- **Fix:** applied the edit with the Edit tool; the history spec then passed.
- **Commit:** 78696b9

### Additions within the plan's intent

- `useSelection` also returns `clusterId` and `selectCluster` (the cluster is part of the same exclusive selection).
- The camera starts centred on the selected site at zoom 7 when the URL has a site and no camera, and refits all sites when Back reaches an entry that has no camera (UI-SPEC "Restore on load"; Pattern 8).
- `useExploreActions` also exposes `applyPatch` (the one replace the cleanup issues), and `filterStateOf` turns the state into the eight filter fields the rail will read.
- Extra e2e coverage for the must-haves the four named tests did not reach: skip links and their focus targets, the live-region announcement with focus staying on the mark, the header count and Copy link against the real clipboard, and the attribution row. Unit tests pin the exact key list and that `cmp` refuses free text.
- `countLine` also implements the filtered "{k} of {n} sites" form now (the plan left it for 06-04); 06-04 may keep or replace it.

**Total deviations:** 4 auto-fixed (1 blocking, 1 missing-critical, 2 bugs), 0 architectural. **Impact:** none on the plan's goals; the module is complete for later plans.

## TDD Gate Compliance

Task 2 and Task 3 have a `test(06-03)` commit that failed on a missing module (81d15eb, 635a9f3) followed by a `feat(06-03)` commit that made it pass (8d60143, f802437). Task 1 is a tracer with e2e verification only, as the plan specifies; `roundCamera` rejects-and-rounds behaviour was covered by the Task 2 unit tests.

## Known Stubs

- `useExploreStore.cameraRequest` / `requestCamera`, `sheetSnap`, `sheetOpenedOnce` and `filtersOpen` have no consumer yet. The plan defines them here so later plans never edit the store; AtlasStage consumes camera requests in 06-04/06-05, the filter Sheet and InspectorSheet consume the rest. File: dashboard-next/src/features/explore/store.ts. Not recorded in `.planning/WINDOWS.md` (a shared file; recording it here would conflict with the other wave-2 worktrees).
- `useExploreActions` setters for filters, sort, bench, view, lens and compare are tested but not yet wired to controls (the rail, table, toggles and Bench arrive in 06-04 onward).

## Threat Flags

None beyond the plan's register. T-06-03-01 (literal parsers and contract allowlists; unknown ids echoed truncated to 40 characters and rendered as React text), T-06-03-02 (lists deduplicated, `cmp` capped at 3), T-06-03-03 (camera clamped and rounded, non-finite dropped), T-06-03-04 (`exploreParsers` is a fixed object; `cv` is never read or rewritten here) and T-06-03-06 (camera written once per moveend) are implemented as planned. The Copy link button only writes `location.href` to the clipboard on a press.

## Issues Encountered

- `node_modules` was absent in the worktree; `npm ci` from the committed lockfile was run (no package changes).
- `scripts/check-feature-fence.mjs` is not under `dashboard-next/scripts` in this worktree layout, so the fence was verified through the ESLint `no-restricted-imports` block (0 errors) and `tests/unit/feature-fence.test.ts` (passes).

## Open question carried to 06-18

RESEARCH A9: the camera keys `lat` and `lng` are the map centre, which equals a site's coordinates after a centred selection. The UI-SPEC sentence "no site coordinates are written to the URL" is read here as "no site data fields". Unchanged from the plan; the owner should confirm in the 06-18 review.

## Self-Check: PASSED

- Files: all 9 created and 5 modified files exist in the worktree.
- Commits: 78696b9, 81d15eb, 8d60143, 635a9f3, f802437, 9144540 exist on `worktree-agent-a10d571e9194fa71f`.
- STATE.md and ROADMAP.md were not modified.
