---
phase: 06-instrument-shell-atlas
fixed_at: 2026-12-17T22:40:00Z
review_path: /Users/tylerlubyhoward/Projects/ReefRadar/.planning/phases/06-instrument-shell-atlas/06-REVIEW.md
iteration: 2
findings_in_scope: 1
fixed: 1
skipped: 0
status: all_fixed
---

# Phase 6: Code Review Fix Report

**Fixed at:** 2026-12-17
**Source review:** 06-REVIEW.md (round 2)
**Iteration:** 2

**Summary:**
- Findings in scope: 1 (WR-01; IN-01 to IN-05 are out of scope for `critical_warning`)
- Fixed: 1
- Skipped: 0

Round 1 (kept as `06-REVIEW-FIX.iter2.md`) fixed the first review's WR-01, WR-02 and WR-03 in commits
4817627, 70fe1e4 and c56ee54. The round-2 review confirmed all three and raised one new warning, about
the browser test added for the second of them.

## Fixed Issues

### WR-01: The new e2e test for "no chip after a mouse click on a hexagon" passes whether or not the bug is present

**Files modified:** `dashboard-next/tests/e2e/explore-fixes.spec.ts`
**Commit:** 6dfd1d9
**Applied fix:** After the click, the test moves the pointer outside the Atlas (so no site mark is
hovered), checks that focus reached the first site mark, polls `__exploreMap.isMoving()` until the fly
has ended, and only then asserts that no visible label chip names that site. A chip is drawn only when
the map is not moving, so the old test could never see one.

## Verification

Run locally with one worker on Chromium 1255, with the Mac's load average about 3:

- On the fixed code the test passes (1 passed, 9.9 s).
- With the old line `if (lastPointerType.current !== 'touch') showChip(key, 'focus');` restored in
  `MarkLayer.tsx`, the test fails on the chip count. The fixed line was put back afterwards.

## Notes

The orchestrator applied this one-file fix itself instead of spawning `gsd-code-fixer`, and did not run
a third re-review: the only change since the round-2 review is this test, and the run above shows it
now fails without the fix and passes with it. The round-2 info items IN-01 to IN-05 stay open.
