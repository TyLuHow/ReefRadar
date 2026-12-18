---
phase: 06-instrument-shell-atlas
fixed_at: 2026-12-17T22:15:00Z
review_path: /Users/tylerlubyhoward/Projects/ReefRadar/.planning/phases/06-instrument-shell-atlas/06-REVIEW.md
iteration: 1
findings_in_scope: 3
fixed: 3
skipped: 0
status: all_fixed
---

# Phase 6: Code Review Fix Report

**Fixed at:** 2026-12-17
**Source review:** /Users/tylerlubyhoward/Projects/ReefRadar/.planning/phases/06-instrument-shell-atlas/06-REVIEW.md
**Iteration:** 1

**Summary:**
- Findings in scope: 3 (WR-01, WR-02, WR-03; IN-01 to IN-04 are out of scope for `critical_warning`)
- Fixed: 3
- Skipped: 0

## Fixed Issues

### WR-01: The new bottom padding can make a fit impossible on a short map

**Files modified:** `dashboard-next/src/features/explore/geometry.ts`, `dashboard-next/src/features/explore/AtlasStage.tsx`, `dashboard-next/tests/unit/explore-geometry.test.ts`
**Commit:** 4817627
**Applied fix:** `fitPadding` takes the map height and caps the bottom padding so at least `MIN_FIT_ROOM` (48 px) stays between the paddings; `applyCameraRequest` passes `map.getContainer().clientHeight`. A unit test covers map heights of 100 to 390 px with the Half-sheet inset and a tall map that keeps the full padding. The existing `sheetInsetPx` cap is unchanged. A short-viewport e2e case (for example 844x390) was not added.
**Status:** fixed: requires human verification (padding arithmetic is logic; the real camera behaviour was not exercised in a browser).

### WR-02: Restoring focus after a hexagon click also pops the first site's label chip

**Files modified:** `dashboard-next/src/features/explore/focus.ts`, `dashboard-next/src/features/explore/MarkLayer.tsx`, `dashboard-next/tests/unit/explore-focus.test.ts` (new), `dashboard-next/tests/e2e/explore-fixes.spec.ts`
**Commit:** 70fe1e4
**Applied fix:** The path was confirmed in code: `onPressCapture` sets `lastPointerType` to the pointer type, the layout effect restores focus with `holdCamera` true, and `onFocusIn` showed the chip for anything but touch. A new pure helper `showsChipOnFocus(lastInput, restoring)` now gates it: restored focus shows the chip only when the last input was the keyboard, and a stale focus chip is cleared otherwise. Focus is still restored for pointer users, and the keyboard path is unchanged (it still moves focus to the first site and still shows the chip), so the existing "Enter on a hexagon" e2e is unaffected. A unit test covers the helper. A new e2e case (mouse click on a hexagon, then no visible chip about the first site) was written but NOT run, as instructed.
**Status:** fixed: requires human verification (the browser behaviour was inferred from code and not observed).

### WR-03: A new unit test passes vacuously

**Files modified:** `dashboard-next/tests/unit/explore-fixes.test.tsx`
**Commit:** c56ee54
**Applied fix:** The early return is now `expect(bare).toBeDefined()` with a message, and the test asserts no `<p>` reads `NOT_RECORDED` (scoped to paragraphs because `NotRecorded` spans elsewhere in the view can carry the same text). Checked that the test fails when the old `label_original ?? NOT_RECORDED` branch is forced on, and passes on the current code.

## Verification

- Ran in an isolated worktree under `.claude/worktrees/` whose `dashboard-next/node_modules` was a symlink to the main checkout's (it held no dependencies of its own). After cleanup, `npx vitest run tests/unit/explore` (15 files, 287 tests) and `npx tsc --noEmit` were run again in the main checkout and passed.
- `npx eslint` on every changed file: clean.
- Playwright was not run (heavily loaded Mac). One new e2e test was added and not run.

## Notes

- The fast-forward of `redesign/v2-discovery` failed the first time because a docs commit (1251e4b) landed on the branch while the fixer ran. The temp branch was deleted before this was noticed, so the three fix commits were cherry-picked onto the branch (original hashes 3bfcec9, 252573a, 83d986a; hashes above are the ones now on the branch). The branch is clean and nothing was pushed.
- Commits carry `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` per the attribution reminder for this session, not the Opus 5.5 line named in the task notes.

---

_Fixed: 2026-12-17_
_Fixer: Claude (gsd-code-fixer)_
_Iteration: 1_
