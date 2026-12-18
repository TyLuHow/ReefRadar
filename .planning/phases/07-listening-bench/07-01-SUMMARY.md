---
phase: 07-listening-bench
plan: 01
subsystem: ui
tags: [web-audio, biquad, band-pass, nextjs, nuqs, playwright, instrument]
status: complete

requires:
  - phase: 04-design-system
    provides: Transport, Spectrogram (hero), BandToggle, BandSection, useClipSpectrogram, the Web Audio engine
  - phase: 06-explore
    provides: the /explore layout, Suspense page and ConditionalShell carve-out patterns
provides:
  - BAND_TABLE (the one cited band table) and bandEdgesForSelection
  - engine band graph (buildBandGraph, BUTTERWORTH4_Q_DB, AudioEngine.setBand/band/onBandChange) and useTransport({ band })
  - the /listen route with its featured real clip and data-playing-band read back from the engine
  - ConditionalShell carve-out so /listen has no legacy Navbar or Footer
affects: [07-02, 07-03, 07-04, 07-05, 07-06, 07-07, 07-08, 07-09, 07-10, 07-11, 07-25]

actuals:
  tokens: 9400
  tasks: 2
  commits: 3
plan_head_before: 0a21828a6badb7fe1d772b8237ef70e138916ba7
plan_head_after: 7816c2d2d354c9a73eb734b006e511dded4f06a1
commits: 3

tech-stack:
  added: []
  patterns:
    - "Band graph as a pure builder (buildBandGraph) shared by the engine and, later, the offline filter test"
    - "Band graph built lazily on first use, so players that never filter keep the plain source -> gain -> destination path"
    - "Engine state read back through a useSyncExternalStore subscription (onBandChange) instead of setState in an effect"

key-files:
  created:
    - dashboard-next/src/features/instrument/band-table.ts
    - dashboard-next/src/app/listen/layout.tsx
    - dashboard-next/src/app/listen/page.tsx
    - dashboard-next/src/features/listen/ListenPage.tsx
    - dashboard-next/src/features/listen/FeaturedPlayer.tsx
    - dashboard-next/src/features/listen/index.ts
    - dashboard-next/tests/e2e/listen-bands.spec.ts
  modified:
    - dashboard-next/src/features/instrument/audio-engine.ts
    - dashboard-next/src/features/instrument/useTransport.ts
    - dashboard-next/src/features/instrument/index.ts
    - dashboard-next/src/components/layout/ConditionalShell.tsx
    - dashboard-next/tests/unit/conditional-shell.test.tsx
    - dashboard-next/tests/unit/explore-bench.test.tsx

key-decisions:
  - "The band graph is built lazily (first setBand with edges, or first play with a remembered band) because the unchanged audio-engine unit tests count ctx.createGain calls per source; a never-filtered engine therefore keeps today's exact node graph"
  - "Filter edges are two biquads per edge (4th-order Butterworth, Q in dB), bypass pinned exactly to 1 and the chain disconnected once the 5-time-constant ramp has settled"
  - "engine.band() returns the stable wanted-band object and notifies through onBandChange; useTransport reads it with useSyncExternalStore (the lint rule forbids setState in the effect)"
  - "The first filtered play snaps the band (no ramp), so the unfiltered recording never leaks into the first milliseconds"

patterns-established:
  - "data-playing-band on the featured section: 'all' or '{lowHz}-{highHz}', always read back from the engine, never from UI state"
  - "e2e on audio asserts engine state only; headless Chromium has no listener"

requirements-completed: [LISTEN-04, LISTEN-03]

duration: 30 min
completed: 2026-12-18
---

# Phase 7 Plan 01: Band isolation tracer and /listen route Summary

**/listen opens a real attributed MARRS excerpt (ind_H1_20220830_120000) with a hero spectrogram and a large Transport; keeping only High plays it through a 4th-order Butterworth 2 to 7 kHz band-pass in the Web Audio engine, and both bands plays the unfiltered recording on the bypass path alone.**

## Performance

- **Duration:** about 30 min
- **Started:** 2026-12-18T11:54Z (approx.)
- **Completed:** 2026-12-18T12:24Z
- **Tasks:** 2 (1 tracer, 1 TDD)
- **Files modified:** 13 (7 created, 6 modified)

## Accomplishments

- `band-table.ts` is the single home of the band edges: `BAND_TABLE` (low 50 to 800 Hz, high 2000 to 7000 Hz, in that order, both citing `lamont2021` and `williams2022`) and `bandEdgesForSelection` (null when every band is on).
- The engine gained `buildBandGraph(ctx, input, output)`: input to a `bypass` gain and, only while a band is set, highpass x2, lowpass x2 into `bandOut`. `setBand(null)` ramps with the 15 ms constant, pins bypass exactly to 1 after five time constants and disconnects the idle chain. `AudioEngine.setBand/band/onBandChange` remember the band like gains; `useTransport({ band })` applies it and reports `controller.band` read back from the engine.
- `/listen` exists: layout (five fonts, NuqsAdapter, `data-surface="instrument"` and `data-listen`), Suspense page with a hero-height fallback, `ListenPage` (header, featured player, attribution footer) and `FeaturedPlayer` (eyebrow, one h1, large Transport, hero Spectrogram, BandToggle over `BAND_TABLE`, excerpt caption and attribution line). Nothing plays until Play is pressed.
- `ConditionalShell` hides the legacy Navbar and Footer on `/listen` and `/listen/*` only (exact-or-prefix like /explore); `/listening` and `/listener` keep it.

## Task Commits

1. **Task 1: tracer, open /listen, press Play, keep only High** - `52d8304` (feat)
2. **Task 2 RED: shell carve-out tests failing** - `bdacc7c` (test)
3. **Task 2 GREEN: /listen without the legacy shell** - `7816c2d` (feat)

## Verification

Tracer feedback gate (auto mode, `auto_advance` true): the tracer `<verify>` was re-run end to end before Task 2, and it passed (`⚡ Tracer verified end-to-end — expanding`).

- `npm run typecheck` clean; `npm run lint` 0 errors (20 pre-existing warnings); `npm test` 107 files, 1986 tests pass; both fence scripts OK.
- `tests/unit/audio-engine.test.ts`, `transport.test.tsx`, `band-toggle.test.tsx` pass unedited.
- `listen-bands.spec.ts` passes (asserts `data-playing-band` goes `all`, `2000-7000`, `all`); `explore-bench.spec.ts` and `audio-surfaces.spec.ts` still pass (16 of 16 together).
- Acceptance greps: `buildBandGraph` count 3 (>= 1), `data-listen` count 2 (>= 1), `'/listen'` in ConditionalShell 1 (>= 1).
- The e2e was run through the scratchpad config (`pw.config.ts`, port 3177, local Chromium 1255) because the Playwright headless-shell build the repo config wants is not installed on this Mac; the spec itself is unchanged by that.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Barrels moved from Task 2 into Task 1's commit**
- **Found during:** Task 1
- **Issue:** FeaturedPlayer and the page import `BAND_TABLE`, `bandEdgesForSelection` and `ListenPage` through the barrels; the tracer cannot typecheck or build without them. The plan lists the barrels under Task 2.
- **Fix:** `features/instrument/index.ts` and `features/listen/index.ts` ship in the Task 1 commit; Task 2 therefore contains only the shell carve-out and its test.
- **Files modified:** dashboard-next/src/features/instrument/index.ts, dashboard-next/src/features/listen/index.ts
- **Commit:** 52d8304

**2. [Rule 3 - Blocking] Mock TransportController in explore-bench.test.tsx gained `band: null`**
- **Found during:** Task 1 (typecheck)
- **Issue:** `TransportController.band` is required, so the hand-written controller in `tests/unit/explore-bench.test.tsx` no longer typechecked. The file is not one of the three the plan says stay unedited.
- **Fix:** added `band: null` to the stub; no behaviour change.
- **Files modified:** dashboard-next/tests/unit/explore-bench.test.tsx
- **Commit:** 52d8304

**3. [Rule 1 - Bug] setState inside an effect rejected by the React Compiler lint rule**
- **Found during:** Task 1 (lint)
- **Issue:** reading `engine.band()` back into state from the band effect is a `react-hooks/set-state-in-effect` error.
- **Fix:** added `AudioEngine.onBandChange` and read the band with `useSyncExternalStore` in `useTransport`; `engine.band()` returns a stable object until the band changes.
- **Files modified:** dashboard-next/src/features/instrument/audio-engine.ts, dashboard-next/src/features/instrument/useTransport.ts
- **Commit:** 52d8304

**4. [Rule 2 - Missing critical] `BandGraph.snap` and a cancel of pending pins**
- **Found during:** Task 1
- **Issue:** a first filtered play that ramped from bypass=1 would leak 50 to 75 ms of unfiltered audio; and a settle pin scheduled by one `setBand` could fire after the next one.
- **Fix:** an extra `snap(edges)` method on `BandGraph` (used when nothing is sounding) and `cancelScheduledValues(at)` at the start of each `setBand`.
- **Commit:** 52d8304

**Total deviations:** 4 auto-fixed (2 blocking, 1 bug, 1 missing-critical). **Impact:** none on scope; the first two are file-placement and a mock line, the last two harden the band graph.

## Decisions and Notes for Later Plans

- The band graph is built lazily. 07-05's offline filter test should call `buildBandGraph` directly with an `OfflineAudioContext` (it takes `ctx`, `input`, `output`); the 5-time-constant settle is written as automation events, so it works offline, and only the idle-chain disconnect uses a real-time timer.
- The BandToggle still prints "Low 0.1 to 0.8 kHz" (it formats every range in kHz to one decimal). The UI-SPEC "BandToggle changes" table is not part of this plan; a later plan must change `formatBandRange` so the Low range reads "50 to 800 Hz".
- `InstrumentHeader`'s Listen link still points at `/experience/` (`INSTRUMENT_HREFS`); this plan did not touch it, so the new /listen page is reachable by URL only until the plan that rewires the header.
- Not verified here: that the filtered audio actually attenuates by the measured margin. The plan defers that gate to 07-05's offline test; this plan proves the engine state and the graph wiring path under real Chromium (no error when rewiring while playing).

## Known Stubs

None. The featured player uses the committed manifest excerpt and the real engine; the footer line is the real attribution. (The attribution line under the band toggle is the short form until 07-08 replaces it, as the plan states.)

## Threat Flags

None. T-07-01 (single band module), T-07-02 (clip path through `useClipSpectrogram`'s allow-list) and T-07-03 (engine adds only gain and biquad nodes, no oscillator or generated buffer; both bands is the bypass branch pinned to 1) are implemented as planned.

## Next Phase Readiness

Wave 2 plans can import `BAND_TABLE`, `bandEdgesForSelection`, `buildBandGraph` and `useTransport({ band })` from `@/features/instrument` and the `/listen` shell from `@/features/listen`. Ready for 07-02.

## Self-Check: PASSED

- Files: all 7 created files and 6 modified files exist (checked).
- Commits: 52d8304, bdacc7c, 7816c2d are ancestors of HEAD; `git rev-list --count` from the ledger base is 3.
