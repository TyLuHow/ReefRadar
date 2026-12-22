---
phase: 07-listening-bench
plan: 09
subsystem: ui
tags: [compare-deck, crossfader, web-audio, level-matching, keyboard, a11y, vitest, playwright]
status: complete

requires:
  - phase: 07-listening-bench
    provides: mixGainsN, N-clip setMix and setMixGains (07-22); the scoped 232 px compare well and the data-slot-letter hook (07-07)
provides:
  - CompareDeck with up to three audible clips from one playhead, the "Listening to" switch, scoped 1/2/3 keys, the hint line, methodDisclosure and stripExtras
  - Crossfader points={3} ("Mix between recordings") and letters for a two-point deck whose pair is not A and B
  - formatMix3, wellOpacityN and stopFor in compare-math; data-listening on the deck root and data-mix-gain on each row
affects: [07-10, 07-13, 07-15, 07-17, 07-20]

actuals:
  tokens: 11900
  tasks: 2
  commits: 2
plan_head_before: 405e101e105548169bf6c26ce76196334404c2b2
plan_head_after: dc7d2cd2e0474fde8f6d3fcda182f197377468c9
commits: 2

tech-stack:
  added: []
  patterns:
    - "The deck's mix is derived, not mirrored: the listening slot (when set and playable) decides the position through stopFor, otherwise the blended position does, so the mark and the slider cannot disagree when a row arrives or fails"
    - "Keys 1, 2, 3 name slot letters, not positions, so a failed B leaves 2 inert and 3 still choosing C"
    - "data-mix-gain carries the exact mixGainsN value the transport receives, so e2e specs assert gains without a listener"

key-files:
  created:
    - dashboard-next/tests/e2e/compare-three.spec.ts
  modified:
    - dashboard-next/src/features/instrument/CompareDeck.tsx
    - dashboard-next/src/features/instrument/CompareRow.tsx
    - dashboard-next/src/features/instrument/Crossfader.tsx
    - dashboard-next/src/features/instrument/compare-math.ts
    - dashboard-next/src/features/instrument/index.ts
    - dashboard-next/tests/unit/compare-deck.test.tsx
    - dashboard-next/tests/unit/crossfader.test.tsx
    - dashboard-next/tests/unit/compare-math.test.ts

key-decisions:
  - "playable is every ready row with its bytes (A, B and C), not slots A and B; the crossfader is three-point only with exactly three playable clips, and a two-clip deck whose pair is not A and B (a failed row) names its ends from the playable slots"
  - "Listening focus and blended position are two separate pieces of state with a derived mix, replacing the old pair of mix and listening state, so a change in the number of playable clips cannot leave the mark and the slider disagreeing"
  - "The 1/2/3 handler sits on the deck's root (section), not only the strip: focus on a slot letter, the Transport, the switch or the slider all count as inside the deck; text entry and Ctrl, Meta, Alt and Shift combinations are ignored"
  - "Two clips keep every Phase 4 name and value: Play both, Pause both, Mix between A and B, 50% A, 50% B"

patterns-established:
  - "Level disclosure text is built by one function from the manifest gains (levelMatchGains, formatGain) and the matrix duration; nothing in it is typed"

requirements-completed: [LISTEN-05, A11Y-02]

coverage:
  - id: D1
    description: "In a deck of three equal-length clips all three are loaded and started together, and choosing C in the 'Listening to' switch leaves only C at gain 1 (A and B 0) while the transport keeps playing from the same moment"
    requirement: LISTEN-05
    verification:
      - kind: e2e
        ref: "dashboard-next/tests/e2e/compare-three.spec.ts#three clips in the compare dialog > play all, then switching to C leaves only C audible, from the same moment"
        status: pass
      - kind: unit
        ref: "dashboard-next/tests/unit/compare-deck.test.tsx#CompareDeck: three clips (07-09, LISTEN-05) > choosing C from the switch plays C alone at its own matched level, marks it and announces it"
        status: pass
    human_judgment: false
  - id: D2
    description: "The three-point crossfader 'Mix between recordings' (0 to 100 by 5, ticks and letters A, B, C) reads 'A only', 'B only', 'C only' and '70% A, 30% B' or '40% B, 60% C', moving it clears the focus, and A and C never sound together at any step"
    requirement: LISTEN-05
    verification:
      - kind: unit
        ref: "dashboard-next/tests/unit/crossfader.test.tsx#Crossfader with three points (07-09, LISTEN-05)"
        status: pass
      - kind: unit
        ref: "dashboard-next/tests/unit/compare-math.test.ts#formatMix3 (07-09)"
        status: pass
      - kind: e2e
        ref: "dashboard-next/tests/e2e/compare-three.spec.ts#moving the crossfader from C blends only B and C, and clears the listening mark"
        status: pass
    human_judgment: false
  - id: D3
    description: "With two clips the deck is the Phase 4 deck: Mix between A and B, Play both and Pause both; with three it says Play all and Pause all"
    requirement: LISTEN-05
    verification:
      - kind: e2e
        ref: "dashboard-next/tests/e2e/fixtures-compare.spec.ts (unchanged, 31 of 31 with compare-three)"
        status: pass
      - kind: unit
        ref: "dashboard-next/tests/unit/compare-deck.test.tsx#CompareDeck: three clips (07-09, LISTEN-05) > two clips are unchanged"
        status: pass
    human_judgment: false
  - id: D4
    description: "Level gains are computed once over every playable clip (one target, the quietest), so switching or blending never changes a clip's level; with methodDisclosure the line under the deck names the method, the excerpt length and each clip's change in dB, computed from the manifest"
    requirement: LISTEN-05
    verification:
      - kind: unit
        ref: "dashboard-next/tests/unit/compare-deck.test.tsx#CompareDeck: three clips (07-09, LISTEN-05) > one level target for all three"
        status: pass
      - kind: unit
        ref: "dashboard-next/tests/unit/compare-deck.test.tsx#CompareDeck: method disclosure and strip slot (07-09)"
        status: pass
    human_judgment: false
  - id: D5
    description: "While focus is inside the deck the keys 1, 2 and 3 choose A, B and C; they do nothing outside it or with a modifier, and the hint line (hidden on coarse pointers) says so"
    requirement: A11Y-02
    verification:
      - kind: unit
        ref: "dashboard-next/tests/unit/compare-deck.test.tsx#CompareDeck: keys 1, 2 and 3 (A-16, WCAG 2.1.4)"
        status: pass
      - kind: e2e
        ref: "dashboard-next/tests/e2e/compare-three.spec.ts#the keys 1, 2 and 3 choose A, B and C while focus is inside the deck, and never blend A with C"
        status: pass
    human_judgment: false
  - id: D6
    description: "One failed row does not blank the deck (the others stay playable and the controls name them); clips of different lengths show the Phase 4 notice and play nothing"
    requirement: LISTEN-05
    verification:
      - kind: unit
        ref: "dashboard-next/tests/unit/compare-deck.test.tsx#CompareDeck: three clips (07-09, LISTEN-05) > one failed row does not blank the deck"
        status: pass
      - kind: unit
        ref: "dashboard-next/tests/unit/compare-deck.test.tsx#CompareDeck: three clips (07-09, LISTEN-05) > clips of different lengths show the Phase 4 notice and play nothing"
        status: pass
    human_judgment: false
  - id: D7
    description: "What switching, blending and the matched levels sound like through speakers, and how the strip reads at 1024 px and 390 px"
    requirement: LISTEN-05
    verification: []
    human_judgment: true
    rationale: "Headless Chromium has no listener and the Docker-pinned visual baselines are compared in CI (UI-SPEC manual review, Audio output); the specs assert gains and elements, not what is heard"

duration: about 1 h (wall time, with two long background test runs)
completed: 2026-12-22
---

# Phase 7 Plan 09: Three-clip compare deck Summary

**The compare deck now plays two or three recordings from one playhead: a "Listening to" switch cuts to A, B or C at one matched level, a three-point crossfader blends only neighbours, the keys 1, 2, 3 work only inside the deck, and an optional disclosure line names the RMS method and each clip's change in dB.**

## Performance

- **Duration:** about 1 h wall time
- **Tasks:** 2 (1 tracer, 1 auto with a TDD flag)
- **Files:** 9 (1 created, 8 modified)

## Accomplishments

- **Three audible clips.** `playable` is every row that is ready with its bytes, in slot order; the transport and the single level target (`levelMatchGains` over all of them) cover all of them. `ready` needs two or more playable clips of equal length on one colour scale. The sentence that called the third recording silent is gone.
- **"Listening to" switch.** A single-selection `ToggleGroup` (`aria-label="Listening to"`, `disallowEmptySelection`) with one segment per playable slot: the letter in the display face with the site id in the data face under it. Choosing a segment, a row's "Listen to {slot}" letter (now offered for C too) or a key sets the mix to the slot's stop (`stopFor`: 0 and 1 for two clips; 0, 0.5, 1 for three), marks the row with the 3 px ink bar and announces "Listening to {slot}". Only the gains move; the playhead is untouched (e2e: the readout never went back).
- **Three-point crossfader.** `Crossfader points={3}`: label "Mix between recordings", 0 to 100 in steps of 5, tick marks and the letters A, B, C under 0, 50 and 100, value text from `formatMix3` ("A only", "B only", "C only", "70% A, 30% B", "40% B, 60% C"). Home goes to A, End to C, arrows 5, PageUp and PageDown 20. Moving it clears the listening focus.
- **Dim per clip.** `wellOpacityN(count, x, index, reduced)`: two clips are `wellOpacity` exactly; with three, the blending pair follows the two-clip rule on its half and the clip outside the pair (mix gain 0) is at 0.45; under reduced motion the switch is at the half's midpoint. Tested at every 0.05 step against `mixGainsN`.
- **Scoped keys.** `onKeyDown` on the deck root maps 1, 2, 3 to slot letters A, B, C (not positions), ignores Ctrl, Meta, Alt, Shift and text entry, and does nothing for a slot that is not playable (a two-clip deck ignores 3, a deck with a failed B ignores 2). The hint "Space play or pause · 1, 2, 3 listen to A, B, C · Left and right arrows move one 5 s window" is 12 px data face with `[@media(pointer:coarse)]:hidden`, shown while the deck is ready.
- **Method disclosure and strip slot.** `methodDisclosure` replaces the Phase 4 sentence with the UI-SPEC text, with the duration from the matrices and each gain from `levelMatchGains` and `formatGain` (true minus, one decimal); without it the Phase 4 text is unchanged, and a clip without RMS keeps the unmatched sentence. `stripExtras` renders inside `[data-compare-strip]` after the colour bar.
- **Two clips unchanged.** Play both, Pause both, "Mix between A and B", "50% A, 50% B": `fixtures-compare.spec.ts` passes unedited.
- **Labels for a failed row.** With three rows but only A and C playable, the crossfader is a two-point control named "Mix between A and C" with value text "70% A, 30% C" and the Transport says "Play both".

## Task Commits

1. **Task 1 (tracer): three audible clips, switch, three-point crossfader, compare-three spec** - `6e5df0c` (feat). Tracer gate in auto mode: the `<verify>` (typecheck plus `compare-three.spec.ts` and `fixtures-compare.spec.ts`, 31 of 31) was green end to end before Task 2.
2. **Task 2: scoped 1/2/3 keys by slot letter, and the unit tests** - `dc7d2cd` (feat)

## TDD Notes (Task 2)

Task 2 carries `tdd="true"`, but a genuine RED commit was not possible: the tracer needed the deck restructured in one pass, so the `onKeyDown` handler, the hint, `methodDisclosure` and `stripExtras` were written in Task 1's commit (`6e5df0c`) and Task 2's commit holds the tests plus one source fix. No `test(07-09)` commit precedes a `feat(07-09)` one, which a strict gate would flag. In its place the tests were mutation-checked against the committed source: with the `methodDisclosure` branch disabled, the modifier-key guard removed and `stripExtras` dropped, exactly four tests failed (the modifier-key test, the two method-text tests and the strip-slot test), and passed again after restoring the file. The one test that was RED against Task 1's source was the Phase 4 "third row" expectation, changed on purpose. The `tdd-red-evidence` classifier was not run (plan is `type: execute` with a task-level flag).

## Verification

- `npm test`: 117 files, 2155 tests pass (an earlier whole-suite run reported 8 errors after 1019 s on a loaded machine; the rerun was clean at about 3 minutes). `npm run typecheck` clean. `npm run lint`: 0 errors (19 warnings, unchanged). Feature-fence and contract-fence checks OK.
- Playwright (scratchpad config, `--workers=1`): `compare-three`, `fixtures-compare`, `fixtures-keyboard`, `fixtures-compositions`, `explore-bench`, `explore-fixes`, `listen-playback` - 114 of 114 pass. `fixtures-compare` also includes its axe checks for the changed deck in all three directions.
- Acceptance: `grep -c "is not played" CompareDeck.tsx` is 0; the diff of `compare-deck.test.tsx` against the plan base removes only the silent-third test title and its `The crossfader mixes A and B` assertion (the rest is additive).
- Not run locally: the Docker-pinned visual baselines (never generated locally; compared in CI by 07-20). The compare deck on `/dev/fixtures` and in the explore dialog now draws the switch and the hint, so those baselines will change on purpose.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] `CompareRow` gained a `mixGain` prop**
- **Found during:** Task 1
- **Issue:** the plan asks for `data-mix-gain` on each row, but the row's root element lives in `CompareRow.tsx`, which is not in the plan's file list.
- **Fix:** an optional `mixGain?: string` prop that is written to `data-mix-gain`; the deck passes `mixGainsN(...)[i].toFixed(3)`. No other row behaviour changed.
- **Files modified:** dashboard-next/src/features/instrument/CompareRow.tsx
- **Commit:** 6e5df0c

**2. [Rule 2 - Missing critical] A two-point crossfader names its ends from the playable slots**
- **Found during:** Task 1
- **Issue:** with one of three rows failed, the two remaining clips can be A and C. A control named "Mix between A and B" would then mislabel what is heard, and `formatMix` always printed "A" and "B".
- **Fix:** `Crossfader` takes optional `letters` (default A and B) and `formatMix` an optional second argument; the deck passes the playable slot letters when exactly two clips play. Phase 4 names and values are unchanged for A and B.
- **Files modified:** Crossfader.tsx, compare-math.ts
- **Commit:** 6e5df0c

**3. [Rule 1 - Bug] The first key handler indexed by position, not by slot**
- **Found during:** Task 2
- **Issue:** with B failed, key 2 would have chosen C and key 3 nothing, so "1, 2, 3 choose A, B, C" would lie.
- **Fix:** `KEY_SLOT` maps 1, 2, 3 to the letters A, B, C and the handler requires that slot to be playable. Tested (failed-row case).
- **Files modified:** CompareDeck.tsx
- **Commit:** dc7d2cd

**4. [Rule 3 - Blocking] Mix and listening state restructured**
- **Issue:** a plain `mix` plus `listening` pair goes stale when a row arrives or fails and the number of playable clips changes (x = 1 means B alone with two clips and C alone with three, so the mark and the slider would disagree).
- **Fix:** state is `blendX` and `focusSlot`; the mix is derived (`stopFor` of the focused slot's index when it is playable, otherwise `blendX`). A focus on a slot that is not playable is dropped once two or more clips are playable; while nothing is playable yet (a loading deck, the fixtures' "selected" cell) the mark is kept as before.
- **Files modified:** CompareDeck.tsx
- **Commit:** 6e5df0c

**5. [Rule 3 - Blocking] Existing expectation changed on purpose**
- `compare-deck.test.tsx` "shows a third row on the same scale, says the crossfader mixes A and B, ..." now asserts the opposite for that sentence (RESEARCH F8). No other existing expectation changed.
- **Commit:** dc7d2cd

**6. [Plan wording] The SAME_RECORDING notice reads "Two slots hold the same recording ..."**
- With three slots "Both slots" can be false, so "Both" became "Two". No test asserted the sentence; the notice's `data-notice="same-recording"` hook is unchanged.
- **Commit:** 6e5df0c

**Total deviations:** 6 (3 blocking, 1 missing-critical, 1 bug, 1 wording). **Impact:** none on scope; the plan's outcome is as written.

## Known Stubs

None.

## Threat Flags

None. T-07-27 (two clips at once, loudness) is mitigated as planned: the deck sends `mixGainsN` gains and one attenuation-only level target; unit and e2e tests check A and C at every 0.05 step. T-07-28 (undisclosed processing) is mitigated: the disclosure states the method, the excerpt length and each change in dB, all computed from the manifest.

## Next Phase Readiness

Ready for the plans that mount the deck on `/listen` (07-13 and later): they pass `methodDisclosure` and `stripExtras` (the band toggle) and read `data-listening` and `data-mix-gain` for specs. The `listen` URL key (`a`, `b`, `c`) can be driven from the same `defaultListening`, which now accepts any slot. The deck's keys, hint and switch are in the explore compare dialog already.

## Self-Check: PASSED

- FOUND: dashboard-next/tests/e2e/compare-three.spec.ts and every modified file listed in key-files.
- FOUND commits: 6e5df0c, dc7d2cd (ancestors of HEAD); `git rev-list --count` from the ledger base is 2.
