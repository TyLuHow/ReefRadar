---
phase: 06-instrument-shell-atlas
fixed_at: 2026-12-16
review_path: .planning/phases/06-instrument-shell-atlas/06-REVIEW.md
iteration: 1
fix_scope: all
findings_in_scope: 15
fixed: 15
skipped: 0
status: all_fixed
---

# Phase 6 Review Fixes

All in commit `5ee1f42` (quick task 261216-r61).

| Finding | Fix | Test |
|---|---|---|
| WR-01 | The Site view shows the dataset's label and definition whenever the contract has them; the status basis follows for `unknown`. The UI-SPEC line is corrected | unit |
| WR-02 | One site: open and refit at zoom 7. Several: fits are capped at zoom 15, as cluster fits already were | e2e (opening; the Back refit has no test) |
| WR-03 | Without WebGL the sound lens draws its plot and marks over a plain element | e2e |
| WR-04 | "Loading sites…", "Sites could not be loaded." and "Show sites" instead of a zero count | unit |
| WR-05 | The tiles line clears when a basemap tile loads after the failure | e2e |
| WR-06 | Focus goes from a removed hexagon to the same place's first site, without moving the camera | e2e |
| WR-07 | The sheet puts focus on the heading or the handle | unit |
| WR-08 | The Inspector puts focus on the new view's heading | unit |
| WR-09 | Removing the last chip puts focus on the Bench button | unit |
| WR-10 | The Bench pauses while the compare dialog is open, and does not resume by itself | unit and e2e |
| WR-11 | "Fly to" is absent in the Table view. Not covered: the place lens after the map itself failed, where the button still does nothing | unit and e2e |
| WR-12 | The live region's text is keyed, so a repeat is new content | unit (store only; not heard in a screen reader) |
| IN-01 | "1 site" | none (seen in the browser) |
| IN-02 | One `useMediaQuery` | existing |
| IN-03 | `/explore` or `/explore/...` only | none |
