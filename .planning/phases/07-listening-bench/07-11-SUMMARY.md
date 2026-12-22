---
phase: 07-listening-bench
plan: 11
subsystem: ui
tags: [bands, legacy-experience, web-audio, source-line, attribution, playwright, vitest]
status: complete

requires:
  - phase: 07-listening-bench
    provides: BAND_TABLE, BandId, bandEdgesForSelection and buildBandGraph (07-01); sourceLineText (07-08); formatBandRange Hz form, playingLine and NO_WEB_AUDIO_NOTE (07-10, 07-22)
provides:
  - LegacyBandToggles (two pills from BAND_TABLE, playing line, citation line, last band stays on)
  - useDemoAudio and useLocationAudio filtering through buildBandGraph, activeBands as Set<BandId> of low and high
  - one source line per clip on the /experience demo, compare and sample players
  - the sample view playing the committed manifest path through the band graph, with a plain-playback fallback
affects: [07-20, 07-21, 07-25, 07-26]

actuals:
  tokens: 13866
  tasks: 3
  commits: 4
plan_head_before: cad23e6d0fc680bd27c9cc0a9ea5a33a64e740a6
plan_head_after: 716cb3ae63c95cb6cdfed8cc4df140355f7dca53
commits: 4

tech-stack:
  added: []
  patterns:
    - "A legacy component takes its data and filters from src/features/instrument and keeps its own look; the fence stays one-way"
    - "The analyser sits before the band graph, so anything drawn from it shows the whole recording"
    - "A media element is routed into the band graph inside the first press; if that fails the toggles are removed, so no line claims an isolation that is not happening"

key-files:
  created:
    - dashboard-next/src/components/audio/LegacyBandToggles.tsx
    - dashboard-next/tests/unit/legacy-band-toggles.test.tsx
    - .planning/phases/07-listening-bench/deferred-items.md
  modified:
    - dashboard-next/src/components/experience/useDemoAudio.ts
    - dashboard-next/src/components/experience/DemoState.tsx
    - dashboard-next/src/components/experience/useLocationAudio.ts
    - dashboard-next/src/components/experience/LocationCompare.tsx
    - dashboard-next/src/app/experience/page.tsx
    - dashboard-next/tests/e2e/audio-surfaces.spec.ts
    - dashboard-next/tests/unit/location-compare.test.tsx

key-decisions:
  - "The sample view plays getExcerpt(id).url_path, not the API's presigned audio_url; an id with no manifest excerpt gets no player, so unattributed audio is never played"
  - "When creating the audio context throws on press, the sample view drops the toggles and shows the no-Web-Audio note, the same as a browser without Web Audio"
  - "The play error no longer says the link may have expired: the recording is a committed same-origin file"
  - "Region sound-source notes are not shown on the legacy /experience pages (planner assumption, still to be confirmed by the owner): those pages retire in Phase 17 and audio-surfaces.spec.ts bans species words on them"

patterns-established:
  - "data-legacy-band-toggles, data-legacy-band-playing, data-legacy-band-citation and data-live-region=legacy-band-refusal mark the legacy band pieces for specs"
  - "data-source-line with data-site marks each clip's source line on the legacy players"

requirements-completed: []

coverage:
  - id: D1
    description: "Legacy demo, compare and sample players show two toggles, 'Low, 50 to 800 Hz' and 'High, 2 to 7 kHz', with no species, behaviour or guild word, and the last band cannot be turned off"
    requirement: LISTEN-04
    verification:
      - kind: unit
        ref: "dashboard-next/tests/unit/legacy-band-toggles.test.tsx"
        status: pass
      - kind: e2e
        ref: "dashboard-next/tests/e2e/audio-surfaces.spec.ts#keepOnlyHigh"
        status: pass
    human_judgment: false
  - id: D2
    description: "Each legacy player shows the playing line and the citation line with two DOI links"
    requirement: LISTEN-04
    verification:
      - kind: e2e
        ref: "dashboard-next/tests/e2e/audio-surfaces.spec.ts#expectCitedToggles"
        status: pass
    human_judgment: false
  - id: D3
    description: "Each playing clip shows one source line with site, dataset, recorded time, DOI and licence"
    requirement: LISTEN-02
    verification:
      - kind: unit
        ref: "dashboard-next/tests/unit/location-compare.test.tsx#shows one source line per playing clip under its description (07-11)"
        status: pass
      - kind: e2e
        ref: "dashboard-next/tests/e2e/audio-surfaces.spec.ts#expectSourceFacts"
        status: pass
    human_judgment: false
  - id: D4
    description: "The sample view requests nothing before a press, then plays the committed path; without Web Audio, or when the context cannot start, it plays the plain element with one note and no toggles"
    requirement: LISTEN-02
    verification:
      - kind: e2e
        ref: "dashboard-next/tests/e2e/audio-surfaces.spec.ts#Legacy sample view bands and source (07-11)"
        status: pass
      - kind: e2e
        ref: "dashboard-next/tests/e2e/gallery.spec.ts#/experience sample view"
        status: pass
    human_judgment: false
  - id: D5
    description: "What each band alone sounds like on the legacy players, and how the new lines read"
    requirement: LISTEN-04
    verification: []
    human_judgment: true
    rationale: "Headless Chromium has no listener; Docker-pinned visual baselines are not generated locally (07-20 regenerates them in CI, 07-21 records the change)"

duration: about 20 min across two sessions
completed: 2026-12-22
---

# Phase 7 Plan 11: Legacy /experience players on the one cited band table Summary

**The /experience demo, location compare and sample view now filter through the production band graph over the cited table, name their bands "Low, 50 to 800 Hz" and "High, 2 to 7 kHz" with links to Lamont et al. 2021 and Williams et al. 2022, and show each clip's site, dataset, recorded time, DOI and licence.**

## Performance

- **Duration:** about 20 min of agent time, in two sessions (the first ended mid-plan, after the third commit)
- **Completed:** 2026-12-22
- **Tasks:** 3 (1 tracer, 1 auto, 1 TDD)
- **Files:** 10 (3 created, 7 modified)

## Accomplishments

- **LegacyBandToggles:** legacy pills built from `BAND_TABLE`, the playing line, the citation line with DOI links through `safeHttpsUrl(doiUrl(doi))`; pressing the only pressed band changes nothing and announces "At least one band stays on."
- **useDemoAudio and useLocationAudio:** the lowpass 800, bandpass 2000 and highpass 3500 filters are gone. Both wire merger, analyser, `buildBandGraph`, destination, and re-apply the chosen band on replay. Neither defines a band edge.
- **DemoState and LocationCompare:** the shared toggles, and a source line under each track from `sourceLineText`.
- **Sample view:** plays the manifest's same-origin path, creates the context inside the first press, shows the toggles and the source line. Without Web Audio, or if the context cannot start, the element plays unfiltered with one note.

## Task Commits

1. **Task 1 (tracer): legacy demo on the cited band graph with source lines** - `ab52ac4` (feat). Tracer gate in auto mode: typecheck and audio-surfaces.spec.ts passed before Task 2.
2. **Task 2: legacy location compare on the one table with per-track source lines** - `5a239b0` (feat)
3. **Task 3: unit tests for the legacy toggles** - `9d752a4` (test)
4. **Task 3: sample view through the cited bands from the committed path** - `716cb3a` (feat)

## TDD Notes (Task 3)

Task 3 carries `tdd="true"`, but its behaviour list describes `LegacyBandToggles`, which Task 1 had to build for the end-to-end path. `9d752a4` therefore passed on arrival (9 of 9); it is not a RED commit. The one new behaviour added in the second session (the context that cannot start) was run red first: the toggles were still shown (expected 0, received 1), then green after the fix. That red run was not committed on its own. The `tdd-red-evidence` classifier was not run (plan is `type: execute`).

## Verification

- `npm test`: 124 files, 2241 tests pass (run twice on the final code). One earlier run, cut off when the first session ended, reported 1 failure of 2241; its name was not captured and it did not recur.
- `npm run typecheck` clean; `npm run lint` 0 errors (19 warnings, as before this plan); feature fence and contract fence OK.
- Playwright (scratchpad config, `--workers=1`): `audio-surfaces` and `gallery` 18 of 18; `a11y`, `routes`, `legacy-isolation`, `legacy-hover`, `ambient-removed`, `reduced-motion`, `analysis-flow`, `token-bridge` and `maps` 116 of 116.
- Acceptance greps: `buildBandGraph` in useDemoAudio.ts is 4; `createBiquadFilter` is 0 in useDemoAudio.ts and useLocationAudio.ts.
- Throwaway screenshots of the three players at 390 and 1440 px: no horizontal overflow.
- Not run: the Docker-pinned visual baselines. The /experience screenshots change on purpose (07-20).
- The live analyser stays before the band graph. No page currently draws it, so "spectrograms keep showing the whole recording" holds by wiring and has no visual test.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] Toggles stayed on screen when the audio context could not start**
- **Found during:** Task 3, review of the uncommitted work in the second session
- **Issue:** if `new AudioContext()` threw on press, the clip played unfiltered while the toggles and playing line could still claim one band.
- **Fix:** the sample view switches to the no-Web-Audio state; a new e2e case covers it.
- **Files modified:** src/app/experience/page.tsx, tests/e2e/audio-surfaces.spec.ts
- **Commit:** 716cb3a

**2. [Plan interpretation] Play error text**
- "The link may have expired" no longer applies to a committed file; the line now reads "This recording could not be played. Reload the page to try again."

**Total deviations:** 2 (1 missing-critical, 1 interpretation). **Impact:** none on scope.

## Deferred Issues

Logged in `deferred-items.md`:
- The demo still mentions a "moving background" that Phase 3 removed.
- Legacy muted text, used by the new lines as the plan asked, is about 2.7:1; `a11y.spec.ts` excludes contrast on `/experience`.

## Known Stubs

None.

## Threat Flags

None. T-07-25 (both specs pass), T-07-26 (labels and edges come only from `BAND_TABLE`; banned words asserted on all three players) and T-07-54 (manifest path, asserted) are mitigated. No package was installed.

## Next Phase Readiness

- `ControlsPanel` (the /experience results view) still imports the old `FrequencyBands` table in a band branch that never renders, because the page passes no `audioPlayback`; 07-26 re-points it and deletes `useAudioPlayback.ts`.
- `/dashboard/compare` gets the same treatment in 07-25.
- LISTEN-02 and LISTEN-04 are left Pending in REQUIREMENTS.md: both say "every surface", and 07-25 and 07-26 are still to come.
- For the owner: the region sound-source notes are not on the legacy pages (planner assumption).

## Self-Check: PASSED

- Files found: LegacyBandToggles.tsx, legacy-band-toggles.test.tsx, deferred-items.md.
- Commits `ab52ac4`, `5a239b0`, `9d752a4`, `716cb3a` are ancestors of HEAD; `git rev-list --count` from the ledger base is 4.
