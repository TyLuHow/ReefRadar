---
phase: 06-instrument-shell-atlas
verified: 2026-12-18T04:25:00Z
status: human_needed
score: 5/5 roadmap success criteria verified (SC5 on the owner's recorded scope decision)
covered_files: [".planning/phases/06-instrument-shell-atlas/06-01-PLAN.md",".planning/phases/06-instrument-shell-atlas/06-01-SUMMARY.md",".planning/phases/06-instrument-shell-atlas/06-02-PLAN.md",".planning/phases/06-instrument-shell-atlas/06-02-SUMMARY.md",".planning/phases/06-instrument-shell-atlas/06-03-PLAN.md",".planning/phases/06-instrument-shell-atlas/06-03-SUMMARY.md",".planning/phases/06-instrument-shell-atlas/06-04-PLAN.md",".planning/phases/06-instrument-shell-atlas/06-04-SUMMARY.md",".planning/phases/06-instrument-shell-atlas/06-05-PLAN.md",".planning/phases/06-instrument-shell-atlas/06-05-SUMMARY.md",".planning/phases/06-instrument-shell-atlas/06-06-PLAN.md",".planning/phases/06-instrument-shell-atlas/06-06-SUMMARY.md",".planning/phases/06-instrument-shell-atlas/06-07-PLAN.md",".planning/phases/06-instrument-shell-atlas/06-07-SUMMARY.md",".planning/phases/06-instrument-shell-atlas/06-08-PLAN.md",".planning/phases/06-instrument-shell-atlas/06-08-SUMMARY.md",".planning/phases/06-instrument-shell-atlas/06-09-PLAN.md",".planning/phases/06-instrument-shell-atlas/06-09-SUMMARY.md",".planning/phases/06-instrument-shell-atlas/06-10-PLAN.md",".planning/phases/06-instrument-shell-atlas/06-10-SUMMARY.md",".planning/phases/06-instrument-shell-atlas/06-11-PLAN.md",".planning/phases/06-instrument-shell-atlas/06-11-SUMMARY.md",".planning/phases/06-instrument-shell-atlas/06-12-PLAN.md",".planning/phases/06-instrument-shell-atlas/06-12-SUMMARY.md",".planning/phases/06-instrument-shell-atlas/06-13-PLAN.md",".planning/phases/06-instrument-shell-atlas/06-13-SUMMARY.md",".planning/phases/06-instrument-shell-atlas/06-14-PLAN.md",".planning/phases/06-instrument-shell-atlas/06-14-SUMMARY.md",".planning/phases/06-instrument-shell-atlas/06-15-PLAN.md",".planning/phases/06-instrument-shell-atlas/06-15-SUMMARY.md",".planning/phases/06-instrument-shell-atlas/06-16-PLAN.md",".planning/phases/06-instrument-shell-atlas/06-16-SUMMARY.md",".planning/phases/06-instrument-shell-atlas/06-17-PLAN.md",".planning/phases/06-instrument-shell-atlas/06-17-SUMMARY.md",".planning/phases/06-instrument-shell-atlas/06-18-PLAN.md",".planning/phases/06-instrument-shell-atlas/06-18-SUMMARY.md","dashboard-next/package-lock.json","dashboard-next/package.json","dashboard-next/src/app/explore/layout.tsx","dashboard-next/src/app/explore/page.tsx","dashboard-next/src/components/layout/ConditionalShell.tsx","dashboard-next/src/features/contract/client.ts","dashboard-next/src/features/contract/hooks.ts","dashboard-next/src/features/contract/index.ts","dashboard-next/src/features/explore/AtlasHeader.tsx","dashboard-next/src/features/explore/AtlasStage.tsx","dashboard-next/src/features/explore/Bench.tsx","dashboard-next/src/features/explore/CompareChips.tsx","dashboard-next/src/features/explore/CompareDialog.tsx","dashboard-next/src/features/explore/ExploreWorkspace.tsx","dashboard-next/src/features/explore/FacetCard.tsx","dashboard-next/src/features/explore/FilterRail.tsx","dashboard-next/src/features/explore/InspectorPanel.tsx","dashboard-next/src/features/explore/InspectorSheet.tsx","dashboard-next/src/features/explore/LabelChip.tsx","dashboard-next/src/features/explore/LocationOnlyMark.tsx","dashboard-next/src/features/explore/MarkLayer.tsx","dashboard-next/src/features/explore/SoundPlot.tsx","dashboard-next/src/features/explore/TableView.tsx","dashboard-next/src/features/explore/WorkspaceSkeleton.tsx","dashboard-next/src/features/explore/atlas-copy.ts","dashboard-next/src/features/explore/compare.ts","dashboard-next/src/features/explore/cone-nav.ts","dashboard-next/src/features/explore/derive.ts","dashboard-next/src/features/explore/focus.ts","dashboard-next/src/features/explore/geometry.ts","dashboard-next/src/features/explore/ids.ts","dashboard-next/src/features/explore/index.ts","dashboard-next/src/features/explore/inspector-copy.ts","dashboard-next/src/features/explore/nearest.ts","dashboard-next/src/features/explore/offsets.ts","dashboard-next/src/features/explore/recordings.ts","dashboard-next/src/features/explore/store.ts","dashboard-next/src/features/explore/url-state.ts","dashboard-next/src/features/explore/use-media-query.ts","dashboard-next/src/features/explore/useCompareClips.ts","dashboard-next/src/features/explore/views/ClusterView.tsx","dashboard-next/src/features/explore/views/DatasetView.tsx","dashboard-next/src/features/explore/views/NearestSites.tsx","dashboard-next/src/features/explore/views/OverviewView.tsx","dashboard-next/src/features/explore/views/SiteView.tsx","dashboard-next/src/features/explore/workspace-copy.ts","dashboard-next/src/features/instrument/DataTable.tsx","dashboard-next/src/features/instrument/InstrumentHeader.tsx","dashboard-next/tests/e2e/explore-a11y.spec.ts","dashboard-next/tests/e2e/explore-bench.spec.ts","dashboard-next/tests/e2e/explore-fixes.spec.ts","dashboard-next/tests/e2e/explore-inspector.spec.ts","dashboard-next/tests/e2e/explore-keyboard.spec.ts","dashboard-next/tests/e2e/explore-nav.spec.ts","dashboard-next/tests/e2e/explore-sheet.spec.ts","dashboard-next/tests/e2e/explore-shots.spec.ts","dashboard-next/tests/e2e/explore-states.spec.ts","dashboard-next/tests/e2e/explore-targets.spec.ts","dashboard-next/tests/e2e/explore-url.spec.ts","dashboard-next/tests/e2e/explore.spec.ts","dashboard-next/tests/e2e/fixtures-explore.spec.ts","dashboard-next/tests/e2e/legacy-isolation.spec.ts","dashboard-next/tests/e2e/reduced-motion.spec.ts","dashboard-next/tests/e2e/support/fixtures.ts","dashboard-next/tests/unit/contract-client.test.ts","dashboard-next/tests/unit/data-table.test.tsx","dashboard-next/tests/unit/explore-baselines.test.ts","dashboard-next/tests/unit/explore-bench.test.tsx","dashboard-next/tests/unit/explore-cone-nav.test.ts","dashboard-next/tests/unit/explore-copy.test.ts","dashboard-next/tests/unit/explore-filters.test.ts","dashboard-next/tests/unit/explore-fixes.test.tsx","dashboard-next/tests/unit/explore-focus.test.ts","dashboard-next/tests/unit/explore-geometry.test.ts","dashboard-next/tests/unit/explore-inspector.test.tsx","dashboard-next/tests/unit/explore-nearest.test.ts","dashboard-next/tests/unit/explore-offsets.test.ts","dashboard-next/tests/unit/explore-shots-config.test.ts","dashboard-next/tests/unit/explore-show-table.test.tsx","dashboard-next/tests/unit/explore-url.test.ts","dashboard-next/tests/unit/explore-workspace.test.tsx","docs/deploy/PHASE-6-VISUAL-REVIEW.md"]
covered_digest: "v4:sha256:54e587a7bc2fbb9c7f6332d905df7f2391c519a64a9a3a7c6d85a3bd94896b07"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: human_needed
  previous_score: 4/5
  gaps_closed:
    - "SC5 navigation question: the owner chose on 2026-12-17 (UAT test 8) that the older pages get no link to /explore until Phase 15 or 17; override O-1 not approved. Recorded decision, not a code change"
    - "PHASE-6-VISUAL-REVIEW open questions: map position stays in the URL (UI-SPEC line 454 reworded, confirmed in the file); nuqs upgraded and pinned at 2.10.3 (package.json and package-lock.json both read 2.10.3)"
    - "Stale screenshot baselines and unrun CI: baselines regenerated (2b712d5, 9e9533d); CI run 50219677604 on 5e79592 passed web, python, e2e and visual"
  gaps_remaining: []
  regressions: []
deferred:
  - truth: "PERSIST-01 'analysis id' is encoded in the URL and restored on load"
    addressed_in: "Phase 9"
    evidence: "Phase 9 SC5: 'Every completed analysis has a permalink /analyses/[id] ... reopens the identical result' (PERSIST-02). No analysis exists in the Phase 6 workspace; 06-CONTEXT puts analysis-as-search out of scope."
  - truth: "PERSIST-01 'playhead second' is encoded in the URL and restored on load"
    addressed_in: "Phase 14"
    evidence: "Phase 14 SC4: 'Selecting a playhead second, hour-of-day or date range synchronizes all views and appears in the URL; reloading restores it' (TIME-07). 06-CONTEXT puts time views out of scope."
  - truth: "ATLAS-07 Inspector subjects 'clip' and 'analysis'"
    addressed_in: "Phase 7 (clip) and Phase 9 (analysis)"
    evidence: "06-UI-SPEC line 350 and assumption A-24 leave clip and analysis views to Phases 7 and 9. Weaker evidence than the two rows above: no Phase 7 or Phase 9 success criterion names an Inspector view, and REQUIREMENTS.md maps ATLAS-07 to Phase 6 only. Bookkeeping needed, see Requirements Coverage."
human_verification:
  - test: "Drag the Inspector bottom sheet on a real tablet (touch), at 768 and 1024 px (UAT test 2)"
    expected: "Peek, Half and Full snap by drag direction with the 25 percent threshold; the map stays interactive at Half; the selection is untouched"
    why_human: "explore-sheet.spec.ts drives the handle with a mouse; touch gestures, inertia and scroll-chaining on a real device are not exercised"
  - test: "Play the Bench clip and the Compare recordings dialog on a real device; change the selection while it plays; open the compare dialog while the Bench is playing (UAT test 3)"
    expected: "Real attributed audio is audible; a selection change silences it, resets the playhead and announces 'Playback stopped. Clip changed to {id}.'; opening the compare dialog pauses the Bench, so two recordings never sound at once"
    why_human: "CI asserts transport state and the live region; audible output cannot be asserted headless"
  - test: "On the live /explore route at real cluster sizes, zoom through world, named hexagons and sites, with the 21-site South Sulawesi cluster as the stress case (UAT test 4)"
    expected: "Thresholds 4 and 6 (geometry.ts) feel right; hexagon counts, leader lines and the 21-site ring are legible and nothing is hidden, including by the offset caption"
    why_human: "The thresholds are documented defaults awaiting tuning; tests assert behaviour at chosen zooms, not whether the values suit the data"
  - test: "Decide whether the sound-space projection needs pan or zoom, using overlapping marks in the live By sound view (UAT test 5)"
    expected: "An owner decision recorded: keep the fixed frame (the table and nearest list are the exact path) or add pan/zoom in a later phase"
    why_human: "Product judgment; the projection is fixed by design (06-09)"
  - test: "Judge morph smoothness between By place and By sound on a mid-range laptop and a tablet (UAT test 6)"
    expected: "No visible stutter, marks never jump, the ring can be followed, and marks do not take a press mid-glide"
    why_human: "The glide is proven to run (reduced-motion.spec.ts:202), but frame timing and pointer-ignoring during the glide are asserted nowhere (Phase 16 owns budgets)"
  - test: "Tab through the Inspector, the Inspector sheet, the compare chips and the mark layer in Firefox and Safari: clear a selection, press Open details, remove the last compare chip, press Enter on a hexagon (UAT test 7)"
    expected: "After each action focus sits on the place named by the fix (the new view's heading, the handle button, the Bench toggle, the place's first site mark), never on the page"
    why_human: "The fixes rely on a removed focused element sending no blur; only Chromium is run by e2e, and the jsdom tests do not prove a real browser's event order"
---

# Phase 6: Instrument Shell & Atlas Verification Report

**Phase Goal:** Users explore every reference site in one instrument workspace where map, table and Inspector stay in sync and every view state lives in the URL.
**Verified:** 2026-12-18T04:25Z on HEAD `eab7c1d` (branch redesign/v2-discovery), regenerated from scratch against the current code
**Status:** human_needed
**Re-verification:** Yes. Previous report: `human_needed`, 4/5, fingerprinted at `5ee1f42`/`2b712d5`; stale because source changed after it (d0c9c82, 9e9533d, 5e79592, 4817627, 70fe1e4, c56ee54, 6dfd1d9).

The goal holds in the code. I started from the position that it did not, read the source diff since the last verified state (`git diff 5ee1f42 HEAD -- dashboard-next/src`, 11 source files, about 100 lines of behaviour) and ran the checks below myself. Nothing I ran contradicted the phase goal, and no must-have regressed. What keeps the status from `passed` is six hands-on checks that only a person with a device or two extra browsers can make. Three decisions that the last report listed as open (site-wide navigation, map position in the URL, the nuqs pin) are settled by the owner and recorded in 06-UAT.md tests 8 and 9; they are treated as settled here, not as open checks.

## Goal Achievement

### Observable Truths (roadmap success criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Selecting a site or cluster anywhere (map, table, Inspector link) updates the Atlas, the persistent Inspector (replaces popups, shows provenance) and the Bench area together | ✓ VERIFIED | Ran `explore.spec.ts` (92-test batch with `reduced-motion`, `explore-keyboard`, `explore-sheet`: all passed), `explore-inspector.spec.ts` (cluster view, site view, nearest sites, dataset view) and `explore-bench.spec.ts`: each selects from the map, table or nearest list and asserts ring, Inspector text, Bench clip and URL. No popup: `grep -i popup src/features/explore` finds one doc comment saying there is none (`InspectorPanel.tsx:16`). Provenance (reference label with definition, assigner, dataset, DOI, licence) in the Site view, asserted in `explore-inspector.spec.ts` |
| 2 | The Atlas shows all sites on MapLibre with semantic zoom (world, clusters with counts, sites with overlap offsets), region fly-to, reduced-motion support, and switches between geographic and sound-space with an animated morph; every map and list distinguishes acoustic-reference from location-only | ✓ VERIFIED | Semantic zoom, fly-to, offsets, lens switch and ring kept: `explore.spec.ts` passed. The morph glide runs in normal motion and is final within one frame under reduced motion: `reduced-motion.spec.ts:202` and `:163` passed. Roles told apart on marks, Evidence card, Table column, tray, Site view and Cluster mini-table: `ClusterView.tsx:167,170` renders `LocationOnlyMark` and the words "Location only" for `location_only` rows (re-read in this pass), and the mixed-cluster unit test in `explore-fixes.test.tsx` passes in the 1,981-test run. Post-review fixes read in the diff: fit padding is capped by map height so a short map can still fit (`geometry.ts` `fitPadding`, unit-tested in `explore-geometry.test.ts`); tray marks scrolled out of view are clipped (`MarkLayer.tsx`, e2e `explore-fixes.spec.ts:287` passed). Not asserted anywhere: frame timing and pointer-ignoring during the glide (human check) |
| 3 | Filters for status, restoration stage, country/cluster, dataset and evidence availability show live counts and apply to the map and to a sortable, keyboard-navigable site table | ✓ VERIFIED | `explore.spec.ts` (status filter narrows map, count line and URL; exclude mode; zero-count rows; empty state; Evidence counts equal a recount; table rows select the same site; sort in the URL) and `explore-keyboard.spec.ts` (one tab stop, arrows, Home, End, Enter) passed; `explore-filters.test.ts` and `data-table.test.tsx` in the unit run. `explore-fixes.spec.ts:214` ("at 1440 px all seven columns fit and no word is cut") passed |
| 4 | Opening a copied URL in a fresh browser restores layout, lens, filters, selection, compare set and zoom exactly | ✓ VERIFIED | `explore-url.spec.ts` passed all 10 tests, including "success criterion 4: every key restored in a fresh context" (7.9 s), history rules (select pushes, pan replaces, Back undoes), rapid selections, one-replace cleanup of unknown ids. `explore-url.test.ts` passed in the unit run, including the changed one-notice-for-many-unrecorded-compare-ids path (`url-state.ts`, `sanitizeExploreState`). Camera keys `lat`/`lng`/`z` stay in the URL by owner decision, and UI-SPEC line 454 now says so (read in this pass) |
| 5 | Navigation is reduced to Listen · Explore · Analyze · Methods with an accessible mobile menu (Escape closes, focus managed, aria state); end-to-end tests and a visual review at desktop and tablet widths pass | ✓ VERIFIED (owner-accepted scope) | `InstrumentHeader.tsx` carries the four destinations with real hrefs; `explore-nav.spec.ts` passed all 4 tests (four links and `aria-current`, 390 px Menu sheet traps focus, closes on Escape and on the close button, returns focus; 768 px layout). `explore-a11y.spec.ts` axe gate passed in CI run 50219677604. Visual review: owner `keep-atlas` decision (2026-12-15, `PHASE-6-VISUAL-REVIEW.md`); baselines regenerated and CI visual job green on 5e79592. **Scope:** the legacy `Navbar.tsx` keeps seven items and no legacy page links to `/explore` (`grep "'/explore" src` finds only `InstrumentHeader.tsx`, `url-state.ts`, `ConditionalShell.tsx`). The owner decided on 2026-12-17 that this stands until Phase 15 or 17 and that override O-1 is not approved, so the criterion is read as the reduction inside the instrument, as built |

**Score:** 5/5 roadmap success criteria verified; 0 present-but-behaviour-unverified truths.

### Plan-level must-haves (06-01 to 06-18)

- **Artifacts:** `gsd-tools query verify.artifacts` on all 18 plans: every artifact exists and is substantive. The single non-pass is 06-02's `mockups/captures/`, a directory listed as a path (the tool says "Not a file"); it exists.
- **Key links:** `verify.key-links` on all 18 plans: all verified except two that are pattern-location misses, not broken wiring. 06-09 expects `explained_variance_ratio` in `SoundPlot.tsx`; the manifest values are read in `atlas-copy.ts:75,85` (the plan's own grep gate counts both files) and `SoundPlot` takes the result. 06-12 expects `formatCitation` in `Bench.tsx`; it is called in `workspace-copy.ts:51` (`benchAttribution`), which `Bench.tsx:28,190` imports and renders, and `CompareDialog.tsx` now renders the same line.
- **History rules** (selection, lens, view, compare push; filters, sort, bench, camera replace): asserted action by action in `explore-url.spec.ts`.
- **nuqs pinned exactly:** `package.json:35` and the lockfile (`node_modules/nuqs` 2.10.3) agree. CI run 50219677604 on 5e79592 passed every job with it.
- **Nearest sites authority:** `explore-nearest.test.ts` (against the committed float64 numpy reference) passed in the unit run.
- **Legacy isolation:** `ConditionalShell.tsx` strips the legacy shell only on `/explore`; `legacy-isolation.spec.ts` and the 33 legacy baselines are untouched by the later commits (no change to legacy files in `git diff 5ee1f42 HEAD`).
- **Prohibitions.** Test-tier (06-09 "no sound-space position for a location-only site", 06-02, 06-03, 06-10, 06-12, 06-14, 06-17): each is backed by a named test that passed in the unit or e2e run; none is unwired. **Judgment-tier, flagged `unverified-prohibition, human review recommended` (non-authoritative):** 06-01 (no status colour on non-data elements, no colour derived from anything but the site's own status), 06-05 (no site hidden except by the user's filters; the selected site stays drawn), 06-09 (no contours, density, shading, outlines or grouping labels on the sound plot, and no "similar condition" wording). I saw the `SoundPlot.tsx` header comment (lines 27-30) state the last of these and the earlier passes found no contradicting code, but I did not review the drawing code line by line, so none is counted as a pass. They are part of the visual review the owner already did on the rendered workspace.

### Behavior-Unverified Items

None. Both behaviour-dependent truths have behavioural evidence: the morph glide (`reduced-motion.spec.ts:202`, passed again here) and Bench stop-on-selection-change (`explore-bench.spec.ts` asserts the transport goes `playing` then `idle`, the readout resets and the live region speaks; `audio-engine.test.ts` asserts dispose stops the source against a test double). Only audible output on a device remains, and it is a human item below.

### Deferred Items

| # | Item | Addressed In | Evidence |
|---|------|--------------|----------|
| 1 | PERSIST-01 analysis id in the URL | Phase 9 | SC5 permalink `/analyses/[id]` (PERSIST-02) |
| 2 | PERSIST-01 playhead second in the URL | Phase 14 | SC4 "Selecting a playhead second ... appears in the URL; reloading restores it" (TIME-07) |
| 3 | ATLAS-07 clip and analysis Inspector subjects | Phase 7 and 9 (UI-SPEC A-24 only) | No Phase 7 or 9 success criterion names an Inspector view; weaker evidence than rows 1 and 2 |

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `src/app/explore/{layout,page}.tsx` | the route | ✓ VERIFIED | renders without the legacy shell (`ConditionalShell.tsx`) |
| `src/features/explore/url-state.ts` | typed nuqs parsers, history rules, sanitize | ✓ VERIFIED | 457 lines; single sanitize patch; compare notice now one line however many ids are dropped |
| `src/features/explore/{AtlasStage,MarkLayer,SoundPlot,TableView,FilterRail,Bench,InspectorPanel,InspectorSheet,CompareChips,CompareDialog}.tsx` | workspace parts | ✓ VERIFIED | all wired from `ExploreWorkspace.tsx`; no `TBD`/`FIXME`/`XXX`/`TODO`/`HACK` in `src/features/explore`, `src/app/explore`, `DataTable.tsx` or `InstrumentHeader.tsx` (grep returned nothing) |
| `src/features/explore/views/{Overview,Dataset,Cluster,Site}View.tsx`, `NearestSites.tsx` | Inspector views | ✓ VERIFIED | Cluster rows carry the location-only distinction |
| `src/features/instrument/InstrumentHeader.tsx` | four-destination header and mobile menu | ✓ VERIFIED | used by the workspace and fixtures, not the legacy shell |
| `docs/deploy/PHASE-6-VISUAL-REVIEW.md` | review page and owner decision | ✓ VERIFIED | decisions of 2026-12-15 and 2026-12-17 recorded |

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| Mark, table row, nearest row, tray row | URL `site` | `useSelection().selectSite` (one push) | WIRED | `explore.spec.ts`, `explore-inspector.spec.ts` passed |
| URL `site`/`cluster` | Inspector, Bench, Atlas ring | `ExploreWorkspace.tsx` | WIRED | Bench and Inspector specs passed |
| URL filters | map marks, rail counts, table rows, count line | `useFilters()` + `derive.ts` | WIRED | `explore.spec.ts` |
| `lens` | MarkLayer positions and morph | `data-morphing` effect | WIRED | glide and end state asserted |
| Map camera | URL `lat`/`lng`/`z` | `useCamera().writeCamera` (replace) | WIRED | `explore-url.spec.ts` |
| Embeddings artifact | Nearest list | `useEmbeddings` | WIRED | `explore-nearest.test.ts` |
| Manifest | Sound plot method line | `atlas-copy.ts` -> `SoundPlot` | WIRED | `explore.spec.ts` compares the text to the manifest |
| Compare dialog | Bench pause | `compareOpen` in the store | WIRED | `explore-fixes.spec.ts:248` passed |
| Header links | Listen, Explore, Analyze, Methods | real `Link` hrefs | WIRED | `explore-nav.spec.ts` passed |
| Legacy pages | `/explore` | none | NOT WIRED (by owner decision 2026-12-17) | See SC5 |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|--------------------|--------|
| Mark layer, rail counts, table | `sites` | contract client, sha256 and Zod checked | Yes (e2e runs the full committed contract: 54 sites, all statuses, both roles) | ✓ FLOWING |
| Nearest list | embeddings bytes | contract artifact, sha256 + length checked | Yes (equals numpy reference) | ✓ FLOWING |
| Sound plot, method line | `site.projection`, manifest `explained_variance_ratio`, `dim` | contract | Yes | ✓ FLOWING |
| Bench and compare dialog | committed `/audio/*.wav` via the audio manifest | same-origin real excerpts | Yes; a site with no clip shows the empty state, never substitute audio | ✓ FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Whole unit suite | `npx vitest run` (dashboard-next) | 107 files, 1,981 tests passed | ✓ PASS |
| Types | `npx tsc --noEmit` | no output, exit 0 | ✓ PASS |
| Latest fix still bites | `playwright test ... explore-fixes.spec.ts -g "mouse click on a hexagon"` | 1 passed | ✓ PASS (the owner/orchestrator record that it fails with the old line restored) |
| URL, fixes, Inspector, nav, Bench specs | `playwright test ... --workers=1` on `explore-url`, `explore-fixes`, `explore-inspector`, `explore-nav`, `explore-bench` | 45 passed | ✓ PASS |
| Workspace, reduced motion, keyboard, sheet specs | same, on `explore`, `reduced-motion`, `explore-keyboard`, `explore-sheet` | 92 passed | ✓ PASS |
| Full Playwright suite, a11y and screenshot specs | not run (machine load; the instruction was single specs only) | n/a | ? SKIP: covered by CI run 50219677604 on 5e79592 |

All Playwright runs used the local Chromium 1255, not the Docker-pinned CI build, so they say nothing about screenshot pixels.

### Probe Execution

Step 7c: no `scripts/*/tests/probe-*.sh` exists and no Phase 6 plan declares one. SKIPPED.

### CI

Run 50219677604 on `5e79592` (the nuqs upgrade): every job passed (web, python, e2e, visual), as recorded in 06-UAT.md test 9 and reported by the caller; I did not re-query it. **CI has not run on the five later commits** (4817627, 70fe1e4, c56ee54, 6dfd1d9 and the docs commits), which are not pushed. Their source change is small: `fitPadding` gains a map-height cap (inactive at normal map heights, because the cap only bites when the map is shorter than about 170 px plus the sheet inset), `showsChipOnFocus` stops a label chip after a pointer-restored focus, plus tests. None of this should move a screenshot at the committed viewport sizes, but only the Docker-pinned visual job can confirm that. Treat the next push as the confirmation.

### Requirements Coverage

Every ID declared across the 18 plans maps to REQUIREMENTS.md; the union of plan `requirements:` is exactly ATLAS-01 to ATLAS-08 and PERSIST-01 (checked from the 18 PLAN frontmatters against the nine IDs in this run's brief and the `Phase 6` rows of the traceability table). No orphans: ATLAS-09 maps to Phase 15 and is correctly absent.

| Requirement | Source Plans | Status | Evidence |
|-------------|--------------|--------|----------|
| ATLAS-01 workspace; selection updates Atlas, Inspector, Bench | 01, 03, 05, 06, 07, 08, 10, 11, 12, 13, 15-18 | ✓ SATISFIED | SC1 |
| ATLAS-02 MapLibre semantic zoom, fly-to, reduced motion | 01, 05, 07, 17 | ✓ SATISFIED | SC2; threshold feel is a human item |
| ATLAS-03 geographic and sound-space layouts with an animated switch | 09 | ✓ SATISFIED | SC2; smoothness is a human item |
| ATLAS-04 every map and list distinguishes the two roles | 01, 04, 05, 09, 11 | ✓ SATISFIED | SC2 |
| ATLAS-05 filters with live counts shared by map and list, synced to URL | 04, 13, 17 | ✓ SATISFIED | SC3 |
| ATLAS-06 sortable, keyboard-navigable table | 11, 17 | ✓ SATISFIED | SC3 |
| ATLAS-07 Inspector shows cluster, site, clip, analysis or dataset with provenance, replacing popups | 01, 06, 08, 10, 13 | ⚠️ PARTIAL (deferred part) | cluster, site, dataset and Overview built and tested; clip and analysis Inspector views are not built (Deferred item 3) |
| ATLAS-08 four-item navigation with accessible mobile menu | 14, 15, 16, 17, 18 | ✓ SATISFIED within the instrument | complete in the instrument header; the legacy Navbar is unchanged by the owner's 2026-12-17 decision |
| PERSIST-01 all instrument view state in the URL, restored on load | 01, 03, 04, 08, 12, 17 | ⚠️ PARTIAL (deferred part) | layout (`view`), lens, filters, selection, compare set and zoom are carried and restored (`explore-url.spec.ts`); analysis id and playhead second have no subject yet (Deferred items 1 and 2) |

**Bookkeeping for the owner, not a code gap:** REQUIREMENTS.md still shows all nine rows unchecked, with ATLAS-01 and ATLAS-08 marked "Gaps Found" in the traceability table (stale since the first verification). ATLAS-07 and PERSIST-01 should not be ticked without a carry note naming Phases 7, 9 and 14, because the requirement text is wider than what Phase 6 built. This report edits no requirements file.

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `src/features/explore`, `src/app/explore`, `DataTable.tsx`, `InstrumentHeader.tsx` | - | TBD / FIXME / XXX / TODO / HACK | none found | no debt markers |
| 06-REVIEW.md | IN-01 to IN-05 | five info items open (tiles-failed flicker on partial failure, map failure after load stays in `map` state, compact table header relies on `Column` markup, "no recording" wording for unknown compare ids, `FilterRail` carries its own copy of the location-only mark) | ℹ️ Info | recorded and triaged as out of scope for the warning fix pass; none blocks a success criterion |

### Human Verification Required

These are UAT tests 2 to 7 in 06-UAT.md, all `[pending]`. The decisions of UAT tests 8 and 9 are settled and are not repeated here.

### 1. Bottom-sheet drag on a real tablet

**Test:** Open `/explore` on a touch tablet at 768 and 1024 px, select a site, and drag the Inspector handle between Peek, Half and Full.
**Expected:** Snaps follow the drag direction with the 25 percent threshold, the map stays interactive at Half, the selection never changes.
**Why human:** CI drags with a mouse (`explore-sheet.spec.ts`); touch gestures are not exercised.

### 2. Bench and compare playback by ear

**Test:** Play the Bench clip and the Compare recordings dialog on a device, change the selection during playback, and open the dialog while the Bench plays.
**Expected:** Audible real audio; a selection change silences it with the live-region message; opening the dialog pauses the Bench.
**Why human:** Web Audio output cannot be asserted headless.

### 3. Semantic zoom thresholds against the real clusters

**Test:** Zoom through world, named hexagons and sites on the live route; stress with the 21-site South Sulawesi cluster.
**Expected:** Thresholds 4 and 6 suit the data; nothing is hidden or illegible, including by the offset caption.
**Why human:** The thresholds are defaults awaiting a visual judgment.

### 4. Does the sound-space projection need pan or zoom

**Test:** Inspect overlapping marks in By sound.
**Expected:** An owner decision is recorded.
**Why human:** Product judgment.

### 5. Morph smoothness

**Test:** Switch By place and By sound repeatedly, with and without reduced motion.
**Expected:** A visible glide of about 700 ms without stutter, or an instant switch under reduced motion; the ring can be followed; marks take no press mid-glide.
**Why human:** The glide is proven to run; frame timing and pointer-ignoring are asserted nowhere.

### 6. Focus after removal in Firefox and Safari

**Test:** Clear a selection, press Open details, remove the last compare chip and press Enter on a hexagon, by keyboard.
**Expected:** Focus lands on the place the fix names, never on the page.
**Why human:** The fixes assume a removed focused element sends no blur; only Chromium is exercised by e2e.

### Gaps Summary

No gaps. All five roadmap success criteria hold in the current code, backed by 1,981 passing unit tests, a clean type-check and 137 Playwright tests that I ran with one worker across the Explore specs, plus CI run 50219677604 on 5e79592. The phase stays `human_needed` for three reasons, none a defect:

1. **Six hands-on checks** (UAT tests 2 to 7): touch sheet drag, audible playback, zoom thresholds against real clusters, the sound-space pan/zoom decision, morph smoothness, and focus after removal in Firefox and Safari.
2. **CI has not run on the five commits after 5e79592.** Push and let the visual job confirm no screenshot moved. Judged from the diff, none should.
3. **Three judgment-tier prohibitions** (06-01, 06-05, 06-09) are non-authoritative; the owner's visual review covers them, but this pass did not read the drawing code line by line.

Not gaps, but the owner should see them:

- **PERSIST-01 and ATLAS-07 are narrower than their wording.** Analysis id and playhead second (PERSIST-01) and the clip and analysis Inspector subjects (ATLAS-07) do not exist yet. The first two are covered by named later success criteria (Phases 9 and 14). The clip and analysis Inspector views are carried only by a UI-SPEC assumption, so REQUIREMENTS.md and the Phase 7 and 9 entries should say so.
- **The older pages have no link to `/explore`**, by the owner's decision, until Phase 15 or 17.

---

_Verified: 2026-12-18T04:25:00Z_
_Verifier: Claude (gsd-verifier)_
