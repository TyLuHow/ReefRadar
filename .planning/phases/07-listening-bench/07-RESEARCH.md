# Phase 7: Listening Bench - Research

**Researched:** 2026-12-18
**Domain:** Web Audio playback, real-spectrogram UI, attributed audio assets, per-region literature notes, Playwright/Vitest test strategy (all inside `dashboard-next/` plus the Python audio-manifest pipeline)
**Confidence:** HIGH for what the code, tests and pipelines do (every claim below was read this session); MEDIUM for the region sound-source literature (inherited from `.planning/research/PHASE-7-SOUND-SOURCES.md`, spot-checked, not re-read paper by paper); LOW only where tagged `[ASSUMED]`.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Frequency bands**
- Two bands, 50 to 800 Hz and 2 to 7 kHz, backed by Lamont et al. 2021 (Journal of Applied Ecology, doi:10.1111/1365-2664.14089) and Williams et al. 2022 (Ecological Indicators 140, 108986, doi:10.1016/j.ecolind.2022.108986), both studies of South Sulawesi reefs with authors shared with MARRS. Both bands fit under the 8 kHz limit of the reference clips. The 0.8 to 2 kHz gap is the papers' own; playing all bands plays the unfiltered recording. — **Reversibility:** costly — the band table and its citations become a published scientific claim shown on every playback surface and asserted by tests.
- The band table lives in one module in the app, and both papers go into `dashboard-next/src/data/citations.json` (already checked by the citations CI job). It can move into a later contract version without users noticing. — **Reversibility:** costly — every playback surface and the band tests read this one table.
- Bands are named by frequency on screen (the region-specific source notes below replace the single global note) (for example "Low, 50 to 800 Hz" and "High, 2 to 7 kHz"), each with a cited note on what the authors report is usually heard there (fish calls mostly below 800 Hz; invertebrates, mainly snapping shrimp, at 2 to 7 kHz). No species, behaviour or guild name is a band's name; the existing no-species rule and its tests stay as they are. The roadmap's "fish / grazing / snapping shrimp" wording is superseded by this decision; "grazing" is not a band.

**Comparison**
- Owner left the A/B/C playback model and the confound display to Claude (see Claude's Discretion).

**Recovery ladder**
- The four rungs use four new one-minute excerpts recorded in the same minute at ind_D1, ind_N1, ind_R1 and ind_H1, around noon between 6 and 13 September 2022, taken from the MARRS archive and served beside the current excerpts with the same attribution (MARRS, CC BY 4.0, DOI). Downloading them needs the owner's go-ahead at execution time, naming the files, source and size. The rungs remain four different places up to about 1,060 m apart, so the wording must not suggest one reef recovering over time. — **Reversibility:** costly — new public audio assets with attribution, consumed by the audio manifest builder and asserted by tests.
- Owner left the ladder's playback layout to Claude (see Claude's Discretion).
- Ladder minute and length (owner left the pick to Claude, 2026-12-18): 7 September 2022 at 12:00, the minute the committed `ind_N1` excerpt is from, so `ind_N1` is reused and three new excerpts are needed (ind_D1, ind_R1, ind_H1, if each has a recording at that minute; otherwise the nearest noon minute in 6 to 13 September that all four share). Every rung is cut to the same 30 s window at the same offset as the committed excerpts (30 s, offset 15 s), keeping the equal-length rule. This refines the earlier "one-minute excerpts" wording. — **Reversibility:** costly — new public audio assets.

**Landing gallery**
- The legacy landing gallery keeps inline playback, and each card gains a real spectrogram with a playhead, its source line (dataset, site, recording time, DOI, licence) and the band toggles, so LISTEN-03 and LISTEN-04 hold on that surface too (owner, 2026-12-18; UI-SPEC OQ-1). — **Reversibility:** costly — changes a tested legacy page and regenerates its screenshot baselines.

**Region sound sources (owner request, 2026-12-18)**
- Instead of one global note per band, each site shows the sound sources that published studies report for reefs in its region (for example South Sulawesi, Great Barrier Reef, Florida Keys), by band, with citations. The wording is always attribution from the literature, never identification: "In published studies of reefs in this region, sound in this band has been attributed to …", with the line "The recording itself cannot show which animal made a sound." Species and group names are allowed in these cited notes; this is a deliberate, scoped exception to `tests/unit/copy-claims.test.ts` (one ALLOW entry for the region-sources data file), not a loosening of the ban elsewhere. The literature review is in `.planning/research/PHASE-7-SOUND-SOURCES.md`; only sources the researchers actually read are used. — **Reversibility:** costly — published scientific claims on every playback surface, guarded by tests.

**Front door**
- A new `/listen` route hosts the Bench: a featured clip, the A/B/C comparison and the recovery ladder, with its state in readable URL parameters like `/explore`. The instrument header's "Listen" points to `/listen`. The landing page `/` gets a real clip that is ready to play without waiting for the API and links to `/listen`. The legacy `/experience` pages stay working until Phase 17 retires them. — **Reversibility:** one-way — `/listen` and its URL parameters become a public, shareable contract.

**Decided autonomously**
- [Front door] Q: "What does within 5 seconds mean, given browsers block sound until a press?" → Selected: "The first play button is ready without waiting for the API; sound starts right after the press; an end-to-end test times both" — only the loading order and a test change if this is revised.
- [Front door] Q: "What happens when Web Audio is unavailable?" → Selected: "A plain audio element without band isolation or level matching, with a one-line note; the spectrogram still shows" — one fallback branch.
- [Comparison] Q: "How are levels matched?" → Selected: "Match each clip's average (RMS) level over the whole excerpt, and show the change per clip in dB, for example 'B -3.1 dB'" — one function and one line of copy.
- [Bands] Q: "What plays when every band is on?" → Selected: "The unfiltered recording, so nothing in the gap between bands is lost" — one branch in the audio engine.
- [Bands] Q: "How are bands filtered?" → Selected: "Web Audio band-pass filtering; the filter order and steepness are chosen at planning" — internal parameters only.
- [Comparison] Q: "How are reference labels kept apart from model readings?" → Selected: "Reuse the Phase 4 RLabel and ProvenanceChip styles: a reference label names who assigned it, and model readings keep their own distinct style" — existing components.

### Claude's Discretion
- How three clips play (switch A/B/C with a shared playhead, or a crossfader between two chosen clips), as long as all three can sound, levels are matched across all three, and nothing plays two clips at once except a deliberate crossfade.
- How differences in country, date or hour of day between compared clips are shown (one line above the rows, or highlighted in each row), as long as every difference is visible without hovering.
- How the four-rung ladder plays (one rung at a time in order, or four rows at once), as long as it fits a tablet, keeps each rung's definition and place on screen, matches levels and implies no continuous trajectory.

(The approved 07-UI-SPEC.md resolved these three: a "Listening to" A/B/C switch plus a three-point neighbour-only crossfader; one "What differs between these recordings" block above the rows plus semibold differing fields in each row; the ladder plays one rung at a time on a shared playhead with all four definitions always on screen.)

### Deferred Ideas (OUT OF SCOPE)
- Pan and zoom in the By sound view: owner undecided (Phase 6 UAT test 5).
- Parrotfish feeding sounds reported at 2 to 6 kHz (Tricas and Boyle 2014, not read in full) lie inside the high band, so no filter could separate them; not a band of its own.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| LISTEN-01 | Visitor hears a real, attributed reef recording within 5 s of landing | Landing island from bundled data only; engine needs a "press before bytes arrive" path (F7); the island must be isolated from the legacy page's global CSS (F2); timing spec design in Validation Architecture; landing e2e specs that the island breaks (F3) |
| LISTEN-02 | Every audio surface shows dataset, site, recording time, DOI, licence | One `SourceLine` component fed by manifest + `citations.json`; dataset display name is not in either source today (Open Question 4); legacy `/experience` demo and compare have no DOI or licence (F10) |
| LISTEN-03 | Every clip has a real spectrogram with axes appropriate to its sample rate | `Spectrogram` + `useClipSpectrogram` already do this for 16 kHz clips; legacy `/dashboard/compare` axis comes from `analyser.context.sampleRate` (F10); gallery cards need lazy loading (Pitfall 7) |
| LISTEN-04 | Band isolation from one cited band table on every playback surface | `band-table.ts` + engine band-pass graph; measured filter design (F5); fixture-baseline impact of changing `BandToggle` (F9); legacy band constants remain (Open Question 5) |
| LISTEN-05 | Compare 2 or 3 clips A/B/C, level-matched, with a normalisation disclosure | `levelMatchGains` generalises as-is; `useTransport.mixGains` and `CompareDeck` are 2-clip only (N-clip gain function needed); exclusive playback via one store |
| LISTEN-06 | South Sulawesi recovery ladder at one location, definitions shown, no implied trajectory | Ladder excerpt pipeline has 8 concrete obstacles (F6); one engine, four clips, one-hot gains |
| LISTEN-07 | Each comparison discloses site, date, time of day | Pure `diffClips`; needs country + coordinates from the contract (offline fallback from site-id prefix); Confounds block |
| LISTEN-08 | Reference labels worded and styled apart from model readings | Reuse `RLabel`, `ProvenanceChip`, `excerptIdentity`; Bench header gap; a test that no `MODEL READING` exists in Phase 7 |
| LISTEN-09 | Graceful playback without Web Audio; respects autoplay policy | `isAudioSupported` + native `<audio>` fallback; how to remove Web Audio in Playwright; context created inside the press |
| A11Y-02 | Bench fully keyboard operable | RAC primitives already carry the contract; `1`/`2`/`3` scoped to the deck; `listen-keyboard.spec.ts` |
</phase_requirements>

## Project Constraints (from CLAUDE.md)

Read from `/Users/tylerlubyhoward/Projects/ReefRadar/CLAUDE.md` and `.claude/CLAUDE.md`. The planner treats these as locked.

- **GSD workflow only**: repo edits happen through a GSD command; no direct edits outside it.
- **Integrity**: no synthetic or unattributed audio; every label shows who assigned it and what it means; no displayed number without provenance. Licensing: CC BY 4.0 attribution on every surface where audio or derived data appears.
- **Feature fence**: nothing under `dashboard-next/src/features` may import `@/components` (ESLint `no-restricted-imports` + `scripts/check-feature-fence.mjs`); only `features/contract` reaches the contract CDN (`scripts/check-contract-fence.mjs`). Legacy code (`src/app/page.tsx`, `src/components/**`) may import features.
- **Legacy operability**: legacy routes keep working and testable until Phase 17.
- **Styling**: Tailwind v4 utilities over semantic tokens only; classes joined with `clsx`, not `cn`/tailwind-merge, in kit components (tailwind-merge 2.x drops Tailwind 4 custom text utilities); trailing slashes (`trailingSlash: true`).
- **Devices/browsers**: desktop and tablet first-class, phone supports listening; evergreen browsers, Safari >= 16.4.
- **Tests**: Vitest 5 + Testing Library (`tests/unit`), Playwright 1.63 + axe (`tests/e2e`, fixture-mocked) plus Docker-pinned visual baselines, pytest for Python; all run in `.github/workflows/ci.yml`.
- `.planning/config.json`: `nyquist_validation: true`, `security_enforcement: true` (ASVS level 1, block on high), `use_worktrees: true`, `commit_docs: true`.

## Summary

Phase 7 is mostly assembly: the Phase 4 kit already has a real spectrogram, a transport, a Web Audio engine that starts clips sample-aligned through per-clip gains, a level-matching function that never boosts, a compare deck and a band toggle. What is missing is (a) a band-pass stage in the engine, (b) N-clip (three and four) gain control, (c) a "press before the bytes arrive" path, (d) a new route and a landing island, (e) the data layers (band table, region notes, source line, confounds), and (f) three new audio assets for the ladder. I checked each against the code and tests, and the plan has to deal with several things the approved UI-SPEC does not know about. They are collected in "Findings that change the plan" below; the three most expensive ones are: the landing island as specified would restyle the whole legacy landing page through `html:has([data-surface='instrument'])` rules (F2); the ladder WAVs cannot be dropped next to the nine committed excerpts without breaking hard-coded `== 9` assertions and a git-ignore rule, and the extraction script overwrites per-site entries (F6); and the UI-SPEC's "energy outside the pass band drops at least 24 dB" test cannot pass for any realistic filter, so I measured what can pass (F5).

No new npm package is needed (Phase 7 reuses `react-aria-components` 1.21.1, `nuqs` 2.10.3, `zustand` 4.5.7, `fft.js` 4.0.4, all installed). The only external fetch the phase needs is three one-minute WAVs from the MARRS figshare archives, and that needs the owner's explicit go-ahead at execution time; the facts for that request are in F6.

**Primary recommendation:** Build `/listen` and the engine/band/gain work first (pure additions behind new props, so Phase 4 fixtures and Phase 6 baselines stay stable), do the data/pipeline work (band table, citations, region notes, ladder excerpts into a new `public/audio/ladder/` folder) in parallel, and treat the landing island and gallery changes as the last, riskiest wave: fix the CSS scoping first (F2), then rewrite the three legacy e2e specs that the island contradicts (F3), then regenerate legacy baselines through the CI dispatch with an owner-accepted visual-change record.

## Findings that change the plan (read first)

Each finding is tagged with how I know it. Severity: **H** = will fail CI or damage a legacy page if the UI-SPEC is followed literally; **M** = real rework; **L** = note.

| # | Sev | Finding | Evidence and what to do |
|---|-----|---------|-------------------------|
| F1 | M | UI-SPEC OQ-1 text contradicts CONTEXT.md. OQ-1's Recommended-default cell says "Replace the gallery's inline playback with links into `/listen/?clip={id}`" and, in the same cell, "Decided ... add spectrograms in place". | CONTEXT.md (locked) says the gallery **keeps inline playback** and each card gains spectrogram, playhead, source line and band toggles. Follow CONTEXT.md. [VERIFIED: 07-CONTEXT.md "Landing gallery"; 07-UI-SPEC.md OQ-1 row] |
| F2 | **H** | An island marked `data-surface="instrument"` repaints the **whole** landing page. | `tokens.css:501-504` reads `html:has([data-surface='instrument']) {` / `scroll-behavior: auto;` / `background-color: var(--dir-ground);`, and `tokens.css:506-` sets `html:has(...) body` background and colour; tokens.css also puts gutter, motion and direction variables on `html:has(...)` (lines 246, 262, 269, 276, 287, 299) and restyles scrollbars. Any instrument surface anywhere in the document triggers them. The UI-SPEC's claim "outside it the page is byte-for-byte legacy" is false for that markup. **Do:** add a marker (for example `data-island` on the island root) and change every page-level `html:has([data-surface='instrument'])` selector to `html:has([data-surface='instrument']:not([data-island]))`; the element-level selectors (`[data-surface='instrument']`, `[data-surface='instrument'][data-direction=...]`) stay so the island still gets tokens. Overlays resolve their portal with `document.querySelector('[data-surface="instrument"]')` (`features/ui/Dialog.tsx:57-60`), so the island keeping that attribute keeps popovers (`ProvenanceChip`) working. `tests/unit/tokens.test.ts` parses this file (key sets, hex-only JS tokens) and must still pass. [VERIFIED: tokens.css lines above] |
| F3 | **H** | The island contradicts three existing legacy e2e specs. | `ambient-removed.spec.ts:14` `const STATIC_PAGES = ['/', ...]` and `:27` `await expect(page.locator('canvas')).toHaveCount(0)` (island draws a `<canvas>` spectrogram). `legacy-isolation.spec.ts:156` loops `'/'` and `:161` `await expect(page.locator(SURFACE)).toHaveCount(0)` and `:146` `NEW_FONT_FAMILY = /newsreader\|hanken\|spline\|archivo/i` (island loads Hanken and Spline). `gallery.spec.ts:55-56` `waitForRequest(/\/audio\/marrs\/.*\.wav$/)` then `page.locator('main button[aria-label="Play"]').first().click()` (the island's Play button becomes `.first()` and its WAV request already happened at mount, so the wait times out). Also `gallery.spec.ts:74` and `:95` assert `not.toContainText('Hz)')`, which forbids any "(… Hz)" text on the landing page, including collapsed `<details>` text. And `gallery-parity.spec.ts` compares `main section > div.mb-6 > h2`, `main section h3` and the Analyze link count against production: the island must not add a `<section>` with an `h3` (the shell wraps the page in an outer `<main>`, so "main section h3" matches island markup). **Do:** update these specs deliberately in the same plan that adds the island (ambient: allow canvas inside the island only; isolation: `/` keeps dark body and smooth scroll but now has exactly one `[data-surface][data-island]`, and only the two island fonts; gallery: scope the Play locator to the gallery card region). |
| F4 | M | Two spec statements contradict each other for the island's Play button name. | UI-SPEC says the button is named "Play" (timing test) and also that with more than one player on a page the accessible name carries the noun ("Play {site id}", A-21). The landing page has the island plus 9 gallery cards named exactly "Play". **Do:** scope every locator to the island's own region (`getByRole('region', {name: ...})`) and keep the island button "Play"; do not rely on page-wide `getByRole('button', {name: 'Play'})` anywhere on `/`. [ASSUMED: wording choice] |
| F5 | **H** | The UI-SPEC's offline-filter gate ("energy outside the pass band, measured with the app's own STFT, drops by at least 24 dB") is unachievable. | I measured it on three committed excerpts (see "Measured filter design"). Total out-of-band energy only drops 12 to 22 dB even with an 8th-order filter, because the 0 to 50 Hz and 7 to 8 kHz slivers sit within an octave of an edge and the clip ends at 8 kHz, so for the High band the upper side cannot be attenuated more than about 4 to 7 dB. A guard-band definition (more than one octave outside each edge) passes with margin for 4th-order filters. **Do:** rewrite the gate as "in each guard region (below half the low edge, above double the high edge where that is inside the clip's range, and below half the High band's low edge) the energy drops at least 24 dB, and in-band energy drops no more than 3 dB", use two biquads per edge (24 dB per octave), and run it on the production graph builder via `OfflineAudioContext` (F7). |
| F6 | **H** | The ladder excerpts cannot simply be added to `public/audio/marrs/` and the manifest. Eight concrete obstacles, listed under "Ladder excerpts: what adding three files involves". | In short: `extract_marrs_excerpts.py` keys by site and its selection rule cannot name a date; `build_audio_consumers.py` and `build_gallery_manifest.py` key by site (last wins / one sample per excerpt); `lambdas/preprocessor/tests/test_parity.py:20` and `test_embedding_fixture.py:66` assert exactly the nine committed WAVs in that folder; `.gitignore` ignores `*.wav` except three folders; the router bundles the manifest; the S3 sample prefix is only synced for gallery excerpts. **Do:** new folder `dashboard-next/public/audio/ladder/` with its own `.gitignore` exception, a flag on the three manifest entries that gallery/compare builders skip, and an owner go-ahead naming the files. |
| F7 | M | The engine cannot start playback before the clip bytes exist, and has no band stage or N-clip gain API. | `audio-engine.ts:189` `if (!raw.has(id) && !decoded.has(id)) throw new Error(\`No recording is loaded for "${id}".\`)` runs **before** `:194` `const context = ctx ?? (ctx = createContext())`, so a press before the WAV arrives throws and never creates the context. The UI-SPEC wants press-then-wait. `useTransport.ts:89` `if (clips.length < 2) return undefined;` and `:88-92` hard-code two-clip equal-power gains. **Do:** split context creation from decode/start (a press creates and resumes the context, then queues playback until the bytes are loaded), add `setBand(edges \| null)`, and let callers pass explicit per-clip gains (`setGains` already exists). |
| F8 | M | `CompareDeck` plays A and B only and its tests assert that. | `CompareDeck.tsx:95-106` builds `playable` from slots A and B only; `:224-226` prints "The crossfader mixes A and B. The other recording is shown ... but is not played."; `tests/unit/compare-deck.test.tsx:426-430` asserts that sentence. `Crossfader.tsx` is labelled "Mix between A and B" and `crossfader.test.tsx:24`, `fixtures-compare.spec.ts:56`, `fixtures-keyboard.spec.ts:435`, `fixtures-compositions.spec.ts:210,401` find it by that name. **Do:** keep the two-clip label and behaviour exactly as is (UI-SPEC says two clips are unchanged); introduce the three-point mode only when three clips are present, labelled "Mix between recordings"; update the one `compare-deck.test.tsx` expectation on purpose. |
| F9 | M | Changing `BandToggle`'s visible strings changes Phase 4 fixtures baselines and e2e text assertions. | `BandToggle.tsx:206-208` renders `Playing the selected bands. At least one band stays on.` and `fixtures-transport.spec.ts:303` asserts it; `band-toggle.test.tsx:56` asserts `formatBandRange(0, 2700)` is `'0 to 2.7 kHz'` (still true under the new rule because 2700 is not under 1000 and the low edge is 0). **Do:** add the playing line, citation line and notes disclosure as **opt-in props** (default off), so the fixtures page, its Docker baselines (`fixtures-shots`) and its text assertions are untouched; `/listen`, the Bench and the island opt in. The `formatBandRange` rewrite is safe for the fixture bands only if its kHz branch is kept byte-identical. |
| F10 | M | "The 33 legacy baselines pass unchanged except the landing page" will not hold if the LISTEN-02 source line is added to `/experience` demo and compare. | `visual.spec.ts` screenshots `experience-demo`, `experience-compare` and `experience-sample` at three widths, canvases hidden but layout kept (`tests/e2e/support/states.ts` STATES). A new visible line changes layout and pixels, so up to 6 more baselines (demo and compare x 3 widths; sample already shows `attributionLine()` at `experience/page.tsx:596`) would need regeneration, each with the sha256 pin in `tests/unit/legacy-baselines.test.ts` (it pins all 33 file hashes and fails on change) updated together with an owner-accepted visual-change record. Pre-existing gap behind this: `/experience` demo/compare show no DOI or licence, and `/dashboard/compare` draws its axis from `analyser.context.sampleRate` (`SpectrogramCanvas.tsx:143` `const nyquist = (analyser.context?.sampleRate ?? 44100) / 2;`), which is the AudioContext's 44.1 or 48 kHz, not the clip's 16 kHz. **Do:** decide explicitly (Open Question 2); the cheapest compliant option is to put the source line where the legacy screenshots do not capture it only if that is honest, otherwise accept and record the regeneration. |
| F11 | M | `copy-claims` ALLOW is per (file, phrase), not per file. | `copy-claims.test.ts:160` `return ALLOW.some((a) => a.file === hit.file && a.phrase === hit.phrase);` and `:196` "no ALLOW entry is stale". The region data file will contain several banned phrases (`grouper`, `damselfish`, `parrotfish`, `snapping shrimp`), so "one ALLOW entry" in practice means one entry **per banned phrase that actually appears** in that one file, each with a reason over 20 characters; an unused entry fails the stale check. Avoid the other banned phrases in notes (`overfish`, `coral cover`, `bleach`, `recovery in sound`): the review's Kenya text mentions overfishing and coral cover. Citation titles containing "recovery" are fine for copy-claims but must stay out of the ladder's own copy test. |
| F12 | M | `check-citations.mjs` will not render or require new ids unless it is edited. | `scripts/check-citations.mjs` `const EXPECTED_IDS = ['marrs', 'surfperch', 'irma', 'coralsoundexplorer', 'sanctsound'];` drives both the required-record check and the markdown render, so `lamont2021` and `williams2022` pass the schema check but never reach `docs/CITATIONS.md` unless `EXPECTED_IDS` is extended and `--write-md` re-run (CI runs `--check-md`). The checker's banned-pattern scan also flags a line containing both `MARRS` and `2024` anywhere under `dashboard-next/src` (scope all). |
| F13 | L | Citation facts for the two band papers, checked against Crossref. | Lamont et al.: issued and published online 2021-12-07, J Appl Ecol vol 59 issue 3 pages 742-756, licence `http://creativecommons.org/licenses/by/4.0/` (vor). Williams et al.: Ecol Indic vol 140 article 108986, issued 2022-07, CC BY 4.0 (vor). So "Lamont et al. 2021" (CONTEXT and UI-SPEC wording) matches Crossref's issued date; the literature review calls the same paper "Lamont et al. 2022" (volume year). Pick one convention and state it once. [CITED: api.crossref.org/works/10.1111/1365-2664.14089 and /10.1016/j.ecolind.2022.108986] |
| F14 | L | The ladder's same-minute claim is unverified for the three new files. | The committed `ind_N1_20220907_120000` exists. That `ind_D1_20220907_120000.WAV`, `ind_R1_20220907_120000.WAV` and `ind_H1_20220907_120000.WAV` exist is **not** established: file names inside the archives are on irregular minutes (local sample, e.g. `ind_D1_20220907_114200.WAV`, `ind_D1_20220907_150000.WAV`). PHASE-7-PREP says 4,033 same-time clips exist across 6 to 13 September and noon is available on six days. The first execution step is a read-only central-directory listing, before any WAV is requested. [VERIFIED: ls of data/marrs/retrain-trial/work/audio/ind_D1; PHASE-7-PREP.md] |

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Audio decode, band-pass, gains, clock | Browser / Client (Web Audio) | — | No server audio processing; clips are same-origin static WAV fetched by `useClipSpectrogram`; engine synthesises nothing |
| Spectrogram computation | Browser / Client (`dsp/`, main thread) | — | `computeSpectrogram` on the 30 s clip costs about 8 to 11 ms in Node for the FFT core (1,872 frames of 1,024 points), measured; not a timing risk [VERIFIED: scratchpad timing run] |
| Static WAV assets and manifests | CDN / Static (`public/audio/**`, bundled JSON) | Build scripts (Python) | Excerpts and `audio-manifest.json` are build-time data; the landing island reads only these |
| Route, URL state | Frontend (Next App Router + nuqs, client components) | — | `/listen` mirrors `/explore`: layout with `NuqsAdapter`, page under Suspense |
| Place, country, coordinates for confounds | Contract data (`features/contract`, via hooks) | Offline fallback from site-id prefix | Distance needs coordinates; the landing path may not wait for the contract |
| Band table, region notes, citations | Bundled TypeScript/JSON data | — | One module each; tested against `citations.json` |
| Level matching | Browser (pure functions on manifest RMS) | — | Computed from `rms_dbfs` in the manifest; never measured live |
| `/samples` gallery data | API / Backend (router Lambda, presigned S3 URLs) | Bundled fallback | Legacy; Phase 7 must not require a router redeploy or S3 upload (see F6) |
| Attribution and labels | Bundled data (manifest `label` block + `citations.json`) | Contract for dataset display name | Must exist without the API |

## Standard Stack

### Core (all already installed; Phase 7 adds no dependency)

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `react-aria-components` | 1.21.1 | Toggle groups, listbox, slider, dialog, popover, keyboard behaviour | The kit's only UI primitive base; `A11Y-02` rests on it [VERIFIED: node_modules/react-aria-components/package.json] |
| `nuqs` | 2.10.3 | `/listen` URL state (`clip`, `cmp`, `listen`, `rung`, `bands`) | Already used by `/explore`; `NuqsAdapter` mounted only in route layouts [VERIFIED: node_modules/nuqs/package.json] |
| `zustand` | 4.5.7 | Transient "now playing" owner | Already a dependency (`^4.5`) [VERIFIED: node_modules/zustand/package.json] |
| `fft.js` | 4.0.4 | Existing STFT (`dsp/stft.ts`) | Reused unchanged; also usable in the offline filter test [VERIFIED: package.json] |
| Web Audio `BiquadFilterNode`, `OfflineAudioContext` | browser built-in | Band-pass graph; offline filter verification | No library needed; Q for lowpass/highpass is in dB [CITED: developer.mozilla.org/en-US/docs/Web/API/BiquadFilterNode/Q] |
| Vitest | 5.0.3 | Unit tests (`tests/unit`, jsdom) | [VERIFIED: node_modules] |
| `@playwright/test` + `@axe-core/playwright` | 1.63.0 + 4.13.0 | e2e, timing, keyboard, a11y, visual | [VERIFIED: node_modules] |

### Supporting
Existing in-repo modules to reuse, not rebuild: `levelMatchGains`, `dbToLinear`, `durationsMatch`, `specsMatch`, `formatGain` (`compare-math.ts`); `equalPowerGains` (`audio-engine.ts:50`); `haversineKm` (`geo.ts`); `doiUrl`, `safeHttpsUrl` (`safe-url.ts`); `excerptIdentity` (`excerpt-identity.ts`); `echoValue` (`features/explore/ids.ts:34`); `isClipPath` (`useClipSpectrogram.ts:47`); `usePlaybackStopAnnouncer` (`explore/Bench.tsx`, pattern to generalise).

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Cascaded `BiquadFilterNode`s | An `AudioWorklet` FIR/IIR | Worklet gives steeper, linear-phase filters but needs a separate module file, CSP and Safari 16.4 care; biquads meet the measured gate (F5) with no new surface |
| New `public/audio/ladder/` folder | Put WAVs in `public/audio/marrs/` and re-record the embedding fixture | Re-recording `excerpt_embeddings.f32/json` needs the live inference Lambda (`record_embedding_fixture.py --confirm`, AWS spend, owner gate) and changes Phase 5 parity truth for no user benefit |

**Installation:** none.

**Version verification:** versions above were read from the installed `node_modules/*/package.json` on 2026-12-18; no registry lookup was needed because no package is added.

## Package Legitimacy Audit

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| (none added) | — | — | — | — | — | Phase 7 installs no external package |

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

The two new `citations.json` entries and three new WAV files are data, not packages. The only external fetch is the owner-gated MARRS archive read (F6).

## Architecture Patterns

### System Architecture Diagram

```
Visitor press / key
   |
   v
Transport (compact | medium | large)  --status, position-->  readout, [data-transport-status]
   |  press creates + resumes AudioContext synchronously (before any await)
   v
useTransport(clips[], wells[], gains, band)
   |        |                                   |
   |        +--- playhead clock (rAF; 1 Hz under reduced motion) ---> every Spectrogram.setPlayhead (no React render)
   v
AudioEngine (one AudioContext = the clock)
   source_i --> gain_i (level x mix) --> bus
                                          |--> bypass gain -----------------------------> destination   (both bands on: unfiltered)
                                          '--> HP,HP (lo edge) --> LP,LP (hi edge) --> bandOut ------> destination (one band)

Bytes in:  /audio/marrs/*.wav  or  /audio/ladder/*.wav (same-origin only, isClipPath) --> useClipSpectrogram
              (fetch -> parseWavPcm16 -> computeSpectrogram, cached per URL; buffer kept for engine)

Data in:   audio-manifest.json (excerpt, rms_dbfs, label) + citations.json -> SourceLine, RLabel cluster
           band-table.ts (50-800 Hz, 2000-7000 Hz, cited) -> BandToggle, Spectrogram overlay, engine edges
           region-sources data (stable region id -> per-band cited notes) -> notes disclosure
           contract hooks (country, coordinates, dataset_name) -> ConfoundsBlock (offline fallback: site-id prefix)

Route:     /listen layout (NuqsAdapter, fonts, data-surface="instrument" data-listen) -> featured | compare | ladder
Landing:   / -> legacy page + island (data-surface + data-island, fonts swap/no preload, bundled data only)
Fallback:  !isAudioSupported() -> native <audio controls>, no bands/crossfader/matching, spectrogram still drawn
```

### Recommended Project Structure
```
dashboard-next/src/
├── app/listen/{layout.tsx,page.tsx}        # NuqsAdapter + fonts + data-surface; page under Suspense
├── features/listen/                         # new; may not import @/components
│   ├── FeaturedPlayer.tsx  CompareSection.tsx  LadderSection.tsx  LandingIsland.tsx
│   ├── ConfoundsBlock.tsx  confounds.ts (pure diffClips)  SourceLine.tsx  ReferenceLabelCluster.tsx
│   ├── RegionNotes.tsx  region-sources.ts (data + region-id mapping)  NativeAudioFallback.tsx
│   ├── url-state.ts  copy.ts
├── features/instrument/band-table.ts        # the one band table (UI-SPEC binding path)
├── features/instrument/{audio-engine.ts,useTransport.ts,CompareDeck.tsx,Crossfader.tsx,BandToggle.tsx,Spectrogram.tsx}  # edited, new props opt-in
└── data/citations.json                      # + lamont2021, williams2022 (+ region references, see below)
dashboard-next/public/audio/ladder/          # NEW folder for the 3 new WAVs (F6)
```

### Pattern 1: Band graph as a pure builder shared by the engine and the offline test
**What:** `buildBandGraph(ctx, bus, destination, band)` creates `bypass` and `bandOut` gains and (for a band) four `BiquadFilterNode`s; the engine calls it, and the Playwright offline test calls the same function with an `OfflineAudioContext`. **When:** always, so the gate tests production code, not a copy.
**Design (measured, F5):** 4th-order Butterworth per edge = two biquads of the same type with linear Q 0.5412 and 1.3066, which in Web Audio's dB units are -5.33 dB and +2.32 dB (`20*log10(0.5412)` and `20*log10(1.3066)`). Two cascaded Q = 0.7071 stages (Linkwitz-Riley) also pass but cost 0.8 to 2.6 dB in-band.
```typescript
// Source: MDN BiquadFilterNode/Q (Q is in dB for lowpass and highpass); coefficients per measured design below.
const BW4_Q_DB = [20 * Math.log10(0.5412), 20 * Math.log10(1.3066)]; // [-5.33, +2.32]
function edge(ctx: BaseAudioContext, type: 'highpass' | 'lowpass', hz: number): BiquadFilterNode[] {
  return BW4_Q_DB.map((q) => {
    const node = ctx.createBiquadFilter();
    node.type = type;
    node.frequency.value = hz;
    node.Q.value = q;
    return node;
  });
}
// High-pass at lowHz then low-pass at highHz, in series: bus -> HP -> HP -> LP -> LP -> bandOut -> destination
```
Both bands on: `bypass.gain = 1` and the band path disconnected, so the unfiltered branch is bit-identical to the source (a smoothed gain never lands exactly on 1). One band: set the filter edges, connect the band path, ramp `bypass` to 0 and `bandOut` to 1 with the engine's 15 ms constant, then disconnect the idle path after it settles.

### Pattern 2: Explicit per-clip gains, one function for every surface
`gain_i = dbToLinear(levelGainDb_i) x mix_i`. For the compare deck, `mix_i` comes from a three-point function: position `x` in [0,1], below 0.5 blend A and B with `equalPowerGains(2x)`, above 0.5 blend B and C with `equalPowerGains(2x - 1)`, so A and C are never both above zero. The ladder uses one-hot `mix_i` (1 for the chosen rung, 0 elsewhere) through `engine.setGains`. Level gains come from `levelMatchGains(rmsDbfs[])` over **every** clip in the deck or ladder (target = quietest, `compare-math.ts:32-34`), so a switch never changes a clip's level.

### Pattern 3: Region notes keyed by a stable region id, not display name
The contract's `region` and `location_label` are display strings and a separate task may rename Kenya ("Mombasa Coast") and Maldives ("North Male Atoll") [VERIFIED: contracts/bucket/v1/sites.json]. Key the notes by a region id derived from the **site id prefix**, which works offline and does not change: `ind_` to `south_sulawesi`, `aus_` to `great_barrier_reef`, `mex_` to `mexican_caribbean`, `ken_` to `kenya_coast`, `mal_` to `maldives`, `borabora_` to `society_islands`, `irma_` and `sanctsound_fk` to `florida_keys`. Add a unit test that every site in every `contracts/bucket/v*/sites.json` and every manifest excerpt maps to exactly one region id, and that no note names a place string used as a key. Each note record: `{ regionId, band: 'low'|'high'|'both', attributedTo[], basis: 'observed'|'inferred'|'general', cites: refId[], place, preprint?: boolean }`. Notes name the place the study actually covered (for Kenya and Maldives that is not the app's current label, see "Region notes content").

### Pattern 4: URL state like `/explore`
`createParser`/`parseAsStringLiteral` per key; `clip` and `cmp` parsers validate against the manifest id set and accept bare site ids (rewrite once with `replace`); `rung` and `bands` use `parseAsStringLiteral`; push for `clip` and `cmp`, replace for `listen`, `rung`, `bands`; defaults omitted. The `cv` pin belongs to `features/contract` and must not be touched by these writes. The "No recording with the id" notice must render the value through `echoValue` as React text only. [VERIFIED: explore/url-state.ts:57-105; ids.ts:30-36]

### Pattern 5: Exclusive playback in the hook, not per surface
Put one module-level zustand store (active player token) inside `useTransport`, so every surface (landing island, gallery cards, Bench, compare dialog, `/listen`) pauses the others without each owner coding it. The Phase 6 `compareOpen` workaround in `Bench.tsx` can then stay or go.

### Anti-Patterns to Avoid
- **Re-measuring level per band:** a quiet band re-matched would be boosted; the UI-SPEC forbids it. Keep matching on the whole unfiltered excerpt.
- **Fetching all gallery WAVs at mount:** the legacy gallery shows 9 (later 12) cards; `useClipSpectrogram` fetches on mount, about 8.6 MB for nine. Load a card's clip when it nears the viewport or on first press; only the island's featured clip loads eagerly.
- **Keying anything by `site_id` alone** once a site has two excerpts (F6).
- **Page-wide `getByRole('button', {name: 'Play'})`** on `/` (F4).
- **Typing any count, level, distance or date** in `features/listen` copy: the copy-claims gate and `listen-copy.test.ts` forbid it; compute everything.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Band isolation | A custom DSP filter or worklet | `BiquadFilterNode` cascade (Pattern 1) | Measured to meet a 24 dB guard-band gate; native, glitch-free parameter smoothing |
| Spectrogram and axes | A second renderer | `Spectrogram`, `useClipSpectrogram`, `dsp/` | Already fixed-scale, axis-correct for the clip's own sample rate |
| Level matching | New loudness maths | `levelMatchGains` + `dbToLinear` + `formatGain` | Attenuation-only, rounded to 0.1 dB, already tested |
| Distance between sites | New geodesy | `haversineKm` (`geo.ts`) | Existing, tested |
| DOI/licence links | String-built URLs | `doiUrl`, `safeHttpsUrl` | Encodes segments, rejects non-https and credentials |
| URL parsing/echo | Manual `URLSearchParams` | nuqs parsers + `echoValue` | History semantics and echo-length cap already solved |
| Reference vs model styling | New label chrome | `RLabel`, `ProvenanceChip`, `excerptIdentity` | Solid vs dashed rule + eyebrow words, already gated by tests |
| Overlays | Own popover/dialog | kit `Dialog`/`Sheet`/`SurfacePopover` | Portal into the surface root with the tokens |
| Listbox/toggle/slider keyboard | `onKeyDown` handlers | RAC primitives | A11Y-02 comes with them; only `PageUp/PageDown` and `1/2/3` need glue |
| ZIP range reading | A new archive reader | `get_zip_central_directory`, `download_file_from_zip` (`download_marrs_samples.py`) | Handles ZIP64 and HTTP Range, used by `extract_marrs_excerpts.py` |

**Key insight:** the work is wiring and honesty (what is shown, what is asserted), not new signal processing. Every number on screen is computed from the manifest, the contract or the band table; nothing is typed.

## Measured filter design (data behind F5)

Method: three committed excerpts (`ind_H1_20220830_120000`, `ind_D1_20220830_120000`, `ind_N1_20220907_120000`) upsampled 16 to 48 kHz (windowed sinc), filtered with RBJ-cookbook biquads in a scratchpad Node script, power measured with a Hann Welch PSD (4,096 points). This models the browser filter; the real gate is the Playwright `OfflineAudioContext` test on the production builder. All figures are dB change in power after filtering relative to before. [VERIFIED: scratchpad run, `/private/tmp/claude-501/s/770013412732/scratchpad/filt/measure.mjs`]

| Design (per edge) | Band | In-band | Whole out-of-band | Below low edge | Above high edge | Guard bands (> 1 octave outside) |
|-------------------|------|---------|-------------------|----------------|-----------------|----------------------------------|
| 1 biquad (12 dB/oct) | Low 50-800 | -0.4 to -0.6 | -14.6 to -16.6 | -5.8 to -6.5 | -15.7 to -16.8 | **-22.0** to -25.6 (fails on ind_N1) |
| 1 biquad | High 2-7k | -1.2 to -1.4 | -9.5 to -18.0 | -12.9 to -20.5 | -3.5 to -3.6 | -23.1 to -23.7 |
| 2 biquads Butterworth-4 (24 dB/oct) | Low | -0.0 to -0.2 | -17.4 to -19.5 | -6.5 to -8.2 | -18.9 to -19.9 | -35.7 to -42.1 |
| 2 biquads Butterworth-4 | High | -0.5 to -0.7 | -10.7 to -20.4 | -15.4 to -25.2 | -4.0 to -4.3 | -38.3 to -44.1 |
| 2 biquads Linkwitz-Riley-4 | Low / High | -0.7 to -1.2 / -2.3 to -2.6 | -13.6 to -23.2 | — | High upper -7.0 to -7.2 | -36.6 to -44.2 |
| 4 biquads Butterworth-8 (48 dB/oct) | Low / High | -0.0 / -0.2 to -0.4 | **-12.1 to -22.4** | — | High upper -5.0 to -5.6 | -48.2 to -75.7 |

Reading: no design reaches 24 dB on "everything outside the pass band" (the 0 to 50 Hz and 7 to 8 kHz slivers are inside one octave of an edge, and the clip ends at 8 kHz so the High band's upper side has only 1 kHz of stop band). 24 dB per octave (two biquads per edge) clears 24 dB in the guard bands on all three clips with 10+ dB to spare and costs under 1 dB in-band. Recommendation: Butterworth-4 per edge; gate = guard bands at least 24 dB down and in-band no worse than -3 dB.

## Ladder excerpts: what adding three files involves

Facts for the owner go-ahead (nothing was downloaded in this research):

| Item | Value |
|------|-------|
| Source | MARRS dataset, figshare article 29958062, DOI 10.5522/04/29958062, CC BY 4.0 (`audio-manifest.json` `dataset`) |
| Archives read from | `ind_D1.zip` 16,651,628,675 bytes (file id 57335453), `ind_R1.zip` 14,895,000,518 bytes (57338165), `ind_H1.zip` 15,222,414,978 bytes (57334727); `ind_N1.zip` (3,276,634,953 bytes, 57334979) is not needed because `ind_N1_20220907_120000` is already committed. [VERIFIED: api.figshare.com/v2/articles/29958062/files, file ids equal the manifest's `figshare_file_id` values] |
| What is actually downloaded | Not the archives: `extract_marrs_excerpts.py` reads each zip's central directory and one entry by HTTP Range. Estimate about 2.7 MB central directory per site (the NEW-DATA note measured 1.8 MB for 10,782 entries; D1 has 15,768 clips) plus one 60 s source WAV of about 1.92 MB, so roughly 14 MB in all [ASSUMED: extrapolated from a different archive]. The first step is a listing only, to confirm the three file names exist. |
| Files to cut | `ind_D1_20220907_120000.WAV`, `ind_R1_20220907_120000.WAV`, `ind_H1_20220907_120000.WAV` (existence unverified, F14), each cut to 30 s at offset 15 s, 16 kHz, 16-bit mono, gain 0: 960,044 bytes each (the committed size), 2,880,132 bytes added to the repo |
| If a file is missing | The same pipeline picks the nearest noon minute that all four sites share in 6 to 13 September (CONTEXT.md); `ind_N1` would then also need re-cutting. The UI-SPEC's computed confounds block tolerates any mismatch (A-07). |

Obstacles, all verified in code:

1. **Extraction script is one entry per site.** `extract_marrs_excerpts.py:326` `existing_by_site = {e["site_id"]: e for e in ...}`, `:350` `updated_by_site = dict(existing_by_site)`, `:353` `updated_by_site[site_id] = entry`: extracting `ind_D1` again would **replace** the committed `ind_D1_20220830_120000` entry. And `select_file()` (lines 106-156) chooses "first recorded date + skip_days nearest 12:00" with no way to name a date. Needs an explicit target (date and time or file name), keying by excerpt id, and an updated `selection_rule` text.
2. **Compare manifest is last-wins per site.** `build_audio_consumers.py:94` `excerpts_by_site_id = {e["site_id"]: e for e in manifest["excerpts"]}`; manifest excerpts are sorted by id, so the `20220907` entry would silently replace the `20220830` one in `public/audio/compare/manifest.json` and change the legacy Location Compare audio. The TS twin `compareLocations()` (`lib/audio-manifest.ts:150-166`) has the same last-wins `loc.excerpts[status] = excerpt`.
3. **Gallery would grow.** `build_gallery_manifest.py:120-135` makes one gallery sample per excerpt, and `test_build_gallery_manifest.py:57` asserts `len(samples) == len(excerpts)`. New samples would be served by the router with presigned `samples/marrs/<file>` S3 URLs that were never uploaded (`sync_sample_audio.py` uploads every manifest excerpt). **Do:** a manifest flag on the three entries (for example `"surface": "ladder"`) that the gallery and compare builders skip; update that test on purpose.
4. **`public/audio/marrs/` is hard-wired to nine files.** `lambdas/preprocessor/tests/test_parity.py:20` `assert len(EXCERPTS) == 9, "the parity matrix expects the 9 committed MARRS excerpts"` (an import-time assert), and `test_embedding_fixture.py:66` `assert on_disk == [e["path"] for e in doc["excerpts"]]`; `lambdas/preprocessor/tests/fixtures/excerpt_embeddings.*` hold 54 rows. Re-recording needs the live inference Lambda. **Do:** a new folder `public/audio/ladder/`.
5. **Git ignores the files.** `.gitignore:40` `*.wav` with exceptions only for `!dashboard-next/public/audio/*.wav`, `!dashboard-next/public/audio/compare/**/*.wav`, `!dashboard-next/public/audio/marrs/*.wav` (checked: `git check-ignore -v dashboard-next/public/audio/ladder/x.wav` reports the `*.wav` rule). Add an exception for the new folder or the WAVs are never committed and CI/Vercel miss them.
6. **Generated attribution and mirrors.** `build_audio_consumers.py` rewrites `public/audio/ATTRIBUTION.md` (text says "including `compare/` and `marrs/`", line 164), mirrors the manifest byte for byte (`:201`), and CI runs it with `--check`, plus `validate_audio_manifest.py` (hash, 16 kHz, mono, duration) and `build_api_fixtures.py --check` (regenerates `tests/fixtures/api/samples.json`). Run in order: extract, `build_gallery_manifest.py`, `build_audio_consumers.py`, `validate_audio_manifest.py`, `build_api_fixtures.py`.
7. **Router bundle drift.** `infrastructure/lambda-packages/router.json` bundles `data/audio-manifest.json` as `audio_manifest.json`, so any manifest change makes the deployed router differ from the committed tree for `drift-check`. Not functionally required (the new entries are excluded from `/samples`), but the owner should know a router redeploy (AWS, `--confirm`) is what clears drift.
8. **Test helpers.** `tests/unit/support/clips.ts` reads only `public/audio/marrs` (`CLIP_DIR`) and lists nine ids (`CLIP_IDS`); `copy-claims` scans `public/audio/ATTRIBUTION.md`; `audio-surfaces.spec.ts` fixes the demo pair to two paths. Extend, do not replace.

Environment note: the extraction script needs Python 3.12 with `requests` and `numpy`; this machine's `python3` is 3.9.6 and has neither (CI uses 3.12).

## Region notes content (for `region-sources.ts`)

Source: `.planning/research/PHASE-7-SOUND-SOURCES.md` [CITED: that file; three parallel reviews, each source tagged [full]/[abstract]; I did not re-read the papers]. I spot-checked four DOIs against Crossref: `10.1101/2025.09.24.678197` (bioRxiv preprint, posted 2025-09-26, "Mars Coral Restoration Project Monitoring Team" group author), `10.1007/s00227-023-04206-3` (Minier et al., Marine Biology 170, 2023-04-17), `10.1371/journal.pone.0244599` (Simmons et al., PLOS ONE 16, 2021-02-24, CC BY 4.0) and the two band papers (F13): all resolve and match. Rules I recommend the plan enforce in code and tests:

- Every frequency number and every named animal group carries a reference id; a reference whose reading depth is `abstract` or `snippet` may support only a statement present in its abstract and never a frequency range; `snippet only` references are not used (the review excludes them).
- Show the basis in plain words ("observed on video", "inferred by the authors from the sound", "general background cited by the authors"); never present a type (b) or (c) claim as identification. Preprint statements carry the word "preprint, not peer reviewed".
- Name the place the study covered, not the app's label, where they differ.

| Region id (sites) | What published studies attribute, by band (all wording = attribution) | Strength and cautions |
|-------------------|------------------------------------------------------------------------|-----------------------|
| `south_sulawesi` (`ind_*`) | Low: unidentified fish pulse and tonal sounds, peaks 150 to 800 Hz, authors "cannot confidently ascribe any of these sounds to an individual species"; candidate families (triggerfish, damselfish, butterflyfish, soldierfish) are background from other places only. High: snapping shrimp (Alpheidae) in 2 to 7 kHz; snaps are broadband and span both bands; "scrape" sound is described as consistent with parrotfish grazing, broadband | Same place, three peer-reviewed full-read papers (Lamont 2021, Williams 2022, Williams 2025 PLOS Comp Biol). Strongest region. Time-of-day for shrimp not reported |
| `great_barrier_reef` (`aus_*`) | Low: evening and night fish choruses (about 100 to 750 Hz) at Lizard Island and nearby reefs, sources suggested not confirmed (squirrelfish/soldierfish, bigeye, batfish named in individual studies). High: snapping shrimp. Humpback song (100 to 4,000 Hz) can span both bands June to September | MARRS GBR sites are placed at Moore Reef off Cairns only by inference from the preprint's acknowledgements; no study read covers Moore Reef. Every GBR fish attribution is inferred, none confirmed by video at a GBR site |
| `mexican_caribbean` (`mex_*`) | Low: unidentified fish pulses (about 100 to 900 Hz) at Xcalak (preprint); Nassau grouper calls at a 30 m spawning site in the same park (51 to 206 Hz). High: snapping shrimp; "scrape" sound consistent with parrotfish grazing | Same-place source is a preprint; peer-reviewed support for shrimp, boats and lobster is from the US Virgin Islands (a different place, say so) |
| `florida_keys` (`irma_*`, `sanctsound_fk*`) | Low: groupers, squirrelfish, damselfish assigned to 50 to 300 Hz by Simmons et al. from earlier literature; species-level calls (black grouper, longspine squirrelfish, bicolor damselfish) are from Riley's Hump, 100 km west, 30 m deep. High: snapping shrimp (Staaterman 2014: 2 to 10 kHz band; Butler 2016: pops about 2 to 5 kHz) | Conflict: Simmons puts shrimp at 7 to 20 kHz; do not state one number. No evidence that snappers make sound (Locascio and Burton 2016), so do not list them. SanctSound statements are agency articles, not peer reviewed |
| `society_islands` (`borabora_*`) | Low: fish (band 50 Hz to 2 kHz in Minier 2023; peak 230 to 350 Hz by day at the three app sites); High: invertebrates, mainly snapping shrimp, in a 2 to 10 kHz band, shrimp dominate nights; boat site daytime dominated by motorboat traffic | Same three places as Minier 2023 (FR1, BR2, C1) and Minier 2025; no species identified; do not state one day/night rule for fish (studies disagree) |
| `maldives` (`mal_*`) | Low: unidentified fish sonotypes, upper edges reach the gap; a dusk fish chorus (about 200 to 600 Hz) at Kavaratti. High: snapping shrimp | No same-place study. Contract coordinates are near Fulhadhoo, Goidhoo Atoll, not North Malé; name "Fulhadhoo, Maldives" and "Kavaratti, Lakshadweep" as the studied places, never the app label |
| `kenya_coast` (`ken_*`) | High: snapping shrimp dominate the nearest studied Kenyan reefs; Low: few fish sounds (croak, growl), no grazing scrapes found (preprint, Lamu archipelago) | Lowest confidence. Only a preprint covers Kenya; contract coordinates are near Lamu, about 250 km from Mombasa. Do not mention whale song (no readable peer-reviewed Kenyan source) |

Reference storage recommendation: put the two band papers into `citations.json` (locked), but keep the region references (roughly 25 papers, many without a licence the schema's non-empty `licence` field can truthfully carry) in the region data file as `{ id, authors, year, title, venue, doi, read: 'full'|'abstract', preprint? }`, validated by a unit test (DOI shape, id uniqueness, every `cites` id resolves, `snippet` never used). This avoids stretching `citations.json`'s required `licence` field and `EXPECTED_IDS` rendering (F12). If the owner wants every paper in `citations.json`, `check-citations.mjs` `EXPECTED_IDS` and `docs/CITATIONS.md` must be regenerated.

## Common Pitfalls

### Pitfall 1: The island repaints the legacy landing page
**What goes wrong:** the page body turns white/ink and scrolling loses smoothing. **Why:** F2. **Avoid:** island marker plus `:not([data-island])` on every `html:has(...)` rule; assert in `legacy-isolation.spec.ts` that `/` still has the dark body (`rgb(26, 23, 20)`) and `scroll-behavior: smooth` with the island mounted. **Warning sign:** the landing baseline diff shows a white page.

### Pitfall 2: A press before the bytes arrive throws
**What goes wrong:** `play()` rejects with "No recording is loaded" and the context was never created, so autoplay policy is not satisfied later. **Why:** F7. **Avoid:** create and resume the context first, then await bytes, then start; test with a delayed WAV route that the press at the earliest enabled moment still produces sound within the budget.

### Pitfall 3: Filter ramps and click on band change
**What goes wrong:** switching bands while playing clicks. **Avoid:** parameter smoothing with `setTargetAtTime` (15 ms, as the gains), never rewire a running graph abruptly; the unfiltered branch should be set exactly (not asymptotically) once settled.

### Pitfall 4: Web Audio's Q is in dB
**What goes wrong:** setting `Q = 0.7071` gives a nearly flat response; default `Q = 1` dB adds a small peak. **Avoid:** convert (Pattern 1). [CITED: MDN BiquadFilterNode/Q]

### Pitfall 5: Keying by `site_id` anywhere once ladder excerpts exist
`excerptForSite` (`explore/recordings.ts:18-22`) returns the first excerpt by id, so `/explore` is unaffected (`ind_D1_20220830_...` sorts before `...0907...`), but `compareLocations()`, the compare-manifest builder, gallery stories and extraction are last-wins. Add a unit test that asserts each of them still returns the pre-existing excerpt after the manifest grows.

### Pitfall 6: `Hz)` and banned words on the landing page
`gallery.spec.ts:74,95` ban "Hz)" in body text; legacy `audio-surfaces.spec.ts` bans species words on `/dashboard/compare` and `/experience` (those pages do not get region notes). Keep region notes off legacy-only pages and out of the island unless `Hz)` is avoided in them.

### Pitfall 7: Eager decoding on the gallery
Nine cards x one 960 KB fetch plus a transform each at mount hurts the landing budget and `network idle` waits in `visual.spec.ts`. Defer per card (IntersectionObserver or first press). The gallery's `audio_url` is a presigned S3 URL that `isClipPath` rejects; read the same-origin path from `getExcerpt(sample.id).url_path` instead. Also `gallery.spec.ts` "the first clip plays" expects a WAV request **after** the press: if the card prefetches, that spec must change.

### Pitfall 8: Playhead and clock under hidden tabs, reduced motion
`useTransport` already pauses the clock off-screen/hidden and steps once per second under reduced motion; the UI-SPEC says four times a second. They disagree (`useTransport.ts` header comment: "steps once per second"). Decide and align the code or the spec.

### Pitfall 9: Exclusive playback with separate engines
Without a shared owner, the Bench strip, compare dialog and gallery can sound together. Pattern 5 fixes it once.

### Pitfall 10: Ladder copy trips its own test
The ladder test bans "recover/recovery/recovered/improve/progress/trajectory/heal/over time". Citation titles ("The sound of recovery…") and the roadmap name must not be rendered inside the ladder section; the band citation line uses author-year only.

## Code Examples

### Remove Web Audio in a browser test (LISTEN-09)
```typescript
// Source: this repo's pattern for init-script stubs (tests/e2e/explore-fixes.spec.ts:186) + isAudioSupported() reading
// window.AudioContext ?? window.webkitAudioContext (src/features/instrument/audio-engine.ts:35-44).
await page.addInitScript(() => {
  Object.defineProperty(window, 'AudioContext', { value: undefined, configurable: true });
  Object.defineProperty(window, 'webkitAudioContext', { value: undefined, configurable: true });
});
```
Native-player assertions: `expect(page.locator('audio[controls]')).toHaveCount(n)`, no `[role="toolbar"][aria-label="Frequency bands to play"]`, no crossfader, nothing playing at load. To start the `<audio>` headlessly, give the page a user gesture first (`page.mouse.click`) then `el.play()` in `evaluate` [ASSUMED: Playwright's Chromium autoplay default].

### Time both clocks (LISTEN-01) and observe the AudioContext
```typescript
// Source: design from UI-SPEC "What within 5 seconds means" using this repo's [data-transport-status] hook
// (tests/e2e/fixtures-transport.spec.ts:58) and mockApi overrides (tests/e2e/gallery.spec.ts:35).
await page.addInitScript(() => {
  const Original = window.AudioContext;
  (window as any).__contexts = [];
  window.AudioContext = class extends Original { constructor(...a: []) { super(...a); (window as any).__contexts.push(this); } } as typeof AudioContext;
});
await mockApi(page, { 'GET /samples': () => new Promise(() => {}) }); // API never answers: island must not wait for it
const t0 = Date.now();
await page.goto('/');
const play = page.getByRole('region', { name: 'Featured recording' }).getByRole('button', { name: 'Play' });
await expect(play).toBeEnabled();
expect(Date.now() - t0).toBeLessThan(2000);               // Ready clock
expect(await page.evaluate(() => (window as any).__contexts.length)).toBe(0); // no context before the press
await play.click();
await expect(page.locator('[data-transport-status="playing"]').first()).toBeVisible();
await expect.poll(() => page.evaluate(() => (window as any).__contexts[0]?.state)).toBe('running');
expect(Date.now() - t0).toBeLessThan(5000);                // Sound clock
```
Headless Chromium has no audio listener, so assert the clock and state, not output (the Phase 4 specs state the same limit). For "Fast 4G": `const cdp = await page.context().newCDPSession(page); await cdp.send('Network.emulateNetworkConditions', {...})` with the DevTools Fast 4G figures (about 9 Mbit/s down, 1.5 Mbit/s up, 165 ms latency) [ASSUMED: preset numbers]; Chromium-only, which is the only project here.

### Offline filter gate
```typescript
// Run buildBandGraph (production code) in an OfflineAudioContext on a real committed excerpt, return Float32Array,
// then measure guard-band energy with the app's own dsp (fft.js) in Node. Gate: guard bands <= -24 dB, in-band >= -3 dB.
const rendered = await page.evaluate(async (url) => { /* fetch wav, decodeAudioData, build graph, startRendering */ }, '/audio/marrs/ind_H1_20220830_120000.wav');
```

### Region mapping guard (Vitest)
```typescript
// every contract site and every manifest excerpt resolves to exactly one region id; unknown prefix fails loudly
for (const id of siteIdsFromAllContractFixtures()) expect(regionIdForSite(id)).toMatch(REGION_ID_PATTERN);
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Three disagreeing, uncited band tables (`FrequencyBands.ts`, `FrequencyBandLabels.tsx`, `/experience` hooks) | One cited table (`band-table.ts`) from two peer-reviewed South Sulawesi papers | Phase 7 | Legacy tables remain until Phase 17 (Open Question 5) |
| Fish / grazing / snapping-shrimp bands | Two frequency-named bands + per-region cited attribution | CONTEXT.md 2026-12-18 | Species names live only in the scoped data file |
| Legacy `SpectrogramCanvas` (live analyser, log axis to AudioContext Nyquist) | Phase 4 `Spectrogram` (whole-clip, fixed -120 to -50 dB scale, clip's own Nyquist) | Phase 4 | Legacy compare axis fix is a one-prop change |
| Two-clip crossfader | Three-point, neighbour-only crossfader + "Listening to" switch | Phase 7 UI-SPEC | `CompareDeck`/`useTransport` generalise |

**Deprecated/outdated:** none external. `docs/CITATIONS.md` is generated, never hand-edited.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | DevTools "Fast 4G" is about 9 Mbit/s down, 1.5 Mbit/s up, 165 ms | Code Examples | Throttled budgets mis-set; the 2 s Ready budget under throttling may be too tight, measure first |
| A2 | `decodeAudioData` resamples to the context rate (so filters run at 44.1/48 kHz) | Measured filter design | Edge behaviour near 7 kHz differs slightly; the offline test on the production graph is the real gate |
| A3 | Web Audio lowpass/highpass use the RBJ cookbook formulas | Measured filter design | Table is a model; same remedy as A2 |
| A4 | Total ladder download is about 14 MB (extrapolated from a different archive's central-directory size) | Ladder excerpts | Owner go-ahead should quote the figure the listing step actually reports |
| A5 | `ind_D1/R1/H1_20220907_120000.WAV` exist | F14 | Fall back to another shared noon minute (CONTEXT.md allows it) and re-cut `ind_N1` |
| A6 | `next/font/google` may be called in a client component and emitted only for routes that import it | UI-SPEC A-09 | Island fonts leak to every page or fail to load; verify in a production build |
| A7 | Safari accepts an `AudioContext` created and `resume()`d in the press, with decode finishing after | Pitfall 2 | Sound blocked on some Safari versions; UI-SPEC already has the "Sound did not start" fallback |
| A8 | Playwright Chromium allows `audio.play()` after a synthetic user gesture | Code Examples | The native-fallback test needs a different gesture approach |
| A9 | Region-note claims inherit PHASE-7-SOUND-SOURCES.md; I did not re-read the papers | Region notes | A wrong attribution would be published; require each note to be re-checked against its source's reading depth before shipping |
| A10 | The island Play button should stay named "Play" (F4) | F4 | Locator strategy changes only |

## Open Questions

1. **Where does the island's CSS scoping change land, and who signs off the tokens.css edit?**
   - Known: every page-level `html:has([data-surface='instrument'])` rule must exclude the island (F2).
   - Unclear: whether the owner accepts a tokens.css change in a "legacy-facing" plan; alternative is a separate token scope selector for islands.
   - Recommendation: make it the first task of the landing wave, with the three legacy specs updated in the same commit (F3).
2. **Legacy `/experience` demo and compare source line: accept up to six baseline regenerations?** (F10)
   - Recommendation: yes, one owner-accepted visual-change record covering landing, experience-demo and experience-compare (9 files), regenerated by the CI dispatch, hashes in `legacy-baselines.test.ts` updated together. If the owner declines, LISTEN-02 is met only on surviving surfaces and the verifier must be told.
3. **Choose-a-recording list and the three new ladder excerpts.** UI-SPEC says "nine today"; after the ladder files exist there are twelve and three site ids appear twice.
   - Recommendation: list all twelve, each row showing site id and date, ladder-only ones marked; keep `cmp`/`clip` accepting excerpt ids and bare site ids (bare id = first excerpt by id, as today).
4. **Dataset display name for the source line.** The manifest has `citation_id`, `doi`, `licence` but no short name; the contract has `dataset_name` ("MARRS"), which the island may not wait for.
   - Recommendation: add an optional `short_name` ("MARRS") to the `marrs` record in `citations.json` (the checker ignores extra fields) and read it with `getCitation`.
5. **Legacy band tables (one cited table on every playback surface).** `/experience` hooks, `FrequencyBandLabels.tsx` ("Mid (50-1000 Hz)", "High (2-16 kHz)") and `components/spectrogram/FrequencyBands.ts` stay uncited until Phase 17.
   - Recommendation: unit test scoped to `src/features/**` plus a named allow-list of legacy files, and say in the verification notes that legacy surfaces are out until Phase 17 (UI-SPEC position).
6. **Gallery card width.** Cards are `w-72` (288 px); a panel well, compact transport, two-segment band toggle and source line fit but are tight. Widening changes the scroller layout.
7. **Playhead step rate under reduced motion.** Code says once per second, UI-SPEC says four times a second (Pitfall 8).
8. **Should `/dashboard/analyze` get the Nyquist axis fix?** It shows uploaded audio (Phase 10 owns uploads); only `/dashboard/compare` is a LISTEN-03 surface today.
9. **Press-before-bytes for the gallery and Bench.** Landing island must do it (F7); the same engine change benefits the others, but their existing tests assume the current behaviour.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | build, Vitest, Playwright | yes | v26.15.0 (CI uses 22; `engines` >= 20.9) | — |
| npm | install/run | yes | 11.21.3 | — |
| Playwright Chromium | e2e, timing, offline filter | yes (cached `chromium-1255`; version vs 1.63 not checked) | — | `npx playwright install` |
| Docker | pinned screenshot baselines | binary present (`/opt/homebrew/bin/docker`, daemon not checked) | — | Regenerate baselines only through the CI `update_snapshots` dispatch, never locally |
| git-lfs | fixtures/explore baselines | yes | — | — |
| Python 3.12 + `requests` + `numpy` | `extract_marrs_excerpts.py`, manifest builders, pytest | **no**: `python3` is 3.9.6 without `requests` or `numpy` | — | Use CI or install 3.12 + `requirements-dev.txt`; owner-run step |
| Network to figshare | ladder extraction | not tested (no download performed) | — | None: owner gate |
| AWS credentials | router redeploy, S3 sync | not needed for the recommended plan | — | — |

**Missing dependencies with no fallback:** none for building `/listen`; the ladder needs the owner's go-ahead plus Python 3.12 deps.
**Missing dependencies with fallback:** Python 3.12 deps (use CI or install).

## Validation Architecture

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 5.0.3 (jsdom) for unit; Playwright 1.63.0 for e2e (`--project=e2e`), plus Docker-pinned `visual`, `fixtures-shots`, `explore-shots` projects; pytest for Python |
| Config file | `dashboard-next/vitest.config.ts` (`tests/unit/**/*.test.ts(x)`), `dashboard-next/playwright.config.ts` |
| Quick run command | `cd dashboard-next && npx vitest run tests/unit/<file>` (under 30 s) |
| Full suite command | `cd dashboard-next && npm test && npm run lint && npm run typecheck` ; e2e: `npx playwright test --project=e2e tests/e2e/listen-*.spec.ts` (webServer runs `npm run build && npm run start -p 3100`, minutes) ; Python: `pytest` from repo root |

### Phase Requirements to Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| LISTEN-01 | Play ready under 2 s, sound under 5 s, no context before press, API never awaited | e2e | `npx playwright test --project=e2e listen-timing.spec.ts` | Wave 0 |
| LISTEN-02 | Five facts on every surface; `SourceLine` pure | unit + e2e | `npx vitest run tests/unit/source-line.test.tsx`; `listen-sources.spec.ts` | Wave 0 |
| LISTEN-03 | Axis equals clip Nyquist; playhead moves with position | unit + e2e | `npx vitest run tests/unit/spectrogram.test.tsx` (exists); `listen-layout.spec.ts` | partial |
| LISTEN-04 | Band table is the only edge source in `features`; formatting; engine graph; offline guard-band gate | unit + e2e | `band-table.test.ts`, `band-range-format.test.ts`, `audio-engine-bands.test.ts`; `band-filter-offline.spec.ts` | Wave 0 |
| LISTEN-05 | Gains over 3 and 4 clips (all <= 0, quietest 0.0), neighbour-only crossfade, disclosure text computed | unit | `level-match.test.ts`, `crossfade-three.test.ts` | Wave 0 |
| LISTEN-06 | Ladder copy bans, definitions from data, one audible rung, position kept | unit + e2e | `ladder-copy.test.ts`; `listen-ladder.spec.ts` | Wave 0 |
| LISTEN-07 | `diffClips` for same minute, same day other hour, two countries, mixed datasets, missing coordinates | unit | `confounds.test.ts` | Wave 0 |
| LISTEN-08 | Status word only inside a reference cluster; no `MODEL READING` on Phase 7 surfaces | unit + e2e | `listen-copy.test.ts`; `explore-bench.spec.ts` (extend) | partial |
| LISTEN-09 | No Web Audio: native player, no bands/crossfader/switch, nothing autoplays | e2e | `listen-no-webaudio.spec.ts` | Wave 0 |
| A11Y-02 | Every row of the keyboard table, keyboard only | e2e | `listen-keyboard.spec.ts`; extend `explore-keyboard.spec.ts` | Wave 0 |
| Cross | Region notes: id mapping complete, every cite resolves, no snippet-only refs, copy-claims ALLOW entries not stale | unit | `region-sources.test.ts` + `copy-claims.test.ts` | Wave 0 |
| Cross | Ladder pipeline: manifest valid, hashes, flags honoured by gallery/compare builders | pytest | `pytest scripts/tests/test_audio_manifest.py scripts/tests/test_build_gallery_manifest.py`; `python scripts/validate_audio_manifest.py` | partial |

### Sampling Rate
- **Per task commit:** the one or two Vitest files the task touched (quick run).
- **Per wave merge:** `npm test`, `npm run lint`, `npm run typecheck`, both fence scripts, `node ../scripts/check-citations.mjs --check-md`, and `pytest` when Python files changed.
- **Phase gate:** full unit suite, `npx playwright test --project=e2e`, then the CI visual dispatch for baselines; `/gsd-verify-work` after.

### Wave 0 Gaps
- [ ] New unit files: `band-table.test.ts`, `band-range-format.test.ts`, `audio-engine-bands.test.ts` (fake context needs `createBiquadFilter`), `level-match.test.ts`, `crossfade-three.test.ts`, `confounds.test.ts`, `ladder-copy.test.ts`, `listen-copy.test.ts`, `listen-type-scale.test.ts`, `listen-url.test.ts`, `region-sources.test.ts`, `source-line.test.tsx`
- [ ] New e2e files: `listen-timing`, `listen-sources`, `listen-compare`, `listen-ladder`, `listen-bands`, `listen-no-webaudio`, `listen-keyboard`, `listen-layout`, `listen-targets`, `listen-a11y`, `listen-url`, `band-filter-offline`
- [ ] A shared e2e helper that installs the `AudioContext` recorder, the Web-Audio remover and the CDP throttle (`tests/e2e/support/audio.ts`)
- [ ] A new Docker-pinned screenshot project for `/listen` following the `explore-shots` pattern: its own `testMatch`, `snapshotPathTemplate`, `reducedMotion: 'reduce'`, `maxDiffPixelRatio: 0.001`, a `testIgnore` entry in the `e2e` project, a CI "Update listen snapshots" dispatch step, a `.gitattributes` LFS line, and a config unit test like `explore-shots-config.test.ts`. Baselines are never generated locally.
- [ ] Updates to existing tests that the plan must change on purpose (F3, F8, F9, F10): `ambient-removed.spec.ts`, `legacy-isolation.spec.ts`, `gallery.spec.ts`, `compare-deck.test.tsx:426-430`, `composition-parts.test.tsx:26-27` (`INSTRUMENT_HREFS` Listen), `explore-nav.spec.ts:19`, `conditional-shell.test.tsx` (add `/listen`), `tests/unit/support/clips.ts`, `scripts/tests/test_build_gallery_manifest.py:57`, `legacy-baselines.test.ts` hashes
- [ ] `ConditionalShell`: add `/listen` and `/listen/*` to the immersive routes (`ConditionalShell.tsx:18`)

Gate that cannot be automated: actual audio output. Band filtering is asserted offline on a real excerpt; audible checks (play, band switch, A/B/C, crossfade on a phone, a tablet and Safari) are a manual step the UI-SPEC already lists.

## Security Domain

### Applicable ASVS Categories (level 1)

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | No accounts or sessions |
| V3 Session Management | no | — |
| V4 Access Control | no | Public read-only content |
| V5 Input Validation | **yes** | URL parameters (`clip`, `cmp`, `listen`, `rung`, `bands`) parsed by nuqs parsers and validated against the manifest id set; unknown values dropped; echoes through `echoValue` as React text only; clip fetches restricted by `isClipPath` (`/audio/**.wav`, no `..`, no query) |
| V6 Cryptography | no | The contract client already verifies sha256 (existing); nothing new |
| V10 / V14 (config, supply chain) | yes (light) | No new dependency; audio assets hash-verified by `validate_audio_manifest.py`; external links only through `doiUrl`/`safeHttpsUrl` with `rel="noopener noreferrer"` |

### Known Threat Patterns for this stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Reflected content from the query string (notice "No recording with the id “{id}”") | Tampering | `echoValue` truncation + React text node, never `dangerouslySetInnerHTML` |
| Path traversal / foreign origin through a clip URL | Tampering / Info disclosure | `isClipPath` allow-list; clip paths come from the manifest, not the URL |
| `javascript:`/`data:` links from data files | Tampering | `safeHttpsUrl`; DOI links built by `doiUrl` |
| Misattribution or invented species claims (integrity, the product's core value) | Repudiation | Wording rule (attribution, never identification), tests on every string, scoped ALLOW only for the region data file |
| Autoplay or surprise loud audio | — (UX safety) | Nothing starts without a press; attenuation-only matching; context created in the press |
| Presigned S3 URLs on the gallery expire | Availability | Spectrogram and playback read same-origin `/audio/**` paths from the manifest, not the API URL |
| Client error reports leaking URL data | Info disclosure | Existing `/api/client-error/` scrubber unchanged |

## Sources

### Primary (HIGH confidence)
- Repository files read this session with line numbers: `audio-engine.ts`, `useTransport.ts`, `CompareDeck.tsx`, `Crossfader.tsx`, `BandToggle.tsx`, `compare-math.ts`, `Spectrogram.tsx`, `useClipSpectrogram.ts`, `explore/Bench.tsx`, `CompareDialog.tsx`, `useCompareClips.ts`, `recordings.ts`, `url-state.ts`, `lib/audio-manifest.ts`, `tokens.css`, `ConditionalShell.tsx`, `copy-claims.test.ts`, `legacy-baselines.test.ts`, `gallery.spec.ts`, `gallery-parity.spec.ts`, `ambient-removed.spec.ts`, `legacy-isolation.spec.ts`, `visual.spec.ts`, `playwright.config.ts`, `.github/workflows/ci.yml`, `scripts/extract_marrs_excerpts.py`, `build_audio_consumers.py`, `build_gallery_manifest.py`, `validate_audio_manifest.py`, `check-citations.mjs`, `lambdas/preprocessor/tests/test_parity.py` and `test_embedding_fixture.py`, `lambdas/router/handler.py`, `infrastructure/lambda-packages/router.json`, `.gitignore`, `.gitattributes`, `contracts/bucket/v1/sites.json`, `data/audio-manifest.json`.
- api.figshare.com/v2/articles/29958062/files (metadata read only): zip names, byte sizes, file ids.
- api.crossref.org: Lamont 2021, Williams 2022, Williams 2025 preprint, Minier 2023, Simmons 2021 records.
- developer.mozilla.org/en-US/docs/Web/API/BiquadFilterNode/Q: Q in dB for lowpass and highpass.
- Scratchpad measurements: `filt/measure.mjs` (filter design), `filt/time.mjs` (STFT cost) under `/private/tmp/claude-501/s/770013412732/scratchpad/`.

### Secondary (MEDIUM confidence)
- `.planning/research/PHASE-7-SOUND-SOURCES.md` and `PHASE-7-PREP.md` (internal reviews; cited-source reading depths as recorded there).
- `07-UI-SPEC.md` (approved design contract; where it conflicts with code or CONTEXT, findings above).

### Tertiary (LOW confidence)
- Network preset numbers, Safari and Playwright autoplay behaviour, `decodeAudioData` resampling, next/font scoping: all in the Assumptions Log.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — no additions; versions read from `node_modules`.
- Architecture: HIGH — built from the code as it exists; filter design measured on real excerpts.
- Pitfalls: HIGH for F2 to F12 (each backed by a quoted line); MEDIUM for browser-behaviour items in the Assumptions Log.
- Region literature: MEDIUM — inherited review, DOIs spot-checked.

**Research date:** 2026-12-18
**Valid until:** 2027-01-17 (30 days; the code is stable, but a pending Kenya/Maldives rename task, the owner's go-ahead, and any change to `tokens.css` or the audio pipeline invalidate parts)
