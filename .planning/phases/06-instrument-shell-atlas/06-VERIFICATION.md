---
phase: 06-instrument-shell-atlas
verified: 2026-12-16T09:00:00Z
status: gaps_found
score: 3/5 roadmap success criteria verified (SC2 has one failed clause; SC5 needs an owner decision on site-wide navigation)
covered_files:
  - ".planning/phases/06-instrument-shell-atlas/06-01-PLAN.md"
  - ".planning/phases/06-instrument-shell-atlas/06-18-SUMMARY.md"
  - "dashboard-next/src/features/explore/ExploreWorkspace.tsx"
  - "dashboard-next/src/features/explore/MarkLayer.tsx"
  - "dashboard-next/src/features/explore/url-state.ts"
  - "dashboard-next/src/features/explore/views/ClusterView.tsx"
  - "dashboard-next/src/features/instrument/InstrumentHeader.tsx"
  - "dashboard-next/tests/e2e/explore-url.spec.ts"
  - "dashboard-next/tests/e2e/explore.spec.ts"
  - "docs/deploy/PHASE-6-VISUAL-REVIEW.md"
covered_digest: "v4:sha256:05f517b603508c45008259a8467a6cc9b5090649f3849341e5884c9fda5b6382"
behavior_unverified: 1
overrides_applied: 0
gaps:
  - truth: "ROADMAP SC2 / ATLAS-04: every map and list distinguishes acoustic-reference from location-only sites"
    status: partial
    reason: "The map marks, the filter rail, the Table view (Evidence column), the sound-space tray and the Site view all distinguish the two roles. The Inspector Cluster view's site mini-table does not: each row shows the site id and a status mark plus word, and a location-only site's row is indistinguishable from an acoustic site with the same status. Only the Legend and header line above the table give counts of each role."
    artifacts:
      - path: "dashboard-next/src/features/explore/views/ClusterView.tsx"
        issue: "Rows at lines 160-171 render site_id and StatusMark/STATUS_LABELS only; no dashed mark, no 'Location only' text, no accessible-name suffix per row. Contrast TableView.tsx:94 (LocationOnlyMark) and the map marks."
      - path: "dashboard-next/tests/unit/explore-inspector.test.tsx"
        issue: "Tests assert the cluster header line counts (line 272-274) but no test asserts a per-row distinction, so nothing would catch this."
    missing:
      - "Per-row location-only marker (dashed mark or 'Location only' text) in the Cluster view mini-table, with a test over a cluster that contains a location-only site"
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
behavior_unverified_items:
  - truth: "ROADMAP SC2: the layout switch is an animated morph (marks glide from map to PCA positions over --duration-atlas-morph, basemap fades, selected ring kept, marks ignore pointer input mid-morph)"
    test: "On /explore, select a site, press By sound, and watch the marks move; repeat with prefers-reduced-motion on"
    expected: "Marks glide in a straight line over about 700 ms with no stagger, the selected ring stays on its mark, the basemap fades; with reduced motion the switch is instant"
    why_human: "Tests assert the end state (explore.spec.ts:584-622), the 700 ms token (explore.spec.ts:743-746), the URL push and instant reduced-motion switch (explore.spec.ts:723-741). No test observes an intermediate frame, a running transition or pointer-ignoring during the glide in the non-reduced case; the plan itself marks smoothness as a backstop (06-09)."
human_verification:
  - test: "Drag the Inspector bottom sheet on a real tablet (touch), at 768 and 1024 px"
    expected: "Peek, Half and Full snap by drag direction with the 25 percent threshold; the map stays interactive at Half; the selection is untouched"
    why_human: "explore-sheet.spec.ts:236-278 drives the handle with a mouse; touch gestures, inertia and browser scroll-chaining on a real device are not exercised. PHASE-6-VISUAL-REVIEW check 1, still pending."
  - test: "Play the Bench clip and the Compare recordings dialog on a real device, then change the selection while it plays"
    expected: "Real attributed audio is audible; changing the selection silences it, resets the playhead and announces 'Playback stopped. Clip changed to {id}.'"
    why_human: "CI asserts transport state and the live region (explore-bench.spec.ts:125-140) and audio-engine.test.ts:269 asserts dispose stops audio against a test double; audible output cannot be asserted headless. PHASE-6-VISUAL-REVIEW check 2, still pending."
  - test: "On the live /explore route at real cluster sizes, zoom through world, named hexagons and sites, with the 21-site South Sulawesi cluster as the stress case"
    expected: "Thresholds 4 and 6 (geometry.ts:14-16) feel right; hexagon counts, leader lines and the 21-site ring are legible and nothing is hidden"
    why_human: "The thresholds are documented defaults awaiting tuning (geometry.ts:5-6); tests assert behaviour at chosen zooms, not whether the values suit the data. PHASE-6-VISUAL-REVIEW check 3, still pending."
  - test: "Decide whether the sound-space projection needs pan or zoom, using overlapping marks in the live By sound view"
    expected: "An owner decision recorded: keep the fixed frame (the table and nearest list are the exact path) or add pan/zoom in a later phase"
    why_human: "Product judgment; the projection is fixed by design (06-09). PHASE-6-VISUAL-REVIEW check 4, still pending."
  - test: "Judge morph smoothness between By place and By sound on a mid-range laptop and a tablet"
    expected: "No visible stutter, marks never jump, the ring can be followed"
    why_human: "Frame timing is not asserted anywhere in the phase (Phase 16 owns budgets). Same item as behavior_unverified_items. PHASE-6-VISUAL-REVIEW check 5, still pending."
  - test: "Owner decision: site-wide navigation and reachability of /explore"
    expected: "A recorded choice between (a) accepting that only the instrument header shows Listen, Explore, Analyze, Methods until Phase 15 or 17, and (b) approving override O-1 (change the legacy Navbar, regenerate the 33 legacy baselines) so a visitor can reach /explore now"
    why_human: "Navbar.tsx still lists seven items (Experience, Dashboard, Analyze, Map, Compare, Sites, About) and no legacy page links to /explore; this is a documented, deliberate trade-off (06-14 prohibition, PHASE-6-VISUAL-REVIEW open question 1) that only the owner can accept."
  - test: "Owner answers on the two other open questions in PHASE-6-VISUAL-REVIEW.md"
    expected: "Keep or drop camera lat/lng/z in the URL (UI-SPEC line 454 says no site coordinates are written, but a selected site's zoom writes its coordinates as the map centre); confirm nuqs stays at 2.10.1"
    why_human: "Both are owner decisions the review page records as unanswered."
---

# Phase 6: Instrument Shell & Atlas Verification Report

**Phase Goal:** Users explore every reference site in one instrument workspace where map, table and Inspector stay in sync and every view state lives in the URL.
**Verified:** 2026-12-16 (HEAD `fa6bca9`, branch `redesign/v2-discovery`)
**Status:** gaps_found
**Re-verification:** No (initial verification)

The workspace is real and well tested: 18 plans produced a working `/explore` route with a MapLibre Atlas, a sortable table, a docked Inspector, a Bench strip, a complete URL state layer and strong end-to-end coverage. The findings below are narrow. One roadmap clause is not met (a list that does not distinguish location-only sites), two requirements are worded wider than the phase built (PERSIST-01 and ATLAS-07), one claim is true only inside the new header (navigation), and the morph is present but its animation is not exercised by any test.

## Goal Achievement

### Observable Truths (roadmap success criteria)

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Selecting a site or cluster anywhere (map, table, Inspector link) updates the Atlas, the persistent Inspector (replaces popups, shows provenance) and the Bench together | ✓ VERIFIED | `explore.spec.ts:815-868` selects from the map, the Table and the nearest list and asserts the mark ring, the Inspector text and the URL each time, plus no console or page error across the A3 view swaps. `explore-bench.spec.ts:60-148` asserts the Bench shows the selected site's real clip, attribution and the stop-on-change behaviour; `explore-inspector.spec.ts:131-222` covers the cluster path (mini-table row selects a site, Back selects the cluster). No popup: `grep -i popup src/features/explore` finds only a doc comment saying there is none (`InspectorPanel.tsx:15`). Provenance: Site view shows the reference label with definition and assigner, dataset, DOI and licence (06-08 truths; `explore-inspector.spec.ts:74-129`). Selection state is `site`/`cluster` in `url-state.ts:75-76`, mutually exclusive via `selectionWriters` (lines 190-205) |
| 2 | The Atlas shows all sites on MapLibre with semantic zoom (world, clusters with counts, sites with overlap offsets), region fly-to, reduced-motion support, and switches between geographic and sound-space with an animated morph; every map and list distinguishes acoustic-reference from location-only | ✗ FAILED (one clause) | **Verified parts:** thresholds `WORLD_MAX_ZOOM = 4`, `CLUSTER_MAX_ZOOM = 6` (`geometry.ts:14-16`); `explore.spec.ts:370-478` asserts hexagons with computed counts, cluster selection, spread-apart marks with leader lines and the 21-site ring; `explore.spec.ts:479-560` asserts zoom, show-all, place fly-to, reduced-motion jump and the 600 ms token; sound lens: `explore.spec.ts:584-722` (tray of location-only sites, method line from the manifest, ring kept, announcement). Location-only is distinguished on marks (dashed, `, location only` in the accessible name, `explore.spec.ts:101-111`), the rail Evidence card, the Table Evidence column (`TableView.tsx:56-94`), the tray and the Site view. **Failed clause:** the Cluster view mini-table does not distinguish the roles per row (`ClusterView.tsx:160-171`; see Gaps). **Present but behaviour-unverified:** the animated morph (see Behavior-Unverified Items) |
| 3 | Filters for status, restoration stage, country/cluster, dataset and evidence availability show live counts and apply to the map and to a sortable, keyboard-navigable table of the same data | ✓ VERIFIED | `explore.spec.ts:201-368` asserts the status filter narrows the map, the count line and the URL, exclude mode, zero-count rows, the empty state, and Evidence counts equal to a recount from the contract; `explore.spec.ts:774-960` asserts table rows select the same site, sort lives in the URL, columns and Evidence/Recording values are computed, and hover linking; `explore-keyboard.spec.ts:255-308` asserts one tab stop with arrows, Home, End, Enter; unit `explore-filters.test.ts` (brute-force recount) and `data-table.test.tsx` cover derivation |
| 4 | Opening a copied URL in a fresh browser restores layout, lens, filters, selection, compare set and zoom exactly | ✓ VERIFIED | `explore-url.spec.ts:211-448` drives every key through the UI with history-length deltas, then opens the copied address in a new browser context and asserts the lens, both status values and Exclude mode, the place filter, the selected site, both compare chips, the collapsed Bench, the count line, the sort (via the Table address) and the camera within the rounding step; Back after "select, then pan" returns to the pre-selection entry (lines 421-447). Unit: `explore-url.test.ts` passed when run by the verifier (with `explore-nearest.test.ts`: 2 files, 52 tests). Cluster restore is not in that one flow but is exercised by opening `?cluster=` in a fresh page in `explore-inspector.spec.ts:139,177`, `explore-states.spec.ts:260` and the sanitize unit tests. Key-by-key accounting against PERSIST-01 is in Requirements Coverage |
| 5 | Navigation is reduced to Listen · Explore · Analyze · Methods with an accessible mobile menu (Escape closes, focus managed, aria state); e2e tests and a visual review of the workspace at desktop and tablet widths pass | ? UNCERTAIN (owner decision) | **Verified:** `InstrumentHeader.tsx:30-38` has exactly the four destinations with real hrefs (`/experience/`, `/explore/`, `/dashboard/analyze/`, `/about/`); `explore-nav.spec.ts:21-130` asserts the four links, `aria-current`, the 390 px Menu sheet that traps focus, closes on Escape and the close button, and returns focus, and the 768 px layout. `explore-a11y.spec.ts` runs axe at 1440 and 390 in seven states, with a "gate is live" self-test. Owner reviewed and decided `keep-atlas` on 2026-12-15 (`PHASE-6-VISUAL-REVIEW.md`, last section). **Not site-wide:** the legacy `Navbar.tsx:21-27` still lists seven items and no page links to `/explore` (`grep` finds the route string only in the header, the workspace, fixtures and `ConditionalShell`). This is deliberate (06-14 prohibition, 33 legacy baselines, review open question 1), so it is not scored FAILED, but a visitor cannot reach the workspace from the existing site |

**Score:** 3/5 roadmap success criteria verified (1 failed clause in SC2, 1 uncertain owner decision in SC5, 1 present-but-behaviour-unverified item inside SC2)

### Plan-level must-haves (06-01 to 06-18)

Spot-checked against code and specs rather than SUMMARY text; the ones that matter most beyond the roadmap contract:

- **A1 and A3 assumptions settled by e2e, not by reading source:** `explore.spec.ts:113-199` (wheel zooms, drag from a mark pans, empty click clears; view transition over the live canvas completes).
- **History rules** (selection, lens, view, compare push; filters, sort, bench, camera replace): `url-state.ts:24-27,80-100`, asserted action by action in `explore-url.spec.ts:211-448`.
- **nuqs pinned at exactly 2.10.1:** `package.json:35`.
- **Nearest sites authority:** `explore-nearest.test.ts` (computed against the committed float64 numpy reference) passed; no similarity percentage is shown (06-10 prohibition, judged by test).
- **Sound lens honesty:** location-only sites appear only in the tray (`SoundPlot.tsx:189`); `explore.spec.ts:624-686`.
- **Legacy isolation:** `ConditionalShell.tsx:16-18` strips the legacy shell only for `/explore` exactly or under it; `legacy-isolation.spec.ts` covers `/explore`; 33 legacy baselines guarded by `legacy-baselines.test.ts` (reported OK in the established facts).
- **Fail-closed visual gate:** CI throws rather than skips when an explore baseline is missing (06-16, 06-18); `explore-baselines.test.ts` asserts the exact set.
- **Test-tier prohibitions (06-03, 06-02, 06-09 location-only position, 06-10, 06-12, 06-14, 06-17):** each is backed by a named test; none was flagged as unwired. Judgment-tier prohibitions (06-01 status colour, 06-05 hiding sites, 06-09 sound-space plot) are non-authoritative: the `SoundPlot.tsx` header comment (lines 28-30) states the plot has no contours, density, shading, outlines or place names, and the verifier did not review the drawing code line by line, so they stay unverified-prohibition items for human review rather than passes.

### Behavior-Unverified Items

| # | Truth | Present and wired | What no test exercises |
|---|-------|-------------------|------------------------|
| 1 | The animated morph between layouts (ATLAS-03) | `MarkLayer.tsx:80-84,305-314,631-651` (CSS transform transition only while `data-morphing` is set, duration from `--duration-atlas-morph`); token is 700 ms normal and 0 ms reduced (`explore.spec.ts:743-746`, `723-741`) | A frame between start and end, a running transition in the normal-motion case (`getAnimations()` is only asserted equal to 0 under reduced motion: `explore.spec.ts:734`, `explore-a11y.spec.ts:75`, `explore-targets.spec.ts:180`), and pointer input being ignored during the glide. The end state, URL push and ring are asserted. Routed to the human checks |

The Bench stop-on-selection-change invariant is not on this list: it is a cancellation invariant and it does have behavioural evidence (`explore-bench.spec.ts:125-140` asserts the transport goes `playing` then `idle`, the readout resets, the live region speaks; `audio-engine.test.ts:269` asserts `dispose` stops the source and closes the context (test double, not a real device); `useTransport.ts:144-159` disposes the engine on clip change). Only audible output on a device remains human (listed below).

### Deferred Items

| # | Item | Addressed In | Evidence |
|---|------|--------------|----------|
| 1 | PERSIST-01 analysis id in the URL | Phase 9 | SC5 permalink `/analyses/[id]` (PERSIST-02) |
| 2 | PERSIST-01 playhead second in the URL | Phase 14 | SC4 "Selecting a playhead second ... appears in the URL; reloading restores it" (TIME-07) |
| 3 | ATLAS-07 clip and analysis Inspector subjects | Phase 7 and 9 (UI-SPEC A-24 only) | No Phase 7 or 9 success criterion names an Inspector view; evidence is weaker than rows 1 and 2 |

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `src/app/explore/{layout,page}.tsx` | the route | ✓ VERIFIED | renders without the legacy Navbar/Footer (`ConditionalShell.tsx:16-18`) |
| `src/features/explore/url-state.ts` | typed nuqs parsers, history rules, sanitize | ✓ VERIFIED | 505 lines; 18 keys; `sanitizeExploreState` returns one patch |
| `src/features/explore/{AtlasStage,MarkLayer,SoundPlot,TableView,FilterRail,Bench,InspectorPanel,InspectorSheet}.tsx` | workspace parts | ✓ VERIFIED | 6,009 lines under `src/features/explore`, all wired from `ExploreWorkspace.tsx`; no `TBD`/`FIXME`/`XXX`/`TODO`/`HACK` in `src/features/explore` or `src/app/explore` |
| `src/features/explore/views/{Overview,Dataset,Cluster,Site}View.tsx`, `NearestSites.tsx` | Inspector views | ⚠️ ONE GAP | `ClusterView.tsx` rows lack the role distinction (see Gaps) |
| `src/features/instrument/InstrumentHeader.tsx` | four-destination header and mobile menu | ✓ VERIFIED | used by `ExploreWorkspace.tsx` and fixtures only (not the legacy shell) |
| `docs/deploy/phase-6-explore-review/index.html`, `PHASE-6-VISUAL-REVIEW.md` | review page and owner decision | ✓ VERIFIED | decision `keep-atlas` dated 2026-12-15; 40 explore baselines |

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| Mark, table row, nearest row, tray row | URL `site` | `useSelection().selectSite` (one push) | WIRED | `explore.spec.ts:815-868` |
| URL `site`/`cluster` | Inspector, Bench, Atlas ring | `ExploreWorkspace.tsx` reads `useSelection` and `useFilters` | WIRED | Bench and Inspector specs |
| URL filters | map marks, rail counts, table rows, count line | `useFilters()` + `derive.ts` | WIRED | `explore.spec.ts:201-368` |
| `lens` | MarkLayer positions and morph | `data-morphing` effect | WIRED | end state asserted; glide not (see above) |
| Map camera | URL `lat`/`lng`/`z` | `useCamera().writeCamera` (replace, only on `/explore`) | WIRED | `explore-url.spec.ts` |
| Embeddings artifact | Nearest list | `useEmbeddings` -> `fetchVerifiedBytes` | WIRED | `contract-embeddings.test.tsx`, `explore-nearest.test.ts` |
| Header links | Listen, Explore, Analyze, Methods | real `Link` hrefs | WIRED | `explore-nav.spec.ts` |
| Legacy pages | `/explore` | none | NOT WIRED (by decision) | See SC5 |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|--------------------|--------|
| Mark layer, rail counts, table | `sites` | contract client (`useSites`), sha256 and Zod checked | Yes (e2e runs the full committed contract: 54 sites, all five statuses, both roles, `explore-states.spec.ts:270`) | ✓ FLOWING |
| Nearest list | embeddings bytes | contract CDN artifact, sha256 + length checked | Yes (equals numpy reference) | ✓ FLOWING |
| Sound plot, method line | `site.projection`, manifest `explained_variance_ratio` and `dim` | contract | Yes (numbers equal the manifest, `explore.spec.ts:605-611`) | ✓ FLOWING |
| Bench | committed `/audio/*.wav` via audio manifest | same-origin real excerpts | Yes; a site with no clip shows the empty state, never substitute audio | ✓ FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| URL state and nearest ranking | `npx vitest run tests/unit/explore-url.test.ts tests/unit/explore-nearest.test.ts` | 2 files, 52 tests passed | ✓ PASS |
| Full unit suite, tsc, fences | established by the caller on HEAD `fa6bca9`: 105 files, 1961 tests passed; tsc clean; feature and contract fences OK | not re-run | ✓ PASS (reported) |
| Servers, builds, full suites | not run (battery constraint) | n/a | ? SKIP |

### Probe Execution

Step 7c: no `scripts/*/tests/probe-*.sh` exists and no Phase 6 plan declares one. SKIPPED.

### CI (queried by the verifier)

Run 49819021124 on `fa6bca9` (`gh run view`), final read: web (lint, typecheck, unit, build) success in 3m38s; python success in 3m9s; citations success in 7s; visual (screenshot regression, Docker-pinned) success in 6m45s; e2e (routes + axe, fixture-mocked) success in 11m43s. Live-smoke and review-captures are dispatch-only and were skipped. The web job's one annotation is a lint warning, `useTransport.ts:104` (`stableClips` in a `useMemo` dependency array); that file is the Phase 4 transport hook, not new in Phase 6. Run 49771086299 on `22778be` passed in full (reported by the caller). Note the e2e specs that need WebGL2 fail in CI rather than skip (`requireWebGL2` in `explore-url.spec.ts:65-75`), so a green e2e job means those ran.

### Requirements Coverage

Every ID declared across the 18 plans maps to REQUIREMENTS.md; the union of plan `requirements:` is exactly ATLAS-01 to ATLAS-08 and PERSIST-01. No orphans (ATLAS-09 is Phase 15, correctly absent).

| Requirement | Source Plans | Status | Evidence |
|-------------|--------------|--------|----------|
| ATLAS-01 workspace, selection updates Atlas, Inspector, Bench | 01, 03, 05, 06, 07, 08, 10, 11, 12, 13, 15-18 | ✓ SATISFIED | SC1 |
| ATLAS-02 MapLibre semantic zoom, fly-to, reduced motion | 01, 05, 07, 17 | ✓ SATISFIED | SC2 verified parts |
| ATLAS-03 geographic and sound-space layouts, animating between | 09 | ⚠️ PARTIAL | layouts and switch verified; animation present but not exercised (behavior-unverified item 1) |
| ATLAS-04 every map and list distinguishes the two roles | 01, 04, 05, 09, 11 | ✗ BLOCKED (one list) | Cluster mini-table, see Gaps |
| ATLAS-05 filters with live counts, shared by map and list, synced to URL | 04, 13, 17 | ✓ SATISFIED | SC3 |
| ATLAS-06 sortable, keyboard-navigable table | 11, 17 | ✓ SATISFIED | SC3 |
| ATLAS-07 Inspector shows cluster, site, clip, analysis or dataset with provenance, replacing popups | 01, 06, 08, 10, 13 | ⚠️ PARTIAL | cluster, site (with nearest list), dataset and the Overview are built and tested; **clip and analysis subjects are not built** (UI-SPEC A-24 assigns them to Phases 7 and 9). The site's real clip is attributed in the Bench, not in an Inspector clip view |
| ATLAS-08 four-item navigation with accessible mobile menu | 14, 15, 16, 17, 18 | ⚠️ PARTIAL | complete in the instrument header; legacy Navbar unchanged (owner decision) |
| PERSIST-01 all instrument view state in the URL, restored on load | 01, 03, 04, 08, 12, 17 | ⚠️ PARTIAL | see the key table below |

REQUIREMENTS.md currently shows ATLAS-01 and ATLAS-08 as `[x]` Complete and the rest Pending. ATLAS-08 should not stay Complete without a note that the legacy Navbar is unchanged. ATLAS-07 and PERSIST-01 should not be ticked at Phase 6 close without the carry notes below, because the requirement text is wider than what the phase built. Verifier recommendation only; this report changes no requirements file.

**PERSIST-01, item by item** (requirement text: layout, lens, filters, selection, compare set, analysis id, playhead second, zoom):

| Item in the requirement | Carried in the URL today? | Key and evidence | Covered elsewhere? |
|-------------------------|---------------------------|------------------|--------------------|
| layout | Yes (Map or Table view) | `view=table` (`url-state.ts:72`, default omitted); the geographic or sound-space switch is `lens`. The requirement does not say which of the two it means; both are carried | n/a |
| lens | Yes | `lens=sound` (`url-state.ts:73`) | n/a |
| filters | Yes | `status`, `place`, `dataset`, `evidence` and the four `*_x` Include/Exclude flags (lines 77-84) | n/a |
| selection | Yes | `site` or `cluster` (lines 75-76) | n/a |
| compare set | Yes | `cmp` up to three recorded site ids (line 87) | n/a |
| analysis id | **No** | no key exists; there is no analysis in the workspace | Phase 9 SC5 permalink `/analyses/[id]` (PERSIST-02). No Phase 6 plan or CONTEXT states this split for PERSIST-01 specifically |
| playhead second | **No** | no key; the Bench playhead resets on selection change and is not persisted (`Bench.tsx:129`) | Phase 14 SC4 (TIME-07) |
| zoom | Yes | `z` plus `lat` and `lng` for the map centre (lines 90-92), rounded to 3, 3 and 2 decimals | n/a |

Also carried but not named by the requirement: `sort` (table order, `url-state.ts:86`) and `bench` (open or collapsed, line 88). Not carried by design: transient UI (hover, sheet snap, dialog open state, filters sheet). The Phase 6 roadmap success criterion 4 lists only layout, lens, filters, selection, compare set and zoom, and all six are restored (see SC4), so the roadmap contract is met; the requirement text is not, for two items whose subjects do not yet exist.

**ATLAS-07, item by item** (cluster, site, clip, analysis or dataset): cluster = `views/ClusterView.tsx`; site = `views/SiteView.tsx` with `views/NearestSites.tsx`; dataset = `views/DatasetView.tsx`, reachable from the Overview; with nothing selected, `views/OverviewView.tsx`; clip = no Inspector view (the clip is shown in the Bench with a source ProvenanceChip); analysis = none. Replacing popups: satisfied, `SitePopup` is not used under `src/features/explore`.

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `src/features/explore`, `src/app/explore` | - | TBD / FIXME / XXX / TODO / HACK | none found | - |
| `src/features/instrument/useTransport.ts` | 104 | `useMemo` has an unnecessary `stableClips` dependency (lint warning in CI) | ℹ️ Info | Phase 4 file, pre-existing; no effect |
| `src/features/explore/url-state.ts` | 90-92 | camera `lat`/`lng` written to the URL against UI-SPEC line 454 ("no site coordinates ... are ever written") | ℹ️ Info | public reference sites; owner question 2 in the review page is still open |

### Human Verification Required

### 1. Bottom-sheet drag on a real tablet

**Test:** Open `/explore` on a touch tablet at 768 and 1024 px, select a site, and drag the Inspector handle between Peek, Half and Full.
**Expected:** Snaps follow the drag direction with the 25 percent threshold, the map stays interactive at Half, the selection never changes.
**Why human:** CI drags with a mouse (`explore-sheet.spec.ts:236-278`); touch gestures are not exercised.

### 2. Bench and compare playback by ear

**Test:** Play the Bench clip and the Compare recordings dialog on a device, then change the selection during playback.
**Expected:** Audible real audio; selection change silences it and resets the playhead with the live-region message.
**Why human:** Web Audio output cannot be asserted headless.

### 3. Semantic zoom thresholds against the real clusters

**Test:** Zoom through world, named hexagons and sites on the live route; stress with the 21-site South Sulawesi cluster.
**Expected:** Thresholds 4 and 6 suit the data; nothing is hidden or illegible.
**Why human:** The thresholds are defaults awaiting a visual judgment (`geometry.ts:5-6`).

### 4. Does the sound-space projection need pan or zoom

**Test:** Inspect overlapping marks in By sound.
**Expected:** An owner decision is recorded.
**Why human:** Product judgment.

### 5. Morph smoothness

**Test:** Switch By place and By sound repeatedly, with and without reduced motion.
**Expected:** A visible glide of about 700 ms without stutter, or an instant switch under reduced motion; the ring can be followed.
**Why human:** No test observes the animation, only its end state (behavior-unverified item 1).

### 6. Owner decision on navigation reachability

**Test:** Compare the legacy Navbar (seven items, no link to `/explore`) with the new header.
**Expected:** Accept the gap until Phase 15 or 17, or approve override O-1.
**Why human:** Deliberate trade-off recorded in 06-14 and the review page.

### 7. Two other open owner questions

**Test:** Answer the camera-in-URL wording question and confirm nuqs 2.10.1.
**Expected:** Decisions recorded.
**Why human:** Recorded as unanswered in `PHASE-6-VISUAL-REVIEW.md`.

### Gaps Summary

One failed clause, one root cause. SC2 and ATLAS-04 require every list to distinguish acoustic-reference from location-only sites. The Inspector Cluster view's mini-table (`ClusterView.tsx:160-171`) shows only site id, status mark and word, and the compare button, so a location-only row reads exactly like an acoustic row of the same status. A small fix (a per-row dashed mark or "Location only" text plus a unit test over a cluster with a location-only member) closes it; no other roadmap clause is failed.

Not gaps, but the owner should see them:

- **PERSIST-01 and ATLAS-07 are narrower in practice than their wording.** Analysis id and playhead second (PERSIST-01) and the clip and analysis Inspector subjects (ATLAS-07) are not built. The analysis id and the playhead second are covered by named later success criteria (Phases 9 and 14). The clip and analysis Inspector views are carried only by a UI-SPEC assumption; REQUIREMENTS.md and the Phase 7 and 9 roadmap entries should say so, or the Phase 6 wording should be narrowed.
- **Navigation is reduced only inside the new header.** Legacy pages keep the seven-item Navbar and none links to `/explore`.
- **The morph's animation is present but unobserved** by any test, which is why the status is not "passed" even after the gap above is closed: the five manual checks, the navigation decision and the two open questions remain.

---

_Verified: 2026-12-16_
_Verifier: Claude (gsd-verifier)_

## Live check by the orchestrator (2026-12-16, after the verifier)

Run with `npm run dev` on HEAD `fa6bca9` against the published contract (v2) and the live OpenStreetMap basemap, at 1440 x 900 and 768 x 1024 in a desktop browser. Audio was not played and no touch device was used, so none of the human checks above is closed by this.

**Seen working:** 54 sites in seven hexagons with counts; a hexagon click flew to the 21 South Sulawesi sites; a mark click updated the ring, Inspector, Bench and URL; the sound lens kept the selected site ringed; a status filter updated the map, count, rail and URL, and the Inspector said the selected site was hidden by the filters; an address typed by hand into a new tab restored the lens, site, two filters, compare site, open Bench and camera. A compare id without a recording is removed from the address by design (`url-state.ts`, the sanitise step).

**Defects found (not roadmap gaps):**

1. **Explore table at 1440 px.** Words break mid-word ("Degra / ded", "Restor / ed", "Indonesi / a") and the Licence column is cut off until the table is scrolled sideways. Cause: `wrap-anywhere` on every cell (`features/ui/Table.tsx:142`) lets the columns shrink below the length of a word. The committed baseline `explore-table-atlas-1440` shows the same, so the screenshot gate protects the defect; a fix needs new baselines.
2. **Cluster fit, minor.** After the South Sulawesi fit at 1440 x 900, the southernmost mark (`ind_H6`) is half covered by the "Marks close together are spread apart" note at the bottom left of the map.

**Confirmed:** the Cluster view gap above was re-read in `ClusterView.tsx:160-171`. In the Mombasa Coast cluster, `ken_D3` (location only) and `ken_D1` (acoustic reference) are both shown as "Degraded" with the same mark.
