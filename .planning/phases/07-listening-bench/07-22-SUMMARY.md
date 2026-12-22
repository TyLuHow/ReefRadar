---
phase: 07-listening-bench
plan: 22
subsystem: ui
tags: [web-audio, native-audio, fallback, crossfade, level-matching, vitest, playwright, tdd]
status: complete

requires:
  - phase: 07-listening-bench
    provides: now-playing store, pressBeforeBytes/prime/contextState (07-04), removeWebAudio e2e helper, ladder excerpts in the manifest (07-06)
provides:
  - NativeAudioFallback (plain audio element, spectrogram playhead following currentTime, one shared output)
  - NO_WEB_AUDIO_NOTE and the explore Bench fallback branch
  - mixGainsN (neighbour-only three-clip blend, one-hot beyond three), exported from the instrument barrel
  - TransportController.setMixGains and N-clip setMix with one level factor per clip
affects: [07-10, 07-13, 07-17, 07-21]

actuals:
  tokens: 7100
  tasks: 2
  commits: 3
plan_head_before: 851cb6145deacda03a291305de96775dfce4791d
plan_head_after: 1be4edb15601d4702ebb0a248b578f96d6ee488c
commits: 3

tech-stack:
  added: []
  patterns:
    - "Fallback player is a plain <audio controls preload=none> that only renders for isClipPath paths, claims the now-playing owner on play and pauses itself when another claims"
    - "One position x drives N clips: below 0.5 equalPowerGains(2x) on A,B; from 0.5 equalPowerGains(2x-1) on B,C; beyond three clips one-hot on the nearest index"
    - "Final gain = mix gain x level factor, the level factor being one attenuation-only target over the whole clip set"

key-files:
  created:
    - dashboard-next/src/features/instrument/NativeAudioFallback.tsx
    - dashboard-next/tests/unit/native-audio-fallback.test.tsx
    - dashboard-next/tests/e2e/bench-fallback.spec.ts
    - dashboard-next/tests/unit/crossfade-three.test.ts
    - dashboard-next/tests/unit/level-match.test.ts
  modified:
    - dashboard-next/src/features/explore/Bench.tsx
    - dashboard-next/src/features/instrument/audio-engine.ts
    - dashboard-next/src/features/instrument/useTransport.ts
    - dashboard-next/src/features/instrument/index.ts
    - dashboard-next/tests/unit/explore-bench.test.tsx

key-decisions:
  - "NativeAudioFallback is imported by module path (not the barrel) as the plan says; the barrel export lands in 07-10"
  - "setMixGains clamps every value to [0, 1] and treats a missing or non-numeric value as silent, so no mix can raise a clip above its original level"
  - "mixGainsN(2, x) returns equalPowerGains(x) unchanged, so the two-clip compare deck and crossfader behave exactly as before; a non-numeric x reads as clip A"
  - "Without Web Audio the Bench drops the Phase 4 Transport (and the well's scrub handler) rather than showing two players"

requirements-completed: [LISTEN-09, LISTEN-05]

coverage:
  - id: D1
    description: "With Web Audio removed, the explore Bench shows one native audio[controls] (preload none, the site's committed clip), the spectrogram draws, the one explanatory line is shown, and nothing plays by itself"
    requirement: LISTEN-09
    verification:
      - kind: e2e
        ref: "dashboard-next/tests/e2e/bench-fallback.spec.ts#bench without Web Audio: the clip plays through a native player with its spectrogram, and nothing plays by itself"
        status: pass
      - kind: unit
        ref: "dashboard-next/tests/unit/explore-bench.test.tsx#with no Web Audio it keeps the spectrogram, offers a native audio player and says what is off (07-22)"
        status: pass
    human_judgment: false
  - id: D2
    description: "The native player renders only for committed /audio/ paths, never calls play, claims the shared now-playing output when it starts, pauses itself when another player claims it, and drives the playhead from currentTime every 250 ms only while playing"
    requirement: LISTEN-09
    verification:
      - kind: unit
        ref: "dashboard-next/tests/unit/native-audio-fallback.test.tsx"
        status: pass
    human_judgment: false
  - id: D3
    description: "Three clips: A alone at 0, B alone at 0.5, C alone at 1, equal-power between neighbours only; at every 0.05 step A and C are never both above zero; four clips are one-hot; setMix and setMixGains multiply each gain by one level factor"
    requirement: LISTEN-05
    verification:
      - kind: unit
        ref: "dashboard-next/tests/unit/crossfade-three.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "Level gains over the default trio and the four ladder rungs are computed once from the manifest RMS: all 0.0 or negative, the quietest exactly 0.0, rounded to 0.1 dB, printed with a true minus; the final gain is level gain times mix gain"
    requirement: LISTEN-05
    verification:
      - kind: unit
        ref: "dashboard-next/tests/unit/level-match.test.ts"
        status: pass
    human_judgment: false
  - id: D5
    description: "What the native player and the blends sound like through speakers"
    requirement: LISTEN-09
    verification: []
    human_judgment: true
    rationale: "Headless Chromium has no listener; the specs assert elements and gains, not what is heard (UI-SPEC manual review, Audio output)"

duration: about 20 min
completed: 2026-12-22
---

# Phase 7 Plan 22: Playback without Web Audio, and three- and four-clip mixes Summary

**The explore Bench now plays its committed clip through a native audio element with the spectrogram playhead following it (and one line saying bands and level matching are off) when Web Audio is missing, and the transport gains `mixGainsN` and `setMixGains` so three clips blend neighbours only and four rungs play one-hot, all through one attenuation-only level target.**

## Performance

- **Duration:** about 20 min
- **Completed:** 2026-12-22
- **Tasks:** 2 (1 tracer, 1 TDD)
- **Files:** 10 (5 created, 5 modified)

## Accomplishments

- **NativeAudioFallback:** `<audio controls preload="none" src aria-label>`, rendered only when `isClipPath` accepts the path (T-07-52). It never calls `play()`. On the element's `play` event it claims `now-playing` (a later claimant pauses it via `pause()`); a 250 ms interval writes `currentTime` to every well's `setPlayhead` while playing, and a seek or pause writes the held position once. Unmount releases the output.
- **Bench branch:** when the transport reports `unsupported`, `BenchBody` renders `NativeAudioFallback` (label `Play {site id}`, the well ref) in place of the Transport, keeps the Spectrogram, and shows the UI-SPEC "No Web Audio" line (`NO_WEB_AUDIO_NOTE`, `data-testid="bench-no-web-audio"`). The well's scrub handler is dropped there, since there is no engine to seek. The wells array is memoised so the interval does not restart.
- **`mixGainsN(count, x)`:** one clip `[1]`; two clips exactly `equalPowerGains(x)`; three clips below 0.5 `equalPowerGains(2x)` on A,B and from 0.5 `equalPowerGains(2x - 1)` on B,C; more than three one-hot on the nearest point. Output is always within [0, 1].
- **`useTransport`:** `setMix` is `mixGainsN(clips.length, x)[i]` times that clip's level factor (the old two-clip `mixGains` is gone; two-clip values are bit-identical). `setMixGains(values)` takes per-clip linear mixes (clamped to [0, 1], bad or missing values silent) times the level factors, for the ladder's one-hot rungs. Level gains remain one target supplied by the caller from `levelMatchGains` over the whole set; the hook never recomputes per band or subset.
- **Tests:** every step of 0.05 is checked for the A and C rule; `level-match.test.ts` reads `rms_dbfs` from the committed manifest (default trio ind_H1, ind_D1, ind_R1 reference excerpts; the four `20220907_120000` ladder-site excerpts from 07-06), never typed.

## Task Commits

1. **Task 1 (tracer): Bench native-player fallback** - `a4bd5d8` (feat)
2. **Task 2 RED: failing tests for N-clip mix gains and the level target** - `8723d80` (test)
3. **Task 2 GREEN: mixGainsN, N-clip setMix, setMixGains** - `1be4edb` (feat)

No refactor commit (nothing to clean up).

## TDD Notes (Task 2)

- **RED:** `mixGainsN` (returns zeros) and `setMixGains` (no-op) were committed as inert skeletons with the tests so everything compiled; 10 of 12 `crossfade-three.test.ts` tests failed on their planned assertions. The two-clip `setMix` hook test and the manifest-only `level-match.test.ts` passed at RED by design: the first pins unchanged behaviour, the second exercises existing `levelMatchGains`/`formatGain`. An early harness mistake (no `AudioContext` global stub, so the hook never played) made some hook assertions vacuous; it was fixed before the RED commit and the three-clip loop now asserts that three gain nodes exist.
- **GREEN:** the 12 tests pass, plus the compare-deck, crossfader and transport-pending files unchanged. The `.gsd/tdd-evidence` classifier was not run: the plan is `type: execute` with a task-level `tdd="true"`.
- **Tracer gate:** Task 1's `<verify>` (Vitest files and the Playwright spec) was green end to end before Task 2 started (auto mode).

## Verification

- `npm test`: 117 files, 2124 tests pass. `npm run typecheck` clean. `npm run lint`: 0 errors (19 warnings, unchanged). `check-feature-fence.mjs` and `check-contract-fence.mjs` OK.
- Playwright (scratchpad config, `--workers=1`): `bench-fallback.spec.ts`, `explore-bench.spec.ts`, `audio-surfaces.spec.ts`, `listen-playback.spec.ts`, `fixtures-compare.spec.ts` - 46 of 46 pass.
- Acceptance: `grep -c mixGainsN useTransport.ts` is 3 (needs at least 1); `compare-deck.test.tsx` and `crossfader.test.tsx` pass unedited.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Existing unsupported-wording test asserted the replaced Transport notice**
- **Found during:** Task 1
- **Issue:** `tests/unit/explore-bench.test.tsx` ("shows the unsupported wording and keeps the spectrogram") expected the Transport's "This browser cannot play audio." in the Bench, which the plan replaces with the native player. The plan lists the file as "still passes" but it could not unchanged.
- **Fix:** the test now asserts the new behaviour (spectrogram kept, `audio[controls]` with preload none, the committed src and label, the note text, no Transport). The Transport's own unsupported notice is still covered by its own tests.
- **Files modified:** dashboard-next/tests/unit/explore-bench.test.tsx
- **Commit:** a4bd5d8

**2. [Rule 3 - Blocking] `setMixGains` required on `TransportController` broke the hand-written stub**
- **Found during:** Task 2 RED (typecheck)
- **Issue:** the controller stub in `explore-bench.test.tsx` lacks the new required field (same pattern as `band` in 07-01 and `blocked` in 07-04).
- **Fix:** added `setMixGains: () => undefined` to the stub; no behaviour change.
- **Files modified:** dashboard-next/tests/unit/explore-bench.test.tsx
- **Commit:** 8723d80

**3. [Rule 2 - Missing critical] `setMixGains` clamps its input**
- **Issue:** the plan says level matching only attenuates (prohibition), but an explicit mix array from a caller could carry a value above 1 and play a clip louder than its original.
- **Fix:** values clamp to [0, 1]; missing or non-numeric values are 0. Tested.
- **Files modified:** dashboard-next/src/features/instrument/useTransport.ts
- **Commit:** 1be4edb

**4. [Rule 3 - Blocking] `mixGainsN` exported through the instrument barrel**
- The plan's tests import from `@/features/instrument`; `index.ts` already re-exports `equalPowerGains`, so `mixGainsN` was added beside it (the `NativeAudioFallback` barrel export stays with 07-10 as the plan says).
- **Commit:** 8723d80

**Total deviations:** 4 (3 blocking, 1 missing-critical). **Impact:** none on scope.

## Decisions and Notes for Later Plans

- `NativeAudioFallback` takes `urlPath`, `label`, optional `wells`, `className`; `NO_WEB_AUDIO_NOTE` is exported from the same file. 07-10 adds the barrel export and the featured player's use; the ladder's additional line ("Changing site restarts from the beginning.") is the ladder plan's to add.
- The hook still takes the level gains from the caller (`levelGainsDb`); callers must compute `levelMatchGains` once over the full set of clips. A deck or ladder with a null buffer for some clips needs `pressBeforeBytes` as in 07-04.
- `CompareDeck` still plays two clips (its "C is shown but not played" rule is another plan's); the three-clip hook behaviour is ready for it.

## Known Stubs

None.

## Threat Flags

None. T-07-52 (src only for `isClipPath` paths; unit test rejects `..`, other origins, other extensions, empty) and T-07-53 (A and C never sound together, gains only attenuate or hold, every step of 0.05 tested, `setMixGains` clamps) are implemented as planned.

## Next Phase Readiness

Ready for the next plan. 07-10 can export `NativeAudioFallback` from the barrel and wire the featured player; the compare deck and ladder plans can call `setMix` and `setMixGains` for three and four clips.

## Self-Check: PASSED

- Files: NativeAudioFallback.tsx, native-audio-fallback.test.tsx, bench-fallback.spec.ts, crossfade-three.test.ts, level-match.test.ts exist (checked).
- Commits: a4bd5d8, 8723d80, 1be4edb are ancestors of HEAD; `git rev-list --count` from the ledger base is 3.
