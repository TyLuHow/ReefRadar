---
phase: 06
review: 06-REVIEW.md
titles: json
findings:
  - id: WR-01
    severity: warning
    disposition: fixed
    title: "Unknown-status sites that carry a dataset label never show that label or its definition"
  - id: WR-02
    severity: warning
    disposition: fixed
    title: "A filter that leaves one site opens the map at zoom 19, and Back refits to zoom 19"
  - id: WR-03
    severity: warning
    disposition: fixed
    title: "With WebGL unavailable the \"By sound\" lens is replaced by the map-failure notice"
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
  - id: IN-01
    severity: info
    disposition: fixed
    title: "The Overview numeral reads \"1 sites\""
  - id: IN-02
    severity: info
    disposition: fixed
    title: "`useMediaQuery` is duplicated in Bench.tsx"
  - id: IN-03
    severity: info
    disposition: fixed
    title: "The camera write guard matches any pathname that begins with `/explore`"
open: 0
total: 15
recorded: 2026-12-16T20:23:36.146Z
---

# Phase 06: Code Review Disposition

| Finding | Severity | Disposition | Source |
|---------|----------|-------------|--------|
| WR-01 | warning | fixed | 5ee1f42, 06-REVIEW-FIX.md |
| WR-02 | warning | fixed | 5ee1f42, 06-REVIEW-FIX.md |
| WR-03 | warning | fixed | 5ee1f42, 06-REVIEW-FIX.md |
| WR-04 | warning | fixed | 5ee1f42, 06-REVIEW-FIX.md |
| WR-05 | warning | fixed | 5ee1f42, 06-REVIEW-FIX.md |
| WR-06 | warning | fixed | 5ee1f42, 06-REVIEW-FIX.md |
| WR-07 | warning | fixed | 5ee1f42, 06-REVIEW-FIX.md |
| WR-08 | warning | fixed | 5ee1f42, 06-REVIEW-FIX.md |
| WR-09 | warning | fixed | 5ee1f42, 06-REVIEW-FIX.md |
| WR-10 | warning | fixed | 5ee1f42, 06-REVIEW-FIX.md |
| WR-11 | warning | fixed | 5ee1f42, 06-REVIEW-FIX.md |
| WR-12 | warning | fixed | 5ee1f42, 06-REVIEW-FIX.md |
| IN-01 | info | fixed | 5ee1f42, 06-REVIEW-FIX.md |
| IN-02 | info | fixed | 5ee1f42, 06-REVIEW-FIX.md |
| IN-03 | info | fixed | 5ee1f42, 06-REVIEW-FIX.md |

Dispositions: `open` (recorded, not yet triaged), `fixed`, `skipped`, `deferred`.
Set `deferred` by hand and put the reason in the Source cell; both are preserved. A `|` in the reason is kept as prose and escaped on the next run.
Re-running the gate keeps every row it can. A row the current review no longer reports is kept and its Source cell flagged, so a finding does not leave this record silently. ONE exception: when a finding id is REUSED by a different finding, the earlier decision cannot keep a row — the id is taken — and it is dropped. A RECORDED decision (anything but `open`) is named on the console when that happens; a row still at `open` is replaced silently, because `open` records no decision to lose.
