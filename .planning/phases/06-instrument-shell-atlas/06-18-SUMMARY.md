---
phase: 06-instrument-shell-atlas
plan: 18
subsystem: testing
tags: [playwright, visual-regression, explore, ci, git-lfs, review-page, owner-review]

requires:
  - phase: 06-instrument-shell-atlas
    provides: "explore-shots project, names module and CI dispatch wiring (06-16); cross-cutting gates (06-17); D-04 gate board (06-02)"
  - phase: 04-design-system-instrument-primitives
    provides: "fixtures-shots baselines, fail-closed gate and review page generator to mirror (04-24)"
provides:
  - "40 explore-shots baselines and 16 regenerated composition-* fixtures baselines from CI dispatch 49724861759, in Git LFS"
  - "explore-shots.spec.ts gate that fails closed in CI and still skips locally"
  - "tests/unit/explore-baselines.test.ts: exact expected-set guard, by file name"
  - "docs/deploy/phase-6-explore-review/index.html and its generator with --check"
  - "docs/deploy/PHASE-6-VISUAL-REVIEW.md: review record with the owner decision keep-atlas"
affects: [phase-7]

actuals:
  tokens: 13689
  tasks: 3
  commits: 3

tech-stack:
  added: []
  patterns:
    - "Baseline-set guards compare file names only, so they pass for LFS pointers and real images alike"

key-files:
  created:
    - dashboard-next/tests/unit/explore-baselines.test.ts
    - scripts/build-explore-review.mjs
    - docs/deploy/phase-6-explore-review/index.html
    - docs/deploy/PHASE-6-VISUAL-REVIEW.md
  modified:
    - dashboard-next/tests/e2e/explore-shots.spec.ts

key-decisions:
  - "Owner decision 2026-12-15: keep-atlas. The built Atlas workspace stays the Phase 6 layout and Atlas stays the default direction"

requirements-completed: [ATLAS-01, ATLAS-08]

coverage:
  - id: D1
    description: "The workspace and its alternate directions are under screenshot regression against 40 committed baselines, and the gate fails in CI when a baseline is missing"
    requirement: "ATLAS-01"
    verification:
      - kind: e2e
        ref: "dashboard-next/tests/e2e/explore-shots.spec.ts (CI run 49728496152, visual job)"
        status: pass
      - kind: unit
        ref: "dashboard-next/tests/unit/explore-baselines.test.ts"
        status: pass
    human_judgment: false
  - id: D2
    description: "Only composition-* fixtures baselines changed and the 33 legacy baselines are untouched"
    verification:
      - kind: unit
        ref: "dashboard-next/tests/unit/legacy-baselines.test.ts"
        status: pass
      - kind: unit
        ref: "dashboard-next/tests/unit/fixtures-baselines.test.ts"
        status: pass
    human_judgment: false
  - id: D3
    description: "The review page references every explore baseline, the composition fixtures and the gate board captures"
    verification:
      - kind: other
        ref: "node scripts/build-explore-review.mjs --check"
        status: pass
    human_judgment: false
  - id: D4
    description: "Five manual checks on real devices: sheet drag, playback by ear, semantic zoom thresholds, sound-space pan or zoom, morph smoothness"
    requirement: "ATLAS-01"
    verification: []
    human_judgment: true
    rationale: "Touch drag, audio output and motion quality cannot be judged by a headless browser; the owner reported no results yet"

completed: 2026-12-15
status: complete
---

# Phase 6 Plan 18: Explore baselines, fail-closed gate and owner review Summary

**40 explore and 16 composition baselines from CI dispatch 49724861759 are committed and enforced, the review page and record are in place, and the owner chose `keep-atlas` on 2026-12-15.**

## Task commits

1. **Task 1: snapshot dispatch and baselines** (orchestrator) - `7a229cc`
2. **Task 2: fail-closed gate, guard, review page and record** - `562598e`
3. **Task 3: owner decision** - recorded in the commit that adds this summary

## Verification

| Check | Result |
|---|---|
| Push CI run 49728496152 on `562598e` | every job green; `visual` passed all three screenshot projects |
| `explore-baselines`, `fixtures-baselines`, `legacy-baselines` unit tests | 3 files, 9 tests passed |
| `npm test`, `npm run lint`, `npm run typecheck` | 1961 tests passed; 0 lint errors; clean |
| `node scripts/build-explore-review.mjs --check` | OK: 40 explore, 32 composition and 12 gate board images |
| `node scripts/check-citations.mjs --scope all` | OK |

## Deviations from plan

- **Work before Task 1.** The push CI run on `379144a` had three e2e failures outside the expected set, so the checkpoint stopped for investigation. Commit `2ecc2fa` fixed them in the tests: the fixtures toolbar tests now run on a light page, because WebGL start-up on the index could block the page for longer than the 5 s timeout. Push run 49722178393 then passed e2e (727 tests). That fix was made outside a GSD command.
- **The dispatch run was not fully green.** Its `visual` job and both uploads succeeded, but `e2e` failed two axe checks of the explore-workspace section. The cause is timing: the checks fail only when axe runs before the map has loaded.
- **Commit identity.** Commits use the GitHub noreply address, not the address named in the plan.
- Task 2 ran on the main working tree, because a separate worktree would have started from `main`.

## Open items

- The axe failure can return until the tray and the test wait are changed. It is listed with the other follow-ups in `docs/deploy/PHASE-6-VISUAL-REVIEW.md`.
- The five manual checks and the three open questions in that record are still pending.
