---
phase: 07-listening-bench
plan: 23
subsystem: ui
tags: [url-state, nuqs, share-link, chooser, listbox, history, playwright, vitest]
status: complete

requires:
  - phase: 07-listening-bench
    provides: FeaturedPlayer with an optional excerptId, the facts block with its right column kept for the chooser, SourceLine (07-08); three ladder excerpts in the manifest (07-06); CompareDeck defaultListening A/B/C (07-09)
provides:
  - url-state.ts (listenParsers for clip, cmp, listen, rung and bands; LISTEN_DEFAULTS; parseClip, parseCmp, sanitizeListenUrl, chooserExcerpts; useListenUrl)
  - copy.ts (the /listen strings: eyebrow, headline, NO_RECORDING, CHOOSER_LABEL, noRecordingWithId, playbackStopped, optionText, countryFromSiteId)
  - RecordingChooser, the Choose a recording listbox
  - ListenFeatured, the featured player wired to the address
affects: [07-10, 07-13, 07-15, 07-17, 07-20, 07-21]

actuals:
  tokens: 21000
  tasks: 2
  commits: 3
plan_head_before: 32280d9791b40e7c12e7b8d630e15cd49e187b26
plan_head_after: b75e4a7c386c2f768ec2e545839f0022cf58d1ee
commits: 3

tech-stack:
  added: []
  patterns:
    - "A parser that resolves instead of stores: a bare site id parses to its excerpt id, an unreadable value parses to null (the default), and one pure function compares the raw query text with the canonical serialisation to decide what the one cleanup replace must rewrite"
    - "The dropped-id notice outlives the cleanup that finds it (the address no longer carries the id), so it sits in a tiny external store read through useSyncExternalStore, not in component state set from an effect"
    - "FeaturedPlayer stays prop-driven (excerptId, bands, onBandsChange, notice, onChooseClip, placeOf) so it renders without nuqs; ListenFeatured is the connected wrapper the page uses"

key-files:
  created:
    - dashboard-next/src/features/listen/url-state.ts
    - dashboard-next/src/features/listen/copy.ts
    - dashboard-next/src/features/listen/RecordingChooser.tsx
    - dashboard-next/tests/unit/listen-url.test.ts
    - dashboard-next/tests/e2e/listen-url.spec.ts
  modified:
    - dashboard-next/src/features/listen/FeaturedPlayer.tsx
    - dashboard-next/src/features/listen/ListenPage.tsx
    - dashboard-next/src/features/listen/index.ts

key-decisions:
  - "Choose a recording lists all twelve committed excerpts (nine reference, three same-minute ladder clips marked 'Ladder clip'), following the caller's note after 07-06 and RESEARCH open question 3; the plan text and UI-SPEC say nine. clip and cmp accept ladder excerpt ids for the same reason, and a bare site id still resolves to a reference excerpt, never a ladder one"
  - "FEATURED_EXCERPT_ID moved into url-state.ts (it is the default clip) and is re-exported from FeaturedPlayer, so the import cycle FeaturedPlayer to url-state to FeaturedPlayer does not exist and every existing import keeps working"
  - "The cleanup is the one place several keys are written in one call (history replace); every ordinary setter writes one key, and clip and cmp are the only pushes"
  - "A page address that spells out a default (for example the featured clip id) is rewritten once to omit it, the same rule /explore applies"
  - "The place in an option is the contract's location_label once loaded, else the country from the site-id prefix; copy.ts holds the prefix table"

patterns-established:
  - "data-live-region=clip-changed marks the featured player's stop announcement; data-testid=listen-notice marks the dropped-id notice"

requirements-completed: [LISTEN-04, LISTEN-05, LISTEN-06]

coverage:
  - id: D1
    description: "Opening /listen/?clip=ind_D1&bands=high in a fresh context loads the ind_D1 clip with High alone pressed, and the address is rewritten once to the excerpt id with bands kept"
    requirement: LISTEN-04
    verification:
      - kind: e2e
        ref: "dashboard-next/tests/e2e/listen-url.spec.ts#listen url: a bare site id and the bands key load that clip with High alone, and the address names the excerpt"
        status: pass
    human_judgment: false
  - id: D2
    description: "An id with no recording is dropped from the address and reported as 'No recording with the id “{id}”.' as a polite status in plain text, truncated to 40 characters, never as HTML"
    requirement: LISTEN-05
    verification:
      - kind: e2e
        ref: "dashboard-next/tests/e2e/listen-url.spec.ts#listen url: an id with no recording is dropped from the address and reported as text"
        status: pass
      - kind: e2e
        ref: "dashboard-next/tests/e2e/listen-url.spec.ts#listen url: a value that looks like markup is shown as text, truncated, never as HTML"
        status: pass
      - kind: unit
        ref: "dashboard-next/tests/unit/listen-url.test.ts#sanitizeListenUrl"
        status: pass
    human_judgment: false
  - id: D3
    description: "A copied address opened in a fresh browser context restores clip, comparison set, listened clip, rung and bands, with cmp rewritten to excerpt ids and cv untouched"
    requirement: LISTEN-06
    verification:
      - kind: e2e
        ref: "dashboard-next/tests/e2e/listen-url.spec.ts#listen url: a copied address opened in a fresh context restores clip, comparison set, listened clip, rung and bands"
        status: pass
    human_judgment: false
  - id: D4
    description: "Parsers: defaults omitted, clip and cmp push, listen, rung and bands replace, one key per write, cv never read or written, a clip already shown adds no history entry"
    requirement: LISTEN-05
    verification:
      - kind: unit
        ref: "dashboard-next/tests/unit/listen-url.test.ts#the keys"
        status: pass
      - kind: unit
        ref: "dashboard-next/tests/unit/listen-url.test.ts#history: push for clip and cmp, replace for listen, rung and bands"
        status: pass
    human_judgment: false
  - id: D5
    description: "Choose a recording lists every committed excerpt once (ladder clips marked), choosing one pushes a single history entry, loads the clip, Back restores the previous clip, and 'Playback stopped. Clip changed to {id}.' is announced only when a clip was playing"
    requirement: LISTEN-04
    verification:
      - kind: unit
        ref: "dashboard-next/tests/unit/listen-url.test.ts#RecordingChooser (Choose a recording)"
        status: pass
      - kind: e2e
        ref: "dashboard-next/tests/e2e/listen-url.spec.ts#listen url: choosing a recording pushes one history entry, loads the clip, and Back restores the previous one"
        status: pass
      - kind: e2e
        ref: "dashboard-next/tests/e2e/listen-url.spec.ts#listen url: choosing a recording while one plays stops it and says so"
        status: pass
    human_judgment: false
  - id: D6
    description: "How the list reads at 1024, 768 and 390 px (five rows, internal scroll, two-column facts block) and the visual baselines"
    requirement: LISTEN-04
    verification: []
    human_judgment: true
    rationale: "Docker-pinned visual baselines are never generated locally and the layout spec (listen-layout.spec.ts) belongs to a later plan; the specs here assert roles, text and history, not pixels"

duration: about 45 min
completed: 2026-12-22
---

# Phase 7 Plan 23: /listen address and Choose a recording Summary

**/listen now keeps its clip, comparison set, listened clip, rung and bands in a readable nuqs address (defaults omitted, clip and cmp push, the rest replace, a bare site id rewritten once, a bad id dropped with a plain-text notice) and the featured player has a "Choose a recording" list of all twelve committed excerpts that pushes one history entry and says when it stopped playback.**

## Accomplishments

- **url-state.ts.** `listenParsers` (clip, cmp, listen, rung, bands) over `createParser` and `parseAsStringLiteral`. `parseClip` resolves an excerpt id or a bare site id (to that site's first reference excerpt) and returns null otherwise; `parseCmp` resolves two or three ids in slot order, drops and reports unknown or repeated ones, cuts a fourth, and the parser falls back to the default trio under two. `sanitizeListenUrl(raw)` compares the address text with the canonical serialisation and returns one patch plus the first dropped id's notice; `useListenUrl()` runs it once on mount with a single replace and exposes `clip`, `cmp`, `listen`, `rung`, `bands`, `notice` and one-key setters. `cv` is not in the parsers, so nothing reads, writes or removes it (checked by a unit test and by the e2e restore, where `cv=1` survives).
- **copy.ts.** The /listen strings and builders: eyebrow, headline, the empty state, "Choose a recording", `noRecordingWithId` (through `echoValue`), `playbackStopped`, `optionText`, and a prefix-to-country table for options shown before the contract loads. No counts, levels, distances or dates are typed.
- **Featured wiring.** `FeaturedPlayer` takes `excerptId`, `bands`, `onBandsChange`, `notice`, `onChooseClip` and `placeOf`; `ListenFeatured` (used by `ListenPage`) feeds it from `useListenUrl()` and the contract's `location_label`. Absent `bands` means both bands; one pressed band writes `bands`, both remove it. The notice renders under the heading as `role="status"` text.
- **RecordingChooser.** A single-selection kit `Listbox` named "Choose a recording" in the facts block's right column: `StatusMark`, the site id in the data face, "{Place} · {recorded date}" muted, "Ladder clip" on the three ladder clips; five-row-tall list with internal scroll. Choosing a different row calls `onChoose(id)`; the player pushes `clip` (the engine is disposed by the new clip identity, so playback stops and nothing starts by itself) and, only if it was playing, announces "Playback stopped. Clip changed to {id}." in a polite status region.

## Task Commits

1. **Task 1 (tracer): the address carries clip and bands, a bad id is reported** - `d9cb5be` (feat). Tracer gate in auto mode: the `<verify>` (typecheck plus the e2e specs) was green end to end before Task 2, so "Tracer verified end-to-end, expanding" applied.
2. **Task 2 RED: failing chooser tests and the address tests** - `4012310` (test)
3. **Task 2 GREEN: Choose a recording with history and the stop announcement** - `b75e4a7` (feat)

## TDD Notes (Task 2)

Task 2 carries `tdd="true"` but its parser and cleanup behaviour already existed from the tracer (Task 1 had to ship `url-state.ts` whole for the one-way contract). The RED commit `4012310` therefore holds 25 tests of which only the four chooser tests could fail: they failed on their assertions (no `listbox` or `option` found) against an empty `RecordingChooser` stub committed with them; the 21 address tests passed on arrival. They were pinned to the Task 1 behaviour and the whole file passes in GREEN (25 of 25). The `tdd-red-evidence` classifier was not run (plan is `type: execute`, `workflow.tdd_mode` is off).

## Verification

- `npm run typecheck` clean; `npm run lint` 0 errors (19 pre-existing warnings, none in this plan's files); `node scripts/check-feature-fence.mjs` OK; `npm test` 118 files, 2180 tests pass.
- Playwright (scratchpad config, `--workers=1`): `listen-url` (7), `listen-featured`, `listen-bands`, `listen-playback`, `listen-type-scale`, `a11y`, `routes`, `audio-surfaces` - 46 of 46 pass.
- Acceptance: `grep -c useListenUrl FeaturedPlayer.tsx` is 2 (at least 1); `listen-url.test.ts` has tests for every behaviour bullet; `listen-url.spec.ts` proves the fresh-context restore of every key and the push history for clip.
- Not run locally: the Docker-pinned visual baselines (compared in CI by 07-20). The /listen facts block now draws the list, so those baselines change on purpose.

## Deviations from Plan

### Auto-fixed Issues

**1. [Caller instruction, supersedes plan text] The list holds twelve excerpts, not nine**
- **Found during:** Task 2
- **Issue:** the plan's truth and UI-SPEC say "the nine reference excerpts (never a ladder duplicate)", written before 07-06 added three ladder excerpts; RESEARCH open question 3 recommends listing all twelve with the ladder ones marked, and the orchestrator's prompt asked for exactly that.
- **Fix:** `chooserExcerpts()` is the nine reference excerpts in manifest order followed by the three `surface: "ladder"` clips, each marked "Ladder clip"; `clip` and `cmp` accept ladder excerpt ids; a bare site id still resolves to a reference excerpt. The unit and e2e tests read the count from the manifest, so they follow it either way. If the owner wants the nine-only list, change `chooserExcerpts()` and the "Ladder clip" assertions.
- **Files modified:** url-state.ts, RecordingChooser.tsx, copy.ts, tests
- **Commit:** d9cb5be, b75e4a7

**2. [Rule 3 - Blocking] State-in-effect lint rule and the dropped-id notice**
- **Found during:** Task 1
- **Issue:** `react-hooks/set-state-in-effect` rejected keeping the notice in `useState` set by the cleanup effect.
- **Fix:** the notice lives in a small module-level store read through `useSyncExternalStore`; the first mount of the hook always sets it (including to null).
- **Commit:** d9cb5be

**3. [Rule 3 - Blocking] FEATURED_EXCERPT_ID moved to url-state.ts**
- **Issue:** url-state needs the default clip and FeaturedPlayer needs `useListenUrl`, which would be an import cycle.
- **Fix:** the constant is defined in url-state.ts and re-exported from FeaturedPlayer.tsx (and the barrel), so existing imports are unchanged.
- **Commit:** d9cb5be

**4. [Plan interpretation] `ListenFeatured` wrapper and a prop-driven `FeaturedPlayer`**
- The plan says FeaturedPlayer reads `useListenUrl().clip`. `tests/unit/source-line.test.tsx` renders `FeaturedPlayer excerptId={null}` without a nuqs adapter, which would throw if FeaturedPlayer called the hook itself. `ListenFeatured` (same file, `useListenUrl` appears twice in FeaturedPlayer.tsx) is the connected component and `FeaturedPlayer` takes the values as props.

**Total deviations:** 1 caller-driven change, 2 blocking fixes, 1 interpretation. **Impact:** none on scope; the list size is the one visible difference from the plan text.

## Deferred Issues

None from this plan. The `cmp`, `listen` and `rung` keys are parsed, validated, cleaned and restored here but nothing on /listen reads them yet: the compare deck, the "Listening to" switch and the ladder are wired to them by later plans (CompareDeck's `defaultListening` of A, B or C maps to `listen`).

## Known Stubs

None.

## Threat Flags

None. T-07-20 is mitigated (parsers accept only manifest ids and enum values; the dropped id goes through `echoValue` and renders as a React text node, asserted by a unit test and by an e2e that sends `<img onerror>` text). T-07-22 is mitigated (only ids and enum values are written; `cv` is outside the parsers, and the e2e restore keeps `cv=1`).

## Self-Check: PASSED

- Created files found: url-state.ts, copy.ts, RecordingChooser.tsx, listen-url.test.ts, listen-url.spec.ts.
- Commits `d9cb5be`, `4012310`, `b75e4a7` are on `redesign/v2-discovery`.
