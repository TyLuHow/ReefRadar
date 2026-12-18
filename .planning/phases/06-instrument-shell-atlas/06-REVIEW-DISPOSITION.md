---
phase: 06
review: 06-REVIEW.md
titles: json
findings:
  - id: WR-01
    severity: warning
    disposition: fixed
    title: "The new e2e test for \"no chip after a mouse click on a hexagon\" passes whether or not the bug is present"
  - id: IN-01
    severity: info
    disposition: open
    title: "The tiles-failed line clears as soon as any basemap tile loads, so a partial failure can flicker"
  - id: IN-02
    severity: info
    disposition: open
    title: "A map that failed after it had loaded stays in `map` state"
  - id: IN-03
    severity: info
    disposition: open
    title: "The compact table header relies on the internal markup of `Column`"
  - id: IN-04
    severity: info
    disposition: open
    title: "The consolidated compare notice says \"no recording\" for ids the contract does not know"
  - id: IN-05
    severity: info
    disposition: open
    title: "`FilterRail` carries its own copy of the location-only mark"
  - id: WR-02
    severity: warning
    disposition: fixed
    title: "Restoring focus after a hexagon click also pops the first site's label chip"
  - id: WR-03
    severity: warning
    disposition: fixed
    title: "A new unit test passes vacuously"
  - id: WR-04
    severity: warning
    disposition: fixed
    title: "The tablet and phone Peek line and the Filters button say \"0 sites\" while the contract loads or has failed"
  - id: WR-05
    severity: warning
    disposition: fixed
    title: "The \"Map tiles could not be loaded\" line latches on one tile error and never clears"
  - id: WR-06
    severity: warning
    disposition: fixed
    title: "Pressing Enter on a hexagon unmounts the focused button and focus falls to the page"
  - id: WR-07
    severity: warning
    disposition: fixed
    title: "Inspector sheet: \"Open details\" and Escape from Half destroy the focused control"
  - id: WR-08
    severity: warning
    disposition: fixed
    title: "Actions inside the Inspector swap the view and drop focus, except in Nearest sites"
  - id: WR-09
    severity: warning
    disposition: fixed
    title: "Removing the last compare chip leaves focus on the page, and the fallback is unreachable"
  - id: WR-10
    severity: warning
    disposition: fixed
    title: "The Bench clip keeps playing under the compare dialog, and the deck then plays on top of it"
  - id: WR-11
    severity: warning
    disposition: fixed
    title: "\"Fly to\" buttons stay in the Table view and do nothing"
  - id: WR-12
    severity: warning
    disposition: fixed
    title: "Repeating an action re-announces nothing, because the live-region text does not change"
open: 5
total: 17
recorded: 2026-12-18T04:15:45.082Z
---

# Phase 06: Code Review Disposition

| Finding | Severity | Disposition | Source |
|---------|----------|-------------|--------|
| WR-01 | warning | fixed | 06-REVIEW-FIX.md |
| IN-01 | info | open | - |
| IN-02 | info | open | - |
| IN-03 | info | open | - |
| IN-04 | info | open | - |
| IN-05 | info | open | - |
| WR-02 | warning | fixed | 06-REVIEW-FIX.iter2.md (not in the current review) |
| WR-03 | warning | fixed | 06-REVIEW-FIX.iter2.md (not in the current review) |
| WR-04 | warning | fixed | 5ee1f42, 06-REVIEW-FIX.md (not in the current review) |
| WR-05 | warning | fixed | 5ee1f42, 06-REVIEW-FIX.md (not in the current review) |
| WR-06 | warning | fixed | 5ee1f42, 06-REVIEW-FIX.md (not in the current review) |
| WR-07 | warning | fixed | 5ee1f42, 06-REVIEW-FIX.md (not in the current review) |
| WR-08 | warning | fixed | 5ee1f42, 06-REVIEW-FIX.md (not in the current review) |
| WR-09 | warning | fixed | 5ee1f42, 06-REVIEW-FIX.md (not in the current review) |
| WR-10 | warning | fixed | 5ee1f42, 06-REVIEW-FIX.md (not in the current review) |
| WR-11 | warning | fixed | 5ee1f42, 06-REVIEW-FIX.md (not in the current review) |
| WR-12 | warning | fixed | 5ee1f42, 06-REVIEW-FIX.md (not in the current review) |

Dispositions: `open` (recorded, not yet triaged), `fixed`, `skipped`, `deferred`.
Set `deferred` by hand and put the reason in the Source cell; both are preserved. A `|` in the reason is kept as prose and escaped on the next run.
Re-running the gate keeps every row it can. A row the current review no longer reports is kept and its Source cell flagged, so a finding does not leave this record silently. ONE exception: when a finding id is REUSED by a different finding, the earlier decision cannot keep a row — the id is taken — and it is dropped. A RECORDED decision (anything but `open`) is named on the console when that happens; a row still at `open` is replaced silently, because `open` records no decision to lose.
