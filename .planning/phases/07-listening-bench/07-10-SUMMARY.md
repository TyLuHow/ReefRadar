---
phase: 07-listening-bench
plan: 10
subsystem: ui
tags: [bands, band-controls, spectrogram-overlay, region-notes, native-audio, playwright, vitest]
status: complete

requires:
  - phase: 07-listening-bench
    provides: BAND_TABLE, BandId, bandEdgesForSelection (07-01); RegionNotes, regionIdForSite, REGION_SOURCES, CANNOT_SHOW_LINE (07-03); citations lamont2021 and williams2022 (07-05); useListenUrl and ListenFeatured with the bands key (07-23); NativeAudioFallback and NO_WEB_AUDIO_NOTE (07-22)
provides:
  - BandControls (BandToggle over BAND_TABLE with the playing line, citation line, notes disclosure with gap sentence, one-band level note and the last-band announcement), plus playingLine, bandName, bandGapSentence and the string constants
  - BandToggle formatBandRange Hz branch, optional help slot and "Low, 50 to 800 Hz" accessible names (fixtures strings and baselines unchanged)
  - Spectrogram playingBand overlay (data-playing-range layers, DIMMED_CAPTION, playingRangeCover)
  - RegionNotes band sub-headings that name their frequencies
  - the /listen featured player wired to BandControls, hairlines and the overlay, with the native-player fallback and its one line
  - instrument barrel exports for BandControls, RegionNotes, regionIdForSite, REGION_SOURCES, RegionId and NativeAudioFallback (mixGainsN and useNowPlaying were already exported)
affects: [07-11, 07-13, 07-15, 07-17, 07-20, 07-21]

actuals:
  tokens: 11600
  tasks: 2
  commits: 3
plan_head_before: 856b3b382409d6c3196f60b98359ce1fcacb9940
plan_head_after: 94bbe4602ded1d17a45b31ff75517ebe0a0984e4
commits: 3

tech-stack:
  added: []
  patterns:
    - "New lines on a shared control are opt-in through a wrapper: BandToggle only gained a help slot, BandControls adds every other line, so the Phase 4 fixtures page keeps its text and baselines"
    - "A refused press is detected on the wrapper in the capture phase (the group reports the same selection back), and the component ignores a selection equal to the current one"
    - "The overlay is two absolutely positioned well layers with percentage heights over the linear axis, clipped, between the canvas and the hairlines; the canvas and its pixels are never touched"
    - "Text lines under a control on the dark band sit in the same light box the notices use, so links keep contrast"

key-files:
  created:
    - dashboard-next/src/features/instrument/BandControls.tsx
    - dashboard-next/tests/unit/band-range-format.test.ts
    - dashboard-next/tests/unit/band-controls.test.tsx
    - dashboard-next/tests/unit/spectrogram-overlay.test.tsx
  modified:
    - dashboard-next/src/features/instrument/BandToggle.tsx
    - dashboard-next/src/features/instrument/Spectrogram.tsx
    - dashboard-next/src/features/instrument/RegionNotes.tsx
    - dashboard-next/src/features/instrument/index.ts
    - dashboard-next/src/features/listen/FeaturedPlayer.tsx
    - dashboard-next/tests/e2e/listen-bands.spec.ts
    - dashboard-next/tests/e2e/explore-inspector.spec.ts
    - dashboard-next/tests/unit/region-notes.test.tsx

key-decisions:
  - "The accessible name 'Low, 50 to 800 Hz' comes from an aria-label on each segment, not a hidden comma: a visually hidden span inside the stacked segment text is read as 'Low , 50 to 800 Hz' (measured in Chromium), so a name cannot be built from the DOM text. The label also carries the disabled reason, so the fixtures' disabled band still says why"
  - "The citation links keep the line's text exactly 'Bands from Lamont et al. 2021 and Williams et al. 2022.' and put 'opens in a new tab' in each link's aria-label, so the visible text and the line the plan quotes match"
  - "The disclosure summary reads 'What published studies report in each band' (the plan), not the older UI-SPEC string 'What the authors report in each band'"
  - "On the dark band the citation line, disclosure and level note sit in one bg-ground box (like the notices and error states there); the playing line is the toggle's own help text in the toggle's tone"
  - "Without Web Audio the featured player drops BandControls, the hairlines and the overlay together, and the note replaces them; the native element's label is 'Play' as the plan says"
  - "Spectrogram band labels and chips keep their shipped placement (right, mid-band). The UI-SPEC's 'left, at the upper edge' placement was not changed here: no task in this plan names it, and fixtures baselines depend on it"

patterns-established:
  - "data-testid band-controls, band-playing-line, band-citation, band-notes, band-gap, band-level-note and data-live-region=band-refusal mark the pieces for specs"
  - "data-playing-range=below|above marks the two covered ranges inside [data-playing-range-layers]"

requirements-completed: [LISTEN-04, LISTEN-03, LISTEN-09]

coverage:
  - id: D1
    description: "Band ranges print in the right units: 'Low, 50 to 800 Hz', 'High, 2 to 7 kHz', the gap '800 Hz to 2 kHz', and the Phase 4 form '0 to 2.7 kHz' is unchanged; no range reads '0.1 to 0.8 kHz'"
    requirement: LISTEN-04
    verification:
      - kind: unit
        ref: "dashboard-next/tests/unit/band-range-format.test.ts"
        status: pass
      - kind: unit
        ref: "dashboard-next/tests/unit/band-toggle.test.tsx"
        status: pass
    human_judgment: false
  - id: D2
    description: "Under the band group a polite line says what is playing (whole recording, Low only, High only), computed from BAND_TABLE, with the citation line linking each study to its DOI"
    requirement: LISTEN-04
    verification:
      - kind: unit
        ref: "dashboard-next/tests/unit/band-controls.test.tsx#BandControls: the playing line"
        status: pass
      - kind: unit
        ref: "dashboard-next/tests/unit/band-controls.test.tsx#BandControls: the citation line"
        status: pass
      - kind: e2e
        ref: "dashboard-next/tests/e2e/listen-bands.spec.ts#listen: the playing line says what is playing, the overlay dims the rest, the last band cannot be turned off, and the notes name the region"
        status: pass
    human_judgment: false
  - id: D3
    description: "The disclosure 'What published studies report in each band' holds one RegionNotes block per distinct region, the computed gap sentence and the cannot-show line; the one-band level note appears only on a level-matched surface with one band"
    requirement: LISTEN-04
    verification:
      - kind: unit
        ref: "dashboard-next/tests/unit/band-controls.test.tsx#BandControls: the notes disclosure"
        status: pass
      - kind: unit
        ref: "dashboard-next/tests/unit/band-controls.test.tsx#BandControls: the band level note"
        status: pass
      - kind: e2e
        ref: "dashboard-next/tests/e2e/listen-bands.spec.ts#listen: the playing line says what is playing, the overlay dims the rest, the last band cannot be turned off, and the notes name the region"
        status: pass
    human_judgment: false
  - id: D4
    description: "At least one band stays on: pressing the only pressed band (pointer or Space) keeps it pressed, reports no change and the live region says 'At least one band stays on.'"
    requirement: LISTEN-04
    verification:
      - kind: unit
        ref: "dashboard-next/tests/unit/band-controls.test.tsx#BandControls: at least one band stays on"
        status: pass
      - kind: e2e
        ref: "dashboard-next/tests/e2e/listen-bands.spec.ts#listen: the playing line says what is playing, the overlay dims the rest, the last band cannot be turned off, and the notes name the region"
        status: pass
    human_judgment: false
  - id: D5
    description: "With one band selected the spectrogram covers the frequencies not playing with well layers at 55% opacity, clipped, the caption adds 'Dimmed frequencies are not playing.', hairlines at 50, 800, 2000 and 7000 Hz, none at or above the Nyquist; the canvas draws identically"
    requirement: LISTEN-03
    verification:
      - kind: unit
        ref: "dashboard-next/tests/unit/spectrogram-overlay.test.tsx"
        status: pass
      - kind: e2e
        ref: "dashboard-next/tests/e2e/listen-bands.spec.ts#listen: the playing line says what is playing, the overlay dims the rest, the last band cannot be turned off, and the notes name the region"
        status: pass
    human_judgment: false
  - id: D6
    description: "Without Web Audio the featured player shows a native audio element (preload none, the committed clip) with the spectrogram drawn, no band controls, no overlay and the one explanatory line; nothing plays by itself"
    requirement: LISTEN-09
    verification:
      - kind: e2e
        ref: "dashboard-next/tests/e2e/listen-bands.spec.ts#listen: without Web Audio a native player and one line replace the band controls and the overlay, and the spectrogram still draws"
        status: pass
    human_judgment: false
  - id: D7
    description: "The Phase 4 fixtures BandToggle keeps its default help line and look"
    requirement: LISTEN-04
    verification:
      - kind: e2e
        ref: "dashboard-next/tests/e2e/fixtures-transport.spec.ts#BandToggle on the real recording range"
        status: pass
    human_judgment: false
  - id: D8
    description: "How the new lines, the light box on the dark band and the dimmed range look at 1440, 1024, 768 and 390 px, and what a band alone sounds like"
    requirement: LISTEN-03
    verification: []
    human_judgment: true
    rationale: "Docker-pinned visual baselines are never generated locally (the /listen baselines change on purpose and are compared in CI by 07-20), axe cannot read canvas pixels, and headless Chromium has no listener (UI-SPEC manual review, Audio output)"

duration: about 50 min
completed: 2026-12-22
---

# Phase 7 Plan 10: Band controls, playing-range overlay and no-Web-Audio player Summary

**/listen now says in words and shows on the spectrogram which frequencies are playing: bands read "Low, 50 to 800 Hz" and "High, 2 to 7 kHz", a polite line names what is heard, a cited line links Lamont et al. 2021 and Williams et al. 2022, a disclosure holds the region's reported sound sources and the 800 Hz to 2 kHz gap, the rest of the spectrum is dimmed at 55% opacity above an untouched canvas, the last band cannot be turned off, and a browser with no Web Audio gets a native player and one honest line.**

## Performance

- **Duration:** about 50 min
- **Completed:** 2026-12-22
- **Tasks:** 2 (1 tracer, 1 TDD)
- **Files:** 12 (4 created, 8 modified)

## Accomplishments

- **BandToggle:** `formatBandRange` prints Hz when the high edge is under 1000 ("50 to 800 Hz"), each edge in its own unit when a range starts above 0 and under 1000 ("800 Hz to 2 kHz"), and the existing kHz form otherwise (byte-identical for "0 to 2.7 kHz"). New optional `help` replaces the default help paragraph; the default and every fixtures string are unchanged. Each segment's accessible name is "{label}, {range}".
- **BandControls:** the toggle over `[...BAND_TABLE]` with, in order, the playing line (the toggle's help, `aria-live="polite"`), a status region for the refusal, the citation line ("Bands from Lamont et al. 2021 and Williams et al. 2022.", each name a DOI link through `doiUrl` and `safeHttpsUrl`), a native `<details>` ("What published studies report in each band", 44 px summary) with the gap sentence and one `RegionNotes` per distinct region id, and, on a level-matched surface with one band, the level note. Every number comes from the table; `bandName`, `playingLine` and `bandGapSentence` are exported and tested.
- **Last band stays on:** a click or Space/Enter on the only pressed segment is caught on the wrapper (capture phase); the live region says "At least one band stays on." and clears after 4 s so a second refusal announces again. The group reports the same selection back on a refused press, so BandControls drops a selection equal to the current one.
- **Spectrogram:** optional `playingBand`; two `bg-well` layers at 0.55 opacity (below `lowHz` and above `highHz`, heights in percent of the linear axis, `overflow-clip`, `aria-hidden`) sit after the canvas and before the hairlines, labels, window and playhead. The caption gains "Dimmed frequencies are not playing." only when the overlay is on. `playingRangeCover` and `DIMMED_CAPTION` are exported. Hairlines still come from `bands` and were already filtered to 0 < hz < Nyquist, now asserted for 50, 800, 2000 and 7000 Hz.
- **RegionNotes:** band sub-headings read "Low, 50 to 800 Hz" and "High, 2 to 7 kHz" from `formatBandRange`.
- **FeaturedPlayer:** `BandControls` (tone well, `regionIds` from `regionIdForSite`), `bands` hairlines and `playingBand={bandEdgesForSelection(selected)}`; the selection still comes from the `bands` key (replace, no new history entry). When the transport is `unsupported` it renders `NativeAudioFallback` (label "Play", the hero well ref), drops the controls, hairlines, overlay and scrub, and shows `NO_WEB_AUDIO_NOTE` (`data-testid="listen-no-web-audio"`).
- **Barrel:** `BandControls` and its helpers, `RegionNotes`, `REGION_SOURCES`, `regionIdForSite`, type `RegionId`, `NativeAudioFallback`, `NO_WEB_AUDIO_NOTE`, `DIMMED_CAPTION`, `PLAYING_RANGE_OPACITY`, `playingRangeCover`. `mixGainsN` and `useNowPlaying` were already exported by 07-22 and 07-04.

## Task Commits

1. **Task 1 (tracer): choose Low on /listen, the line says what is playing, the spectrogram dims the rest, the notes name South Sulawesi's sources** - `9c22a49` (feat). Tracer gate in auto mode: the `<verify>` (Vitest files, listen-bands and fixtures-transport) was green end to end before Task 2, so "Tracer verified end-to-end, expanding" applied.
2. **Task 2 RED: failing tests for range headings and the refused last band** - `8fd6580` (test)
3. **Task 2 GREEN: region note headings name their frequencies; a refused last band reports no change** - `94bbe46` (feat)

## TDD Notes (Task 2)

Task 2 carries `tdd="true"`, but its formatting, controls and overlay behaviour already existed from the tracer (Task 1 had to ship them for the end-to-end path). The RED commit holds 42 tests across four files of which three failed on their planned assertions: the two RegionNotes heading tests (still "Low band" and "High band") and the BandControls test that turning off the last band reports no change (the toggle reported the unchanged selection; this was a real defect in Task 1's code that the test exposed). The other 39 passed on arrival and pin the Task 1 behaviour. The `tdd-red-evidence` classifier was not run (plan is `type: execute`, `workflow.tdd_mode` is off). GREEN is 59 of 59 in the five listed files.

## Verification

- `npm test`: 123 files, 2230 tests pass. `npm run typecheck` clean. `npm run lint`: 0 errors (19 pre-existing warnings, none in this plan's files). `node scripts/check-feature-fence.mjs` OK.
- Playwright (scratchpad config, `--workers=1`): `listen-bands` (3), `fixtures-transport` (full file), `explore-inspector` (8), `bench-fallback`, `listen-url` (7), `listen-featured`, `listen-playback`, `listen-type-scale`, `a11y` and `fixtures-compare` pass on the final code.
- Acceptance: `grep -c playingBand Spectrogram.tsx` is 6 (needs at least 1); `band-toggle.test.tsx` passes unchanged and `fixtures-transport.spec.ts` passes unchanged ('0 to 2.7 kHz' and the fixtures help line hold).
- Not run locally: the Docker-pinned visual baselines (compared in CI by 07-20). The /listen featured block now draws two hairlines pairs, labels, the band lines and the disclosure, so those baselines change on purpose.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The accessible name is an aria-label, not a hidden ", " after the label**
- **Found during:** Task 1
- **Issue:** the plan asks for a visually hidden ", " after each segment's label. In the stacked segment (`flex-col`) Chromium reads the hidden span as a separate word: the name came out "Low , 50 to 800 Hz", which `getByRole('button', { name: 'Low, 50 to 800 Hz' })` and a screen reader do not match.
- **Fix:** `aria-label="{label}, {range}"` on each `ToggleGroupItem` (with the disabled reason appended, `". {reason}"`, when there is one). Same names, built from data.
- **Files modified:** BandToggle.tsx
- **Commit:** 9c22a49

**2. [Rule 1 - Bug] A refused press reported the unchanged selection**
- **Found during:** Task 2 RED
- **Issue:** react-aria's `disallowEmptySelection` calls `onSelectionChange` with the same one-band set when the only pressed band is pressed, so BandControls told the caller "High" again (harmless for the URL setter, wrong for "refused" and for any caller that pushes history).
- **Fix:** BandControls ignores a selection equal to the current one. Unit test `refuses to turn off the last band ... nothing is reported`.
- **Files modified:** BandControls.tsx
- **Commit:** 94bbe46

**3. [Rule 3 - Blocking] Existing tests that assert the old region sub-headings changed on purpose**
- **Found during:** Task 2
- **Issue:** the plan lists `region-notes.test.tsx` as "still passes", but its two heading tests asserted "Low band" and "High band", which the plan's own RegionNotes change replaces; `tests/e2e/explore-inspector.spec.ts` (07-03) asserted the same through `/band$/`.
- **Fix:** both now assert "Low, 50 to 800 Hz" and "High, 2 to 7 kHz" (computed from `formatBandRange` in the unit test), with no closing parenthesis after Hz.
- **Files modified:** tests/unit/region-notes.test.tsx, tests/e2e/explore-inspector.spec.ts
- **Commit:** 8fd6580, 94bbe46

**4. [Plan interpretation] Citation link text and the disclosure title**
- The citation line must read exactly "Bands from Lamont et al. 2021 and Williams et al. 2022.", so the "(opens in a new tab)" notice that RegionNotes puts in hidden text is in each link's `aria-label` here. The disclosure summary is the plan's "What published studies report in each band" (UI-SPEC's older string differs).

**5. [Rule 2 - Missing critical] The text lines on the dark band sit in a light box**
- The featured section is on the `band` surface. Links in `text-accent` and `text-muted` lines would lose contrast there, so citation line, disclosure and level note are wrapped in `bg-ground p-3 text-ink` (the notice treatment already used on that surface) when `tone="well"`.

**6. [Addition] A no-Web-Audio spec for the featured player**
- The plan's e2e list does not name one; `listen-bands.spec.ts` gained a test that removes Web Audio and asserts the native element, the note, the absent controls, overlay and hairlines, and that nothing plays by itself.

**Total deviations:** 6 (1 bug, 1 missing-critical, 2 blocking, 2 interpretation or addition). **Impact:** none on scope; the visible differences are the accessible-name mechanism and the light box.

## Deferred Issues

- The UI-SPEC places the spectrogram's band labels "inside each band at its upper edge, at the left"; the shipped `Spectrogram` draws them at the right, at mid-band. This plan reuses the shipped labels (Phase 4 fixtures baselines depend on them) and changes nothing there. If the owner wants the UI-SPEC placement, it is a separate edit with new baselines.
- `BandControls` takes `levelMatched` and `regionIds` for the compare deck and the ladder; those surfaces (07-13, 07-15, 07-17) have not adopted it yet, so the level note and the multi-region disclosure are covered by unit tests only.
- axe cannot read canvas pixels; the dimmed range is described by the caption and the playing line, and full text summaries of spectrograms are Phase 16 (the plan's backstop truth).

## Known Stubs

None.

## Threat Flags

None. T-07-23 is mitigated (every number in the lines is computed from `BAND_TABLE`; the level note says one band alone is quieter; nothing re-runs level matching per band). T-07-24 is mitigated (DOI hrefs through `doiUrl` and `safeHttpsUrl`, `rel="noopener noreferrer"`, asserted in `band-controls.test.tsx`). The prohibition (band energy never identifies an animal) holds: band names are frequencies and every region block keeps its attribution lead and the cannot-show line (asserted).

## Next Phase Readiness

Ready for the next plan. The compare deck, ladder and landing island can drop `BandControls` in with `levelMatched` and their clips' region ids; the barrel exports everything they need.

## Self-Check: PASSED

- Files found: BandControls.tsx, band-range-format.test.ts, band-controls.test.tsx, spectrogram-overlay.test.tsx.
- Commits `9c22a49`, `8fd6580`, `94bbe46` are ancestors of HEAD; `git rev-list --count` from the ledger base is 3.
