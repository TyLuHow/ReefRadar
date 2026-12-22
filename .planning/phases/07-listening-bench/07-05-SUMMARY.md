---
phase: 07-listening-bench
plan: 05
subsystem: ui
tags: [web-audio, offline-audio-context, biquad, citations, playwright, vitest]
status: complete

requires:
  - phase: 07-listening-bench
    provides: BAND_TABLE, buildBandGraph (two biquads per edge, lazy graph, snap/setBand), BUTTERWORTH4_Q_DB
provides:
  - measureBandFilter, the offline probe that renders a real excerpt through the production band graph and measures it with the app's STFT
  - band-filter-offline.spec.ts, the guard-band gate (RESEARCH F5) on three real excerpts
  - lamont2021 and williams2022 in the checked citation record, marrs short_name MARRS, regenerated docs/CITATIONS.md
  - band-table.test.ts (the one-table, cited, no-species guard) and audio-engine-bands.test.ts (graph shape, Q values, ramps)
affects: [07-06, 07-08, 07-11, 07-25, 07-26]

actuals:
  tokens: 11600
  tasks: 3
  commits: 5
plan_head_before: a0e019f13d11dbae6aaf8f2365f85e4c00529ab6
plan_head_after: e7c658487c91a86e9dbbd5aafe24ad85f5c0569a
commits: 5

tech-stack:
  added: []
  patterns:
    - "Production graph builder run unchanged in an OfflineAudioContext, measured with the app's own frameMagnitudes (8192-point window for 5.9 Hz bins)"
    - "E2E-only window hook reached through a dynamic import behind the inlined NEXT_PUBLIC_E2E_HOOKS flag, so a build without the flag drops the module"
    - "Fake-context recording of connections, so 'what sits between the bus and the destination' is read off the graph"

key-files:
  created:
    - dashboard-next/src/features/instrument/band-filter-probe.ts
    - dashboard-next/tests/e2e/band-filter-offline.spec.ts
    - dashboard-next/tests/unit/band-table.test.ts
    - dashboard-next/tests/unit/audio-engine-bands.test.ts
  modified:
    - dashboard-next/src/features/listen/ListenPage.tsx
    - dashboard-next/src/data/citations.json
    - dashboard-next/src/lib/citations.ts
    - scripts/check-citations.mjs
    - docs/CITATIONS.md

key-decisions:
  - "The gate is the RESEARCH F5 guard-band version: guard regions at least 24 dB down, in-band no worse than -3 dB, never 'everything outside the band'"
  - "The probe applies the band with graph.snap, the engine's own path for a first filtered play, because setBand would leak 50 to 75 ms of unfiltered audio into an offline render that starts at once"
  - "The probe loads clips through loadClip (the app's own loader, on the fetch allowlist) instead of adding a new fetch call site"
  - "Citation authors are written as initials plus surname (T. A. C. Lamont), exactly the information in the review's reference list, so no given name is invented and the BibTeX key still takes the surname"
  - "Lamont et al. is cited as 2021 (Crossref issued date, 2021-12-07); the volume year 2022 is recorded in the verification_note"

patterns-established:
  - "The one-table scan covers src/features/{listen,explore,instrument,fixtures}, src/components/gallery and src/app; fixtures analysis bands are named in an allow-list with reasons; 07-26 widens it"

requirements-completed: [LISTEN-04]

duration: 6 min
completed: 2026-12-22
---

# Phase 7 Plan 05: Band filter proof and the two band papers Summary

**The production Low (50 to 800 Hz) and High (2 to 7 kHz) band filters are proven on three real recordings in an OfflineAudioContext to keep their band (at most 0.7 dB lost) and remove 27 to 44 dB from the guard regions more than an octave outside each edge; lamont2021 and williams2022 now sit in the checked, rendered citation record behind a one-table test.**

## Performance

- **Duration:** about 6 min of agent time (most of it the production build for the browser run)
- **Completed:** 2026-12-22T02:38Z
- **Tasks:** 3 (1 tracer, 2 TDD-flagged)
- **Files:** 9 touched (4 created, 5 modified)

## Accomplishments

- `measureBandFilter(urlPath, bandId)` renders the excerpt twice from one decoded 48 kHz buffer (source straight to destination; source through a bus and `buildBandGraph`), then sums squared STFT magnitudes per region with the app's `frameMagnitudes` and returns `{ inBandDropDb, guardDropsDb, bypassIdentical }`. `ListenPage` attaches it to `window.__reefBandFilterProbe` only when `NEXT_PUBLIC_E2E_HOOKS` is `'1'`, through a dynamic import.
- `band-filter-offline.spec.ts` passes for `ind_H1_20220830_120000`, `ind_D1_20220830_120000` and `ind_N1_20220907_120000` (paths read from the audio manifest), both bands, plus the both-bands case, which is sample-for-sample identical to the source.
- `lamont2021` (Journal of Applied Ecology, 10.1111/1365-2664.14089) and `williams2022` (Ecological Indicators 140, 108986, 10.1016/j.ecolind.2022.108986), both CC BY 4.0, are in `citations.json` with `verified_from` the Crossref URL; `marrs` gains `short_name: "MARRS"` and `CitationRecord.short_name?` exists. `EXPECTED_IDS` is extended and `docs/CITATIONS.md` regenerated. No network call was made; titles and authors come from `PHASE-7-SOUND-SOURCES.md` references 1 and 2, dates, volume and licence from RESEARCH F13.
- `band-table.test.ts` pins BAND_TABLE (edges, order, labels, citation ids), that both citations resolve with DOI and licence, that no id, label or formatted range carries a banned phrase or fish, shrimp, grazing, invertebrate or chorus, that no band reaches 8 kHz, that no file outside band-table.ts defines an edge (fixtures analysis bands allow-listed with reasons), that /listen imports neither legacy band-label component, and that the probe is flag-gated and never statically imported.
- `audio-engine-bands.test.ts` (8 tests, fake context with `createBiquadFilter` and recorded connections) pins the both-bands path, the 2 highpass plus 2 lowpass series with `BUTTERWORTH4_Q_DB`, the 0.015 s ramps and the exact pins, a band remembered before the first play, per-clip gains, and dispose.

## Measured guard-band gate (dB change in power, filtered against unfiltered, 48 kHz render)

| Excerpt | Band | In band | Guard: below 25 Hz | Guard: 1600 to 8000 Hz | Guard: below 1000 Hz |
|---------|------|---------|--------------------|------------------------|----------------------|
| ind_H1_20220830_120000 | Low | -0.15 | -26.96 | -42.70 | n/a |
| ind_H1_20220830_120000 | High | -0.53 | n/a | n/a | -39.02 |
| ind_D1_20220830_120000 | Low | -0.08 | -27.36 | -40.70 | n/a |
| ind_D1_20220830_120000 | High | -0.50 | n/a | n/a | -39.32 |
| ind_N1_20220907_120000 | Low | -0.18 | -26.94 | -38.53 | n/a |
| ind_N1_20220907_120000 | High | -0.65 | n/a | n/a | -44.20 |

Gate: every guard at or below -24 dB, every in-band figure at or above -3 dB. Both-bands renders are bit-identical to the source on all three excerpts. The tightest margin is the Low band's below-25 Hz guard (about 3 dB over the gate), as expected for a region only one octave of 24 dB per octave below the edge.

## Task Commits

1. **Task 1 (tracer): offline guard-band gate on the production band graph** - `2765456` (feat)
2. **Task 2 RED: failing one-table band guard** - `db8619f` (test)
3. **Task 2 GREEN: the two band papers in the checked citation record** - `efd0da6` (feat)
4. **Task 3: engine band graph pinned with a fake context** - `3369939` (test)
5. **Fix: probe loads clips through the clip loader** - `e7c6584` (fix)

## Verification

Tracer feedback gate (auto mode): the tracer's `<verify>` (typecheck plus the Playwright spec) passed end to end, and passed again at the end of the plan, so `⚡ Tracer verified end-to-end — expanding` applied before Task 2.

- `npm run typecheck` clean; `npm run lint` 0 errors (19 warnings, none in this plan's files); `npm test` 113 files, 2076 tests pass.
- `node scripts/check-citations.mjs --check-md` OK; `--scope all` OK (804 files).
- `band-filter-offline.spec.ts` 9 of 9 and `listen-bands.spec.ts` 1 of 1 pass through the scratchpad Playwright config (port 3177, local Chromium 1255, production build with `NEXT_PUBLIC_E2E_HOOKS=1`); the repo's own config needs a Chromium build that is not installed on this Mac.
- Acceptance greps: `NEXT_PUBLIC_E2E_HOOKS` in ListenPage.tsx 2 (>= 1); `lamont2021` in citations.json 2 (>= 1); `williams2022` in check-citations.mjs 1 (>= 1); the Lamont DOI in docs/CITATIONS.md 4 (>= 1); `short_name` in citations.json 1 (>= 1).
- Sensitivity check: mutating the engine's time constant and Q value (then restoring the file) made 4 of the 8 engine-band tests fail.

## TDD note

Task 2 followed RED then GREEN: `db8619f` failed on the four citation assertions (unknown id `lamont2021`, missing `short_name`, DOI absent from CITATIONS.md); `efd0da6` made them pass. Task 3 tests characterise the 07-01 engine, which already satisfied them, so there is no RED commit for it (the plan said to fix the engine only if a test exposed a defect; none did).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] The offline gate measures at 8192 points, not the 1024-point spectrogram window**
- **Found during:** Task 1
- **Issue:** at 48 kHz the 1024-point window has 46.9 Hz bins, so "below 25 Hz" is one bin and Hann leakage from the 50 Hz edge would dominate it. `frameMagnitudes` is typed to the 1024 constant.
- **Fix:** the probe calls the app's own `frameMagnitudes` with an 8192-point, hop 4096 spec (5.9 Hz bins), with a documented type cast; `dsp/` is unchanged.
- **Files modified:** dashboard-next/src/features/instrument/band-filter-probe.ts
- **Commit:** 2765456

**2. [Rule 1 - Bug] The band is applied with `graph.snap`, not `setBand`**
- **Found during:** Task 1
- **Issue:** the plan says `setBand(...)` before rendering. In an offline render that starts at time 0 the 15 ms ramp would leak the unfiltered recording for 50 to 75 ms and bias the guard figures.
- **Fix:** `snap(edges)`, which is exactly the engine's path for a first filtered play (nothing sounding yet). The ramp itself is pinned by the unit tests.
- **Commit:** 2765456

**3. [Rule 3 - Blocking] The probe's own `fetch` failed the API fetch fence**
- **Found during:** final verification (`tests/unit/api-client.test.ts`)
- **Issue:** `band-filter-probe.ts` added an unreviewed `fetch(` call site, failing "has every fetch( call site on the reviewed allowlist".
- **Fix:** the probe loads the clip through `loadClip` (the app's own, allow-listed loader), then decodes a copy of the same bytes the app plays. The fence stays as it was.
- **Files modified:** dashboard-next/src/features/instrument/band-filter-probe.ts
- **Commit:** e7c6584

**4. [Rule 2 - Missing critical] Edge scan also covers `src/features/fixtures`, with four named allow-list entries**
- **Found during:** Task 2
- **Issue:** the plan lists the fixtures analysis bands in an allow-list but not the fixtures folder among the scanned ones, and the folder holds more than the two files the plan names: StripPlotSection (literal 0/1/4/8 kHz chart bins), and equal-third demonstration bands in BandToggleSection, SpectrogramSection and CompositionInspector.
- **Fix:** scan the folder and allow-list those four files, each with a reason; a stale or missing entry fails the test.
- **Files modified:** dashboard-next/tests/unit/band-table.test.ts
- **Commit:** db8619f

**5. [Rule 2 - Missing critical] Probe guard test for T-07-13**
- **Found during:** Task 2
- **Issue:** the plan marks the prohibition "probe only in E2E builds" as verified by test, but names no test.
- **Fix:** band-table.test.ts asserts the window assignment sits behind the flag's early return and that no file imports the probe statically (so a build without the flag drops the module).
- **Commit:** db8619f

**Total deviations:** 5 auto-fixed (2 blocking, 1 bug, 2 missing-critical). **Impact:** none on scope; the gate is stricter than written (it also asserts a band changes the signal and never adds power).

## Decisions and Notes for Later Plans

- Citation authors in the two new records are "T. A. C. Lamont" style (initials, as the review prints them). The marrs record writes "Ben Williams"; if the owner wants full given names for the papers they must come from a source, not be guessed.
- The Low guard below 25 Hz holds about 3 dB of margin over the gate. If a later change alters the filter (fewer sections, a different Q), this is the figure that will fail first.
- The one-table scan currently covers features/{listen,explore,instrument,fixtures}, components/gallery and app. 07-26 widens it to every product playback surface (legacy `components/experience`, `components/audio`) once 07-11 and 07-25 have moved them onto the table; those legacy files still define their own bands today.
- `CitationRecord.short_name` is optional and unused by any surface yet; 07-08's source line is the intended consumer.
- Not asserted headless (backstop): what the filtered audio sounds like. Play, band switch and compare are checked by ear on a device.

## Known Stubs

None.

## Threat Flags

None. T-07-13 (probe reachable only with the build flag; reads only `/audio/` paths through `isClipPath`/`loadClip`), T-07-14 (production builder on three real excerpts, in-band loss checked so a mute filter cannot pass) and T-07-15 (no network call; titles and authors from the full-read review, dates and licences from the recorded Crossref check) are implemented as planned.

## Next Phase Readiness

LISTEN-04's filtering is proven and its two papers are in the checked record. Ready for 07-06.

## Self-Check: PASSED

- Files: all 4 created files and 5 modified files exist (checked).
- Commits: 2765456, db8619f, efd0da6, 3369939, e7c6584 are ancestors of HEAD; `git rev-list --count` from the ledger base is 5.
