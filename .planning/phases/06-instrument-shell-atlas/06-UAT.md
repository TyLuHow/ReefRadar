---
status: testing
phase: 06-instrument-shell-atlas
source: [06-VERIFICATION.md]
started: 2026-12-17T01:56:43Z
updated: 2026-12-17T04:30:00Z
---

## Current Test

number: 2
name: Drag the Inspector bottom sheet on a real tablet (touch), at 768 and 1024 px
expected: |
  Peek, Half and Full snap by drag direction with the 25 percent threshold; the map stays interactive at Half; the selection is untouched
awaiting: user response

## Tests

### 1. Regenerate the screenshot baselines for the fix commit (update_snapshots dispatch) and look at every changed image before committing them
expected: Only the shots the fixes legitimately change differ: the Explore table (all seven columns fit, no word cut), the Cluster view (location-only rows with the dashed mark and 'Location only'), and the offset caption beside the attribution; nothing else moves. The visual job then passes on the new baselines, and the e2e job passes on 5ee1f42 or its successor
result: pass
notes: Ten Explore shots regenerated from CI run 49963956792 and compared old against new by Claude, not yet by the owner: seven-column table with whole words, one-line map note with ind_H6 visible, no Fly to buttons in Table view. The other 214 images are byte-identical. No shot shows a location-only row (South Sulawesi has none); that is covered by tests only. CI run 49967375748 on 2b712d5: every job green.

### 2. Drag the Inspector bottom sheet on a real tablet (touch), at 768 and 1024 px
expected: Peek, Half and Full snap by drag direction with the 25 percent threshold; the map stays interactive at Half; the selection is untouched
result: [pending]

### 3. Play the Bench clip and the Compare recordings dialog on a real device; change the selection while it plays; open the compare dialog while the Bench is playing
expected: Real attributed audio is audible; a selection change silences it, resets the playhead and announces 'Playback stopped. Clip changed to {id}.'; opening the compare dialog pauses the Bench, so two recordings never sound at once
result: [pending]

### 4. On the live /explore route at real cluster sizes, zoom through world, named hexagons and sites, with the 21-site South Sulawesi cluster as the stress case
expected: Thresholds 4 and 6 (geometry.ts) feel right; hexagon counts, leader lines and the 21-site ring are legible and nothing is hidden, including by the offset caption
result: [pending]

### 5. Decide whether the sound-space projection needs pan or zoom, using overlapping marks in the live By sound view
expected: An owner decision recorded: keep the fixed frame (the table and nearest list are the exact path) or add pan/zoom in a later phase
result: [pending]

### 6. Judge morph smoothness between By place and By sound on a mid-range laptop and a tablet
expected: No visible stutter, marks never jump, the ring can be followed, and marks do not take a press mid-glide
result: [pending]

### 7. Tab through the Inspector, the Inspector sheet, the compare chips and the mark layer in Firefox and Safari: clear a selection, press Open details, remove the last compare chip, press Enter on a hexagon
expected: After each action focus sits on the place named by the fix (the new view's heading, the handle button, the Bench toggle, the place's first site mark), never on the page
result: [pending]

### 8. Owner decision: site-wide navigation and reachability of /explore
expected: A recorded choice between (a) accepting that only the instrument header shows Listen, Explore, Analyze, Methods until Phase 15 or 17, and (b) approving override O-1 (change the legacy Navbar, regenerate the 33 legacy baselines) so a visitor can reach /explore now
result: pass
notes: Owner chose (a) on 2026-12-17. The older pages get no link to /explore for now; it comes with Phase 15 or 17. Override O-1 is not approved, so the 33 legacy baselines stay as they are.

### 9. Owner answers on the two other open questions in PHASE-6-VISUAL-REVIEW.md
expected: Keep or drop camera lat/lng/z in the URL (UI-SPEC line 454 says no site coordinates are written, but a selected site's zoom writes its coordinates as the map centre); confirm nuqs stays at 2.10.1
result: pass
notes: First half decided 2026-12-17: the owner keeps the map position in the URL, and UI-SPEC line 454 is reworded to match. Second half decided the same day: the owner chose to upgrade nuqs. It is now pinned at exactly 2.10.3 (published 2026-11-10; bug fixes only since 2.10.1, including "keep flushed queue values until the adapter shows them"; same maintainer, dependencies and peers, no install scripts, npm signatures verified). Unit tests pass, the Explore link tests passed five times in a row, and the batching rule in RESEARCH Pattern 1 is unchanged (`debounce-*.js`). Local browser runs timed out on a heavily loaded Mac (load average 46 on 12 cores), so CI on the upgrade commit is the browser check: run 50219677604 on 5e79592 passed every job, browser tests included.

## Summary

total: 9
passed: 3
issues: 0
pending: 6
skipped: 0
blocked: 0

## Gaps
