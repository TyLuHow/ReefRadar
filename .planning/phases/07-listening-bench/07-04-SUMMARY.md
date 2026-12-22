---
phase: 07-listening-bench
plan: 04
subsystem: ui
tags: [web-audio, autoplay-policy, zustand, reduced-motion, playwright, vitest, tdd]
status: complete

requires:
  - phase: 07-listening-bench
    provides: the band graph, AudioEngine.setBand and lazy graph construction (07-01), the /listen featured player
provides:
  - AudioEngine.prime and AudioEngine.contextState (gesture-bound context creation, readable state)
  - useTransport pending clips (TransportClip.buffer nullable), pressBeforeBytes, contextFactory seam, blocked flag
  - useNowPlaying and nowPlaying (one page-wide now-playing owner)
  - reduced-motion playhead interval of 250 ms
  - e2e helpers installAudioContextRecorder, audioContextCount, audioContextState, delayClip, removeWebAudio
affects: [07-07, 07-10, 07-13, 07-17, 07-21, 07-22]

actuals:
  tokens: 12500
  tasks: 2
  commits: 3
plan_head_before: 04dc112b76b4fe73a306292af1e05834b3ede1e8
plan_head_after: c0a476552b2ba9e7e92ef22d1db2342f5a3dc700
commits: 3

tech-stack:
  added: []
  patterns:
    - "Engine keyed on ordered clip ids and durations (1 ms), never on buffer identity; bytes are loaded into the live engine as they arrive, so the AudioContext a press created survives them"
    - "A press before the bytes only primes (creates and resumes the context synchronously); the play is queued in a ref and started by the effect that loads the last buffer"
    - "Blocked sound is detected by reading the context state one second after a press, never by retrying"
    - "One shared output: a store holds the owner token, and claiming it calls the previous owner's pause callback once"

key-files:
  created:
    - dashboard-next/src/features/instrument/now-playing.ts
    - dashboard-next/tests/unit/now-playing.test.ts
    - dashboard-next/tests/unit/transport-pending.test.tsx
    - dashboard-next/tests/e2e/support/audio.ts
    - dashboard-next/tests/e2e/listen-playback.spec.ts
  modified:
    - dashboard-next/src/features/instrument/audio-engine.ts
    - dashboard-next/src/features/instrument/useTransport.ts
    - dashboard-next/src/features/instrument/playhead-clock.ts
    - dashboard-next/src/features/instrument/index.ts
    - dashboard-next/src/features/listen/FeaturedPlayer.tsx
    - dashboard-next/tests/unit/playhead-clock.test.ts
    - dashboard-next/tests/unit/explore-bench.test.tsx

key-decisions:
  - "useTransport gained a test-only contextFactory option (passed to createAudioEngine) because the plan's renderHook tests need the engine's context seam; it is memoised with the engine key, so callers keep it stable"
  - "A queued play claims the now-playing output at the press (not when the bytes land), so another player pauses at once and a pause by a later claimant cancels the queue"
  - "Without pressBeforeBytes a clip with a null buffer reports status loading and a press does nothing, so the Bench and the compare deck behave exactly as before"
  - "Blocked-sound check is one setTimeout per press (BLOCKED_AFTER_MS = 1000), cleared on pause, end, unmount and by the next press"

requirements-completed: [LISTEN-01, LISTEN-09]

coverage:
  - id: D1
    description: "On /listen the featured Play is enabled before the WAV arrives; a press creates a running AudioContext inside the press, shows Loading and plays by itself once decoded; no AudioContext exists before the press"
    requirement: LISTEN-01
    verification:
      - kind: e2e
        ref: "dashboard-next/tests/e2e/listen-playback.spec.ts#listen: Play is enabled before the recording arrives; pressing it shows Loading, then plays by itself"
        status: pass
      - kind: unit
        ref: "dashboard-next/tests/unit/transport-pending.test.tsx#useTransport with pressBeforeBytes"
        status: pass
    human_judgment: false
  - id: D2
    description: "A context still suspended one second after a press returns the Transport to idle and shows 'Sound did not start. Press play again.' in a status region; the next press clears it; nothing starts without a press"
    requirement: LISTEN-09
    verification:
      - kind: e2e
        ref: "dashboard-next/tests/e2e/listen-playback.spec.ts#listen: a browser that keeps the AudioContext suspended gets a notice a second later, and nothing starts"
        status: pass
      - kind: unit
        ref: "dashboard-next/tests/unit/transport-pending.test.tsx#useTransport, sound that did not start"
        status: pass
    human_judgment: false
  - id: D3
    description: "Pressing play on any player pauses every other player on the page; the paused player's position is kept"
    requirement: LISTEN-09
    verification:
      - kind: unit
        ref: "dashboard-next/tests/unit/now-playing.test.ts"
        status: pass
      - kind: unit
        ref: "dashboard-next/tests/unit/transport-pending.test.tsx#useTransport, one player at a time"
        status: pass
    human_judgment: false
  - id: D4
    description: "Under reduced motion the playhead steps every 250 ms with no frame loop; the time readout changes at most once a second"
    requirement: LISTEN-09
    verification:
      - kind: unit
        ref: "dashboard-next/tests/unit/playhead-clock.test.ts#createPlayheadClock, reduced motion"
        status: pass
      - kind: unit
        ref: "dashboard-next/tests/unit/playhead-clock.test.ts#useTransport under reduced motion steps the wells four times a second"
        status: pass
    human_judgment: false
  - id: D5
    description: "Playhead frame rate on real devices"
    requirement: LISTEN-09
    verification: []
    human_judgment: true
    rationale: "Not measured here; real-device budgets belong to Phase 16 (the plan's backstop truth)"

duration: about 15 min
completed: 2026-12-22
---

# Phase 7 Plan 04: A press always counts Summary

**A press on /listen before the recording's bytes now creates and resumes the AudioContext inside the press, shows Loading, and plays by itself once decoded; a browser that keeps the context suspended is told so in a status region, one player sounds at a time across the page, and reduced motion steps the playhead every 250 ms.**

## Performance

- **Duration:** about 15 min
- **Completed:** 2026-12-22
- **Tasks:** 2 (1 tracer, 1 TDD)
- **Files modified:** 12 (5 created, 7 modified)

## Accomplishments

- **Engine:** `AudioEngine.prime()` creates the context if there is none and starts resuming it, synchronously and idempotently, starting no sound. `contextState()` returns the context state or `'none'`. `play` primes before it checks that a recording is loaded, so even a rejected play has satisfied the gesture rule; the resume promise is handled so an early throw leaves nothing unhandled.
- **useTransport:** `TransportClip.buffer` is `ArrayBuffer | null`. With `pressBeforeBytes`, Play is enabled before the bytes; a press primes, shows `loading` and queues the play; the effect that loads the last buffer into the engine starts it. A second press cancels the queue; unmount and dispose clear it. The engine is keyed on ids and durations (1 ms), so the context survives the bytes arriving. Without the option, a null buffer reads `loading` and a press is ignored, so the Bench and compare deck are unchanged.
- **One player at a time:** `now-playing.ts` (zustand `useNowPlaying`, plus the non-hook `nowPlaying`). `useTransport` claims at a press (including a queued one) and releases on pause, end, error and unmount; the claim's pause callback holds the player where it was and writes the held position to the wells.
- **Blocked sound:** one second after a press, a context still `suspended` pauses, returns to idle and sets `blocked: true`; the next press clears it. `FeaturedPlayer` renders the kit `ErrorState` (status, "Sound did not start." / "Press play again.") under the Transport.
- **Reduced motion:** `REDUCED_INTERVAL_MS = 250` with the UI-SPEC Motion comment; header comments updated. The readout still changes at most once per whole second (the unchanged `apply` rule).
- **FeaturedPlayer:** always passes `[{ id, buffer: clip.buffer ?? null, durationS: excerpt.duration_s }]` with `pressBeforeBytes: true`; the Transport shows the transport's own status (only a load failure overrides it); the well shows "Drawing spectrogram…" until the matrix exists.
- **Test helpers:** `tests/e2e/support/audio.ts` with `installAudioContextRecorder`, `audioContextCount`, `audioContextState`, `delayClip`, `removeWebAudio`.

## Task Commits

1. **Task 1 (tracer): a press before the bytes still plays** - `eac1653` (feat)
2. **Task 2 RED: failing tests for one player, blocked sound and the 250 ms step** - `cdbd976` (test)
3. **Task 2 GREEN: now-playing, blocked notice, 250 ms step** - `c0a4765` (feat)

No refactor commit (nothing to clean up).

## TDD Notes (Task 2)

- **RED:** `now-playing.ts` and `blocked` were committed as inert skeletons first so the tests compiled; an import failure is not a valid RED. With them, 12 target tests failed on their planned assertions: 4 in `now-playing.test.ts` (claim, same-token, release by non-owner, accessor all read `owner` null), 3 interval tests plus the hook step test in `playhead-clock.test.ts` (no tick at 250 ms), and 4 in `transport-pending.test.tsx` (blocked stayed `loading`, second player did not pause the first, two release cases saw no owner). `.gsd/tdd-evidence` classifier was not run: the plan is `type: execute` with a task-level `tdd="true"`, not a `type: tdd` plan.
- **Already green at RED:** the pressBeforeBytes cases in `transport-pending.test.tsx` (queued play, cancel, no play without a press, null buffer without the option) passed at RED because Task 1, the tracer, already implemented them; the plan lists that behaviour under Task 2's tests. They guard the tracer rather than drive new code.
- **GREEN:** `now-playing.ts` filled in, `useTransport` claims/releases and the blocked timer, `REDUCED_INTERVAL_MS = 250`, `FeaturedPlayer` notice.

## Verification

- `npm run typecheck` clean; `npm run lint` 0 errors (19 warnings, one fewer than before); `npm test` 111 files, 2047 tests pass; `check-feature-fence.mjs` and `check-contract-fence.mjs` OK (run from the repository root).
- `audio-engine.test.ts`, `transport.test.tsx` pass unedited; `explore-bench.test.tsx` passes with one added stub line (see Deviations).
- Playwright (scratchpad config, `--workers=1`): `listen-playback.spec.ts` (2 tests) and `listen-bands.spec.ts` pass; `explore-bench.spec.ts` and `audio-surfaces.spec.ts` still pass (15 of 15).
- Acceptance greps: `pressBeforeBytes` in `useTransport.ts` count 6 (>= 1); `REDUCED_INTERVAL_MS = 250` count 1 (>= 1).
- Tracer feedback gate (auto mode): the tracer `<verify>` was re-run end to end before Task 2 and passed.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `contextFactory` option on `useTransport`**
- **Found during:** Task 2 (writing the hook tests)
- **Issue:** the plan says `transport-pending.test.tsx` uses `renderHook` with the contextFactory seam, but `useTransport` built its engine with no options, so no fake context could reach it.
- **Fix:** added an optional `contextFactory` to `UseTransportOptions` (passed to `createAudioEngine`, part of the engine memo key). It was in Task 1's commit as part of the same file.
- **Files modified:** dashboard-next/src/features/instrument/useTransport.ts
- **Commit:** eac1653

**2. [Rule 3 - Blocking] `blocked` required on `TransportController` broke the hand-written stub in explore-bench.test.tsx**
- **Found during:** Task 2 RED (typecheck)
- **Issue:** `blocked` is a required controller field; the stub in `tests/unit/explore-bench.test.tsx` (not one of the files the plan lists) no longer typechecked, as happened with `band` in 07-01.
- **Fix:** added `blocked: false` to the stub; no behaviour change.
- **Files modified:** dashboard-next/tests/unit/explore-bench.test.tsx
- **Commit:** cdbd976

**3. [Rule 2 - Missing critical] A second e2e test for the blocked notice**
- **Found during:** Task 2
- **Issue:** the plan's must-have says the notice shows in a `role=status` region, but only unit tests (hook level) covered it; the FeaturedPlayer wiring was untested.
- **Fix:** added a test to `listen-playback.spec.ts` that keeps the context `suspended` and `resume()` unsettled, expects the notice and idle status, and that the next press clears it.
- **Files modified:** dashboard-next/tests/e2e/listen-playback.spec.ts
- **Commit:** c0a4765

**4. [Rule 1 - Bug avoided] Unhandled resume rejection and `eslint-disable` for the engine memo**
- The resume promise is given a no-op catch inside the engine so a play that throws before awaiting it (no recording loaded) cannot leave an unhandled rejection. The engine `useMemo` is keyed on a string that the factory does not read, so it carries a single `eslint-disable-next-line react-hooks/exhaustive-deps` with the reason beside it.

**Total deviations:** 4 (2 blocking, 1 missing-critical, 1 hardening). **Impact:** none on scope.

## Decisions and Notes for Later Plans

- Behaviour change for existing surfaces: because every `useTransport` claims the shared output, a press on any Bench card, the compare deck or a fixture player now pauses whichever other player was sounding. The Bench's own compareOpen workaround stays.
- The FeaturedPlayer's `durationS` is the manifest's `duration_s`, not the decoded length, so the engine key is identical before and after the bytes arrive (a changed length would rebuild the engine and lose the press's context).
- Other plans that give a player a null buffer (07-07 and later) must pass `pressBeforeBytes: true` to get the early-press behaviour; without it Play stays in `loading` until the bytes are there.
- The e2e for the blocked notice overrides `BaseAudioContext.prototype.state` and `AudioContext.prototype.resume` in an init script; headless Chromium otherwise reports `running` after a click.

## Known Stubs

None.

## Threat Flags

None. T-07-09 (the queue exists only after a press primed the context; the e2e asserts zero contexts before the press, and a test asserts bytes arriving with no press start nothing), T-07-10 (one owner pauses every other player; two-instance unit test) and T-07-11 (a second press cancels the queue, dispose and unmount clear it, a decode error sets status error) are implemented as planned.

## Next Phase Readiness

Ready for the next wave 2 plan. 07-22 can build N-clip gains and the native audio fallback on `prime`, `contextState` and the nullable buffers.

## Self-Check: PASSED

- Files: now-playing.ts, now-playing.test.ts, transport-pending.test.tsx, support/audio.ts, listen-playback.spec.ts all exist (checked).
- Commits: eac1653, cdbd976, c0a4765 are ancestors of HEAD; `git rev-list --count` from the ledger base is 3.
