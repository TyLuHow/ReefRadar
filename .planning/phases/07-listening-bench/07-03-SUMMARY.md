---
phase: 07-listening-bench
plan: 03
subsystem: ui
tags: [region-notes, citations, copy-claims, inspector, instrument, tdd]
status: complete

requires:
  - phase: 07-listening-bench
    provides: BAND_TABLE and BandId (07-01)
provides:
  - region-sources.ts (RegionId, regionIdForSite, REGION_SOURCES, REGION_REFERENCES, REGION_ATTRIBUTION_LEAD, CANNOT_SHOW_LINE)
  - RegionNotes component (per-region, per-band cited notes with the cannot-show line)
  - the Inspector site view section "Sound sources reported for reefs in this region" for every site in /explore
  - file-scoped copy-claims ALLOW entries for region-sources.ts (snapping shrimp, parrotfish, damselfish, grouper)
affects: [07-10, 07-11, 07-25]

actuals:
  tokens: 13300
  tasks: 2
  commits: 3
plan_head_before: 22e0c805520e8e307e25861f270138e5af53e91d
plan_head_after: 9cc320392bc2817748d204216a5d7754e8540787
commits: 3

tech-stack:
  added: []
  patterns:
    - "Region notes keyed by a region id derived from the site-id prefix, never by a contract display name"
    - "Reference records carry no title field, so no paper title can be rendered; reading depth and peer-review status are data, enforced by tests"
    - "Scoped copy-claims exception written as one ALLOW entry per banned phrase the one data file actually uses"

key-files:
  created:
    - dashboard-next/src/features/instrument/region-sources.ts
    - dashboard-next/src/features/instrument/RegionNotes.tsx
    - dashboard-next/tests/unit/region-sources.test.ts
    - dashboard-next/tests/unit/region-notes.test.tsx
  modified:
    - dashboard-next/src/features/explore/views/SiteView.tsx
    - dashboard-next/tests/unit/copy-claims.test.ts
    - dashboard-next/tests/e2e/explore-inspector.spec.ts

key-decisions:
  - "Notes are keyed by region id from the site-id prefix; no text mentions Mombasa or North Male, so a later rename of the Kenya and Maldives display regions changes nothing here (a test forbids both names)"
  - "A frequency figure needs a source read in full: a note with 'digits then Hz or kHz' must cite at least one reference with read 'full' (abstract-only sources cannot carry a figure)"
  - "Preprints, agency articles, conference abstracts and theses are labelled 'not peer reviewed'; a reference is either peer reviewed with no label, or carries a kind (test)"
  - "The Mexico Nassau grouper note carries no frequency: its source was read as an abstract plus a fetch summary, and its figures match an earlier paper's values exactly"
  - "REGION_SOURCES was Partial in the tracer and became a full Record<RegionId, RegionSources> in Task 2, so a missing region is a type error"

requirements-completed: [LISTEN-04]

coverage:
  - id: D1
    description: "Selecting a site in /explore shows its region's cited sound sources by band (Low then High) with DOI links, the basis in plain words and the cannot-show line"
    requirement: LISTEN-04
    verification:
      - kind: e2e
        ref: "dashboard-next/tests/e2e/explore-inspector.spec.ts#region sound sources selecting ind_H1 shows the cited South Sulawesi sound sources by band"
        status: pass
      - kind: unit
        ref: "dashboard-next/tests/unit/region-notes.test.tsx#RegionNotes"
        status: pass
    human_judgment: false
  - id: D2
    description: "Every site and excerpt in every contract version maps to exactly one region id from its prefix; an unknown prefix throws"
    requirement: LISTEN-04
    verification:
      - kind: unit
        ref: "dashboard-next/tests/unit/region-sources.test.ts#region mapping (stable id from the site-id prefix)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Every note cites resolving references, frequency figures rest on full-read sources, preprints and agency articles are labelled, and the banned phrases stay banned outside one file"
    requirement: LISTEN-04
    verification:
      - kind: unit
        ref: "dashboard-next/tests/unit/region-sources.test.ts#citations on every note"
        status: pass
      - kind: unit
        ref: "dashboard-next/tests/unit/copy-claims.test.ts#banned-claims gate (TRUTH-07)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Each published attribution is faithful to its source (the per-note review table below)"
    verification: []
    human_judgment: true
    rationale: "Tests prove structure, reading depth and wording; they cannot prove that a sentence matches the paper. RESEARCH assumption A9 asks for a human check against the sources before shipping."

duration: 20min
completed: 2026-12-22
---

# Phase 7 Plan 03: Region sound sources Summary

**Every site in /explore now shows what published studies attribute reef sound to in its region, by band, in attribution wording with DOI links, the basis in plain words, not-peer-reviewed labels on preprints, agency articles and theses, and the line "The recording itself cannot show which animal made a sound.", all guarded by tests and one file-scoped copy-claims exception.**

## Performance

- **Duration:** about 20 min
- **Completed:** 2026-12-22
- **Tasks:** 2 (1 tracer, 1 TDD)
- **Files modified:** 7 (4 created, 3 modified)

## Accomplishments

- `region-sources.ts` (no React): seven `RegionId` values, `regionIdForSite` (prefix map, longest first; `ind_`, `aus_`, `mex_`, `irma_` and `sanctsound_`, `borabora_`, `mal_`, `ken_`; an unknown prefix throws `No region for site "<id>"`), the lead sentence and the cannot-show line as constants, 23 references (authors, year, venue, optional DOI or url, reading depth, peer-review status, optional kind; deliberately no title), and 25 notes across the seven regions, each with a Low and a High note.
- `RegionNotes.tsx`: heading, "Places studied" line, optional site note, then Low and High sub-headings with one paragraph per note (lead, what it is attributed to, qualifying clause), the basis in plain words and inline citations; links only through `doiUrl` and `safeHttpsUrl` with `rel="noopener noreferrer"`, text when no safe address; ends with the cannot-show line. Exports `BASIS_TEXT`, `noteSentence` and `referenceLabel` for tests.
- `SiteView.tsx`: `<RegionNotes regionId={regionIdForSite(site.site_id)} />` after the source block, so any selected site in /explore (including Florida Keys, Bora-Bora, Kenya and Maldives sites that have no recording) shows its region's notes.
- `copy-claims.test.ts`: four file-scoped ALLOW entries for `src/features/instrument/region-sources.ts` (`snapping shrimp`, `parrotfish`, `damselfish`, `grouper`), each reason over 20 characters; BANNED unchanged; none is stale.
- Names the places actually studied: Badi and Bontosua (South Sulawesi), Lamu archipelago (Kenya), Fulhadhoo and Kavaratti (Maldives), Lizard Island and Feather Reef with Moore Reef stated as inferred (Great Barrier Reef), Xcalak with the US Virgin Islands named as a different place (Mexican Caribbean), the Bora-Bora lagoon sites, and Riley's Hump as a different place from the Florida Keys sites.

## Task Commits

1. **Task 1 (tracer): select ind_H1 in /explore and the Inspector shows the cited South Sulawesi sources by band** - `8b3c55c` (feat)
2. **Task 2 RED: failing guards for mapping, citations, reading depth and wording** - `361bbd7` (test)
3. **Task 2 GREEN: the six other regions, references, scoped grouper exception** - `9cc3203` (feat)

## TDD Gate Compliance

RED (`361bbd7`): 23 of 46 tests failed on the intended assertions, none on import, syntax or fixture faults: `REGION_SOURCES` had no entry for six regions (assertions that every region has a Low and a High note, that Lamu, Fulhadhoo, Kavaratti, Xcalak and Riley's Hump are named, that no note names a snapper or a whale, that frequency figures cite a full-read source, and the component renders for every region), and the thesis label assertion failed because the label repeated its kind. Semantic assessment: the target tests ran and failed for the planned reason (missing region data and one label difference). The GSD classifier (`gsd_run check tdd-red-evidence`) was not run: this plan is `type: execute` with one `tdd="true"` task and the CLI is not on this executor's path. GREEN (`9cc3203`): all 46 pass. No REFACTOR commit was needed.

## Verification

Tracer feedback gate: the tracer `<verify>` (copy-claims and semantic-tokens Vitest, then explore-inspector.spec.ts, 8 of 8) passed before expansion.

- `npm test`: 109 files, 2030 tests pass. `npm run typecheck`: clean. `npm run lint`: 0 errors (20 pre-existing warnings, none in this plan's files; the changed files lint with exit 0).
- `npx playwright test -c <scratchpad>/pw.config.ts --workers=1 tests/e2e/explore-inspector.spec.ts`: 8 passed (the new test selects `ind_H1`, asserts the heading, the places line, the lead sentence, Low then High band headings, the link whose href is `https://doi.org/10.1111/1365-2664.14089` with `rel="noopener noreferrer"`, the preprint label, and the cannot-show line as the last element).
- Acceptance: `grep -c "region-sources.ts" tests/unit/copy-claims.test.ts` is 7 (>= 1); copy-claims passes with BANNED unchanged; all seven region ids have a note in each band (test).
- Threat mitigations: T-07-07 by `region-sources.test.ts` (resolving cites, frequency figures need a full-read source, no snapper, no Kenya whale, preprint-label rules, no `Hz)`) and the review table below; T-07-08 by `region-notes.test.tsx` (a `javascript:` url renders as text, never a link). T-07-SC: no package installed.

## Per-note review table (RESEARCH assumption A9)

Reading depth in brackets: full = full text read, abs = abstract only. "Preprint" and the other kinds are shown to readers as "not peer reviewed".

| Region | Band | Attributed to | Cites (reading depth) | Basis |
|---|---|---|---|---|
| south_sulawesi | Low | unidentified fish pulse and tonal sounds, peaks 150 to 800 Hz; authors cannot ascribe them to a species | Lamont 2021 [full], Williams 2022 [full] | inferred |
| south_sulawesi | Low | candidate families (triggerfish, damselfish, butterflyfish, soldierfish) named as background from other reefs | Lamont 2021 [full] | general |
| south_sulawesi | High | snapping shrimp (Alpheidae), broadband, 2 to 7 kHz described as shrimp-dominated | Lamont 2021 [full], Williams 2022 [full], Williams 2025 PLOS Comp Biol [full] | inferred |
| south_sulawesi | High | scrape consistent with parrotfish grazing, broadband | Lamont 2021 [full], Williams 2025 bioRxiv [full, preprint] | inferred |
| great_barrier_reef | Low | evening and night fish choruses, peaks roughly 100 to 750 Hz; squirrelfish or soldierfish, bigeyes, batfish suggested not confirmed | McWilliam 2017 [full], Simpson 2004 [full], McCauley and Cato 1998 [abs, conference abstract] | inferred |
| great_barrier_reef | Low | humpback song, mostly 100 to 4,000 Hz (east Australia), whales June to September | Smith 2012 [full], Mednis 1991 [full] | observed |
| great_barrier_reef | High | snapping shrimp, broadband crackle, assigned from the sound | Simpson 2004 [full], Gordon 2018 [full], Williams 2025 bioRxiv [full, preprint] | inferred |
| great_barrier_reef | High | humpback song overlapping the lower part of the band | Smith 2012 [full], Mednis 1991 [full] | observed |
| mexican_caribbean | Low | unidentified fish pulses and knocks, about 100 to 900 Hz (preprint labels, no group assigned) | Williams 2025 bioRxiv [full, preprint], Chapuis 2025 [full] | inferred |
| mexican_caribbean | Low | Nassau grouper courtship-related sound at a deep spawning site (no frequency stated) | Salgado Cruz 2025 [abs], Scharer 2012 [abs] | inferred |
| mexican_caribbean | High | snapping shrimp, broadband; peer-reviewed support from the US Virgin Islands (different place) | Williams 2025 bioRxiv [full, preprint], Lillis and Mooney 2018 [full] | inferred |
| mexican_caribbean | High | scrape described as indicative of parrotfish grazing | Williams 2025 bioRxiv [full, preprint] | inferred |
| florida_keys | Low | groupers, squirrelfish, damselfish assigned to 50 to 300 Hz from earlier literature | Simmons 2021 [full] | general |
| florida_keys | Low | black grouper 60 to 120 Hz, longspine squirrelfish 300 to 400 Hz, bicolor damselfish 500 to 800 Hz at Riley's Hump | Locascio and Burton 2016 [full] | observed |
| florida_keys | High | snapping shrimp, no single frequency range (studies disagree) | Simmons 2021 [full], Staaterman 2014 [full], Butler 2016 [full], Hatch 2021 [full, agency article] | general |
| society_islands | Low | fish, peaks measured at the three sites about 170 to 350 Hz (no day or night rule) | Minier 2023 [full], Minier 2025 [full] | general |
| society_islands | Low | motorboat traffic at the channel site | Minier 2025 [full] | observed |
| society_islands | High | impulsive sounds attributed mainly to snapping shrimp, dominating the night | Minier 2025 [full] | inferred |
| society_islands | High | invertebrates, 2 to 10 kHz band, peaks about 3.7 to 6.3 kHz | Minier 2023 [full] | general |
| maldives | Low | unidentified fish sounds, 50 to 1,000 Hz, upper edges just above the band (preprint labels) | Williams 2025 bioRxiv [full, preprint], Chapuis 2025 [full] | inferred |
| maldives | Low | dusk fish chorus at Kavaratti, loudest about 150 to 200 Hz | Panicker 2022 thesis [full, not peer reviewed], Panicker and Stafford 2023 [abs] | inferred |
| maldives | High | snapping shrimp, broadband; snap detector has a higher false-positive rate here | Williams 2025 bioRxiv [full, preprint] | inferred |
| maldives | High | night snapping shrimp chorus at Kavaratti, band starting at 2 kHz | Panicker 2022 thesis [full, not peer reviewed], Panicker and Stafford 2023 [abs] | inferred |
| kenya_coast | Low | few fish sounds (croaks and growls), 50 to 1,000 Hz (preprint labels) | Williams 2025 bioRxiv [full, preprint] | inferred |
| kenya_coast | High | snapping shrimp dominating the nearest studied Kenyan reefs, far outnumbering fish sounds | Williams 2025 bioRxiv [full, preprint] | inferred |

**Left out of the review's material, and why:**

- Nassau grouper frequency (51 to 206 Hz), timing (28 to 60 minutes before sunset) and the Xcalak-specific figures: the source was read as an abstract plus a fetch summary, and the review notes its mean values equal an earlier paper's values exactly, so they may be reference values. The note says only that courtship-related sound was reported at a deep spawning site.
- Kenya humpback whale song: no readable peer-reviewed Kenyan acoustic source (the review says to leave it out). A test keeps the word out of the Kenya text.
- Snappers: no evidence they make sound (Locascio and Burton 2016); a test keeps the word out of the Florida Keys text. Florida Keys snapping-shrimp frequency: the studies conflict (one band at 7 to 20 kHz, others near 2 to 5 kHz), so no number is printed and a test enforces it.
- SanctSound midshipman hums, fish choruses and dolphin whistles, the Kavaratti "midnight chorus" (1,000 to 1,200 Hz), Zanzibar and Seychelles items, boat noise at the Great Barrier Reef and Keys, rain, wind and waves, urchins, lobsters, and the per-habitat percentage differences: no band could be assigned from what was read, the source was an abstract only or from a different place, or they are not needed for the band notes. Nothing from the "snippet only, not read" list is used.
- McWilliam 2018, Simpson 2008, Au and Banks 1998, Elise 2019a and 2019b, Radford 2008, Ceyrac 2018, Lamont 2022 HydroMoth: snippet-only or not confirmed; none appears.

**Things the reviewer of this table should check first:**

1. `mednis1991` is recorded as peer reviewed (no "not peer reviewed" label shows). The literature review did not state the peer-review status of this Queensland Museum memoir; I assumed a museum research series. If it is not peer reviewed, set `peerReviewed: false` and `kind` accordingly.
2. `chapuis2025` is `read: 'full'`, but the review says the last 16 percent of the page was not read. Only results-level statements from it are used (no taxonomic assignment, putative fish calls).
3. `panicker2023` is `abstract`; the frequency figures in both Kavaratti notes come from the thesis chapter, which the review says may differ slightly from the published version.
4. The Florida Keys High note cites the NOAA web article (agency, not peer reviewed) for "crackle" at the sanctuary sites; the review itself inferred High for that item, while Staaterman 2014 and Butler 2016 carry the band attribution.
5. The 14 percent false-positive caution for the Maldives snap detector comes from the review's reading of the preprint's supplementary tables.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The documented Playwright config was missing**
- **Found during:** Task 1 verification
- **Issue:** the executor notes name `/private/tmp/claude-501/s/770013412732/scratchpad/pw.config.ts`, which did not exist, and the repo config needs a Chromium build that is not installed here.
- **Fix:** wrote a scratch config at that path (port 3177, the local Chromium 1255, an absolute import of the project's `@playwright/test` so there is one copy of the module); it builds and starts the app with the e2e hooks. Nothing in the repo changed.
- **Files modified:** none in the repo.

**2. [Rule 1 - Bug in own test] Society Islands day or night guard was too wide**
- **Found during:** Task 2 GREEN
- **Issue:** the RED test forbade day or night words in every Low note of the region, which would also reject the true statement that boat traffic affects the sound while boats run (a boat claim, not a fish rule).
- **Fix:** the guard now applies to Low notes about fish only; the fish note carries no day or night wording.
- **Files modified:** `dashboard-next/tests/unit/region-sources.test.ts`
- **Commit:** `9cc3203`

**3. [Wording] Plan said the thesis and conference labels follow the other kinds**
- The plan lists suffixes for preprint, agency and conference. A thesis label was needed too (the Kavaratti figures come from a thesis chapter). Conference abstracts read ", conference abstract, not peer reviewed" (the plan's "labelled as not peer reviewed where shown" truth), a thesis reads ", not peer reviewed" after a venue that already says "Doctoral thesis".

**Total deviations:** 3 (1 Rule 3, 1 Rule 1, 1 wording). **Impact:** none on scope. The commit message of `9cc3203` says "19 references"; the file holds 23 (the four band and South Sulawesi references plus 19 added).

## Authentication Gates

None.

## Known Stubs

None. Every region has data; `RegionNotes` returns nothing only for a `RegionId` with no entry, which the type and a test make impossible.

## Threat Flags

None. No new network endpoint, auth path or schema; the only new hrefs go through `doiUrl` and `safeHttpsUrl`.

## Next Phase Readiness

07-10 can add the barrel export (`RegionNotes`, `regionIdForSite`) and mount `RegionNotes` in the playback surfaces' band notes with `headingLevel={4}` where a level-3 heading already exists above. SiteView imports by module path today, as the plan allows. `regionIdForSite` throws for an unknown prefix, so a future dataset needs a prefix and notes added together (the mapping test fails until it is).

## Self-Check: PASSED

- Files: `region-sources.ts`, `RegionNotes.tsx`, `region-sources.test.ts`, `region-notes.test.tsx` exist.
- Commits: `8b3c55c`, `361bbd7`, `9cc3203` are ancestors of HEAD; `git rev-list --count` from the recorded base is 3.
