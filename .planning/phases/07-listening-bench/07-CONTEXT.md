# Phase 7: Listening Bench - Context

**Gathered:** 2026-12-18
**Status:** Ready for planning

<domain>
## Phase Boundary

Phase 7 delivers the Listening Bench: real, attributed reef recordings that a visitor can hear within seconds of landing, a real spectrogram with a synchronised playhead on every clip, band isolation from one cited band table on every playback surface, a fair A/B/C comparison with matched levels and a disclosure of how levels were matched, the South Sulawesi recovery ladder (degraded, restored under 3 months, restored 32 to 53 months, healthy) with each rung's definition and no implied trajectory, reference labels worded and styled apart from model readings, graceful playback without Web Audio, and full keyboard operation (LISTEN-01 to LISTEN-09, A11Y-02).

Out of scope: analysis results (Phase 9), uploads (Phase 10), time as a dimension and playhead seconds in the URL (Phase 14), the front door and investigations (Phase 15), retiring the legacy `/experience` pages (Phase 17).

</domain>

<decisions>
## Implementation Decisions

### Frequency bands
- Two bands, 50 to 800 Hz and 2 to 7 kHz, backed by Lamont et al. 2021 (Journal of Applied Ecology, doi:10.1111/1365-2664.14089) and Williams et al. 2022 (Ecological Indicators 140, 108986, doi:10.1016/j.ecolind.2022.108986), both studies of South Sulawesi reefs with authors shared with MARRS. Both bands fit under the 8 kHz limit of the reference clips. The 0.8 to 2 kHz gap is the papers' own; playing all bands plays the unfiltered recording. — **Reversibility:** costly — the band table and its citations become a published scientific claim shown on every playback surface and asserted by tests.
- The band table lives in one module in the app, and both papers go into `dashboard-next/src/data/citations.json` (already checked by the citations CI job). It can move into a later contract version without users noticing. — **Reversibility:** costly — every playback surface and the band tests read this one table.
- Bands are named by frequency on screen (the region-specific source notes below replace the single global note) (for example "Low, 50 to 800 Hz" and "High, 2 to 7 kHz"), each with a cited note on what the authors report is usually heard there (fish calls mostly below 800 Hz; invertebrates, mainly snapping shrimp, at 2 to 7 kHz). No species, behaviour or guild name is a band's name; the existing no-species rule and its tests stay as they are. The roadmap's "fish / grazing / snapping shrimp" wording is superseded by this decision; "grazing" is not a band.

### Comparison
- Owner left the A/B/C playback model and the confound display to Claude (see Claude's Discretion).

### Recovery ladder
- The four rungs use four new one-minute excerpts recorded in the same minute at ind_D1, ind_N1, ind_R1 and ind_H1, around noon between 6 and 13 September 2022, taken from the MARRS archive and served beside the current excerpts with the same attribution (MARRS, CC BY 4.0, DOI). Downloading them needs the owner's go-ahead at execution time, naming the files, source and size. The rungs remain four different places up to about 1,060 m apart, so the wording must not suggest one reef recovering over time. — **Reversibility:** costly — new public audio assets with attribution, consumed by the audio manifest builder and asserted by tests.
- Owner left the ladder's playback layout to Claude (see Claude's Discretion).
- Ladder minute and length (owner left the pick to Claude, 2026-12-18): 7 September 2022 at 12:00, the minute the committed `ind_N1` excerpt is from, so `ind_N1` is reused and three new excerpts are needed (ind_D1, ind_R1, ind_H1, if each has a recording at that minute; otherwise the nearest noon minute in 6 to 13 September that all four share). Every rung is cut to the same 30 s window at the same offset as the committed excerpts (30 s, offset 15 s), keeping the equal-length rule. This refines the earlier "one-minute excerpts" wording. — **Reversibility:** costly — new public audio assets.

### Landing gallery
- The legacy landing gallery keeps inline playback, and each card gains a real spectrogram with a playhead, its source line (dataset, site, recording time, DOI, licence) and the band toggles, so LISTEN-03 and LISTEN-04 hold on that surface too (owner, 2026-12-18; UI-SPEC OQ-1). — **Reversibility:** costly — changes a tested legacy page and regenerates its screenshot baselines.

### Region sound sources (owner request, 2026-12-18)
- Instead of one global note per band, each site shows the sound sources that published studies report for reefs in its region (for example South Sulawesi, Great Barrier Reef, Florida Keys), by band, with citations. The wording is always attribution from the literature, never identification: "In published studies of reefs in this region, sound in this band has been attributed to …", with the line "The recording itself cannot show which animal made a sound." Species and group names are allowed in these cited notes; this is a deliberate, scoped exception to `tests/unit/copy-claims.test.ts` (ALLOW entries scoped to the region-sources data file only: the test keys entries by file and phrase, so there is one entry per banned phrase that file uses), not a loosening of the ban elsewhere. The literature review is in `.planning/research/PHASE-7-SOUND-SOURCES.md`; only sources the researchers actually read are used. — **Reversibility:** costly — published scientific claims on every playback surface, guarded by tests.

### Front door
- A new `/listen` route hosts the Bench: a featured clip, the A/B/C comparison and the recovery ladder, with its state in readable URL parameters like `/explore`. The instrument header's "Listen" points to `/listen`. The landing page `/` gets a real clip that is ready to play without waiting for the API and links to `/listen`. The legacy `/experience` pages stay working until Phase 17 retires them. — **Reversibility:** one-way — `/listen` and its URL parameters become a public, shareable contract.

### Decided autonomously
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

</decisions>

<code_context>
## Existing Code Insights

### Reusable Assets
- `dashboard-next/src/features/instrument/`: `Spectrogram`, `Transport`, `Waveform`, `WindowStrip`, `BandToggle` (multi-select, disables bands above the recording's top frequency, never allows an empty selection), `BandSection`, `CompareRow`, `CompareDeck`, `Crossfader`, `ClipCard`, `RLabel`, `ProvenanceChip`, `WhyPanel`, `AttributionFooter`, `ColourBar`, `audio-engine.ts` (`isAudioSupported`, `equalPowerGains`, `createAudioEngine`), `compare-math.ts`, `dsp/` (`stft`, `spec`, `levels`, `wav`, `colormap`), `useTransport`, `useClipSpectrogram`, `playhead-clock.ts`.
- `dashboard-next/src/features/explore/Bench.tsx` and `CompareDialog.tsx`: the Phase 6 Bench and compare window with per-clip attribution (dataset, licence, DOI).
- Real excerpts in `dashboard-next/public/audio/marrs/` (for example `ind_D1_20220830_120000.wav`, `ind_N1_20220907_120000.wav`), described in `public/audio/ATTRIBUTION.md` and built by `scripts/build_audio_consumers.py`.
- Citations in `dashboard-next/src/data/citations.json`, read by `scripts/build_contract.py` and `scripts/build_audio_consumers.py` and checked in CI.
- Same-day noon clips for the ladder sites from the retraining trial sit in `data/marrs/retrain-trial/work/audio/` (git-ignored), but none share a minute across all four sites.

### Established Patterns
- New code lives in `src/features/*` and may not import `src/components` (ESLint and `scripts/check-feature-fence.mjs`); only `features/contract` reaches the contract CDN.
- View state in readable URL parameters through nuqs 2.10.3 (`features/explore/url-state.ts`).
- One fixed spectrogram scale for every well: -120 to -50 dB re full scale, labelled uncalibrated, magma colours (Phase 4).
- `tests/unit/copy-claims.test.ts` bans species and behaviour names as claims ("snapping shrimp", "parrotfish" and others); band notes must cite their source and stay out of band names.
- Docker-pinned screenshot baselines per project (`visual`, `fixtures-shots`, `explore-shots`); a change to a legacy page such as the landing page regenerates legacy baselines.

### Integration Points
- `dashboard-next/src/features/instrument/InstrumentHeader.tsx` `INSTRUMENT_HREFS.Listen` (now `/experience/`) changes to `/listen/`. The legacy Navbar is unchanged (owner decision 2026-12-17: no legacy navigation change until Phase 15 or 17).
- `dashboard-next/src/app/page.tsx` (landing) for the play-ready featured clip; `src/app/listen/` for the new route.
- `features/explore/Bench.tsx` gains the band toggles so every playback surface has band isolation (LISTEN-04).

</code_context>

<specifics>
## Specific Ideas

- Prepared facts and suggestions: `.planning/research/PHASE-7-PREP.md` (requirement-by-requirement status, the same-minute ladder finding, the band sources).
- Known gaps to close: `/experience` demo and compare pages show no DOI or licence; `/dashboard/compare` draws its frequency axis past 8 kHz on 16 kHz audio; the three existing band tables disagree and none is cited; C in the compare deck is drawn but never played; the Bench header shows the status word without saying whose label it is; no browser test removes Web Audio.
- A Phase 6 UAT note (2026-12-17): when contract data cannot be verified because the page is not in a secure context, the message says "Check your connection", which misleads. Worth fixing where the Bench reuses that message.

</specifics>

<deferred>
## Deferred Ideas

- Pan and zoom in the By sound view: owner undecided (Phase 6 UAT test 5).
- Parrotfish feeding sounds reported at 2 to 6 kHz (Tricas and Boyle 2014, not read in full) lie inside the high band, so no filter could separate them; not a band of its own.

</deferred>
