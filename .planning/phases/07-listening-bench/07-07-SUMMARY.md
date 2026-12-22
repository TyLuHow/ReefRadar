---
phase: 07-listening-bench
plan: 07
subsystem: ui
tags: [tokens, css, typography, tailwind, playwright, instrument-header]
status: complete

requires:
  - phase: 07-listening-bench
    provides: the /listen route and its surface root carrying data-listen (07-01)
provides:
  - the [data-listen] type remap (small 16, title 24, h1 display tiers fixed 40, slot letters 40, phone and medium readouts 24)
  - --size-ladder-list (360px) and --size-well-compare (230px, 232px inside the scope)
  - compare wells that read their desktop height from --size-well-compare
  - INSTRUMENT_HREFS.Listen = '/listen/'
affects: [07-08, 07-09, 07-10, 07-12, 07-13, 07-15, 07-18, 07-20]

actuals:
  tokens: 9000
  tasks: 3
  commits: 4
plan_head_before: 55057e6d96a6af61333702806f61a554347083d1
plan_head_after: a6e44ea9c7b1dab255e24b8480124dfb710710b6
commits: 4

tech-stack:
  added: []
  patterns:
    - "Unlayered [data-surface='instrument'][data-listen] rules override the inlined @theme utilities, because @theme inline emits no --text-* variable that a scope could remap"
    - "A data-slot-letter attribute is the scope hook for the CompareRow slot letter, whose size is an arbitrary-value class"

key-files:
  created:
    - dashboard-next/tests/e2e/listen-type-scale.spec.ts
  modified:
    - dashboard-next/src/styles/tokens.css
    - dashboard-next/src/features/instrument/CompareRow.tsx
    - dashboard-next/src/features/instrument/Spectrogram.tsx
    - dashboard-next/src/features/instrument/InstrumentHeader.tsx
    - dashboard-next/tests/unit/tokens.test.ts
    - dashboard-next/tests/unit/spectrogram.test.tsx
    - dashboard-next/tests/unit/composition-parts.test.tsx
    - dashboard-next/tests/e2e/explore-nav.spec.ts

key-decisions:
  - "Scope selectors read [data-surface='instrument'][data-listen] (both attributes on the surface root): tokens.test.ts requires every rule to name the instrument surface, and every data-listen root in the phase plans (listen layout, landing island, gallery card player) is also a surface root"
  - "The h1 tier remap covers .text-display-xl as well as .text-display-l, because BandSection renders its headline at display-xl, which is what the /listen h1 actually uses"
  - "The large Transport readout keeps 40 from sm: the scoped .text-title rule is unlayered and would otherwise beat the layered sm:text-h2, so a media-query rule hands the h2 size back for data-transport-size=large"
  - "--size-well-compare is the one size token declared twice (230 on the surface root, 232 in the scope); tokens.test.ts now asserts exactly that"

patterns-established:
  - "Phase 7 text sizes are scoped by unlayered rules named after the surface root, never by editing the Phase 4 role tokens"

requirements-completed: [LISTEN-05, LISTEN-06, LISTEN-01]

duration: 17 min
completed: 2026-12-21
---

# Phase 7 Plan 07: Listen type scale, layout tokens and header link Summary

**Inside `[data-listen]` /listen computes to four text sizes (h1 40, running text 16, medium and phone readouts 24, slot letters 40) with a 360 px ladder list and a 232 px compare well, while /explore keeps 14 px text and 230 px wells; the instrument header's Listen now opens /listen/.**

## Performance

- **Duration:** about 17 min
- **Tasks:** 3 (1 tracer, 1 auto, 1 TDD)
- **Files modified:** 9 (1 created, 8 modified)

## Accomplishments

- `tokens.css` gained one unlayered "Phase 7 listen scope" block: small takes the body size (16, line 1.5), title the lead size (24, line 1.2), `display-xl` and `display-l` a fixed 2.5rem, and `[data-slot-letter]` 2.5rem. A media-query rule gives the large Transport readout its h2 size (40) back from 640 px, so only the phone readout drops to 24. Nothing outside the scope changed.
- `--size-ladder-list: 360px` and `--size-well-compare: 230px` sit in the direction-independent surface block; the scope sets `--size-well-compare: 232px` and pads `[data-compare-strip]` 24 px.
- `CompareRow` (`WELL_BOX`) and the `Spectrogram` compare variant read `lg:h-(--size-well-compare)`; the 160 and 200 steps are untouched. `fixtures-compare.spec.ts` passes unchanged (Phase 4 wells still 230).
- `INSTRUMENT_HREFS.Listen` is `/listen/`; from /explore/ the Listen link lands on /listen/ with Listen marked `aria-current`. `Navbar.tsx` is untouched.

## Task Commits

1. **Task 1 (tracer): type scale scoped to data-listen** - `20566b2` (feat). Tracer gate in auto mode: the `<verify>` (tokens and semantic-tokens Vitest plus the e2e spec) was re-run end to end and passed before expansion.
2. **Task 2: ladder width and the scoped 232 compare well** - `2b77d97` (feat)
3. **Task 3 RED: header expectations point at /listen/** - `64bac19` (test). RED evidence: `composition-parts.test.tsx` "renders the wordmark, the four destinations as real links and a computed contract chip" failed on `expected { Listen: '/experience/', ... } to deeply equal { Listen: '/listen/', ... }`, the planned assertion; the other 12 tests in the file passed. Semantic assessment: the target test ran and failed for the intended reason (the shipped href). The `gsd check tdd-red-evidence` classifier was not run (the plan is `type: execute` with a per-task `tdd` flag and no `workflow.tdd_mode` gate).
4. **Task 3 GREEN: header Listen opens the Listening Bench** - `a6e44ea` (feat)

## Verification

- `npm test`: 2077 tests pass; `npm run typecheck` clean; `npm run lint` 0 errors (19 pre-existing warnings).
- E2E through the scratchpad config (local Chromium, one worker): `listen-type-scale`, `explore-nav`, `fixtures-compare`, `fixtures-compositions`, `fixtures-transport`, `listen-bands`, `explore-bench` and `legacy-isolation` all pass (114 tests in the last combined run, plus `fixtures-compare` earlier).
- Acceptance: `data-listen` count in tokens.css 8 (>= 1); `size-ladder-list` 1 (>= 1); `'/listen/'` in InstrumentHeader 1 (>= 1); `Listen: '/experience/'` 0; `git diff --name-only` of `Navbar.tsx` against the plan base prints nothing.
- Not run locally: Docker-pinned visual baselines (never generated locally; compared in CI by 07-20).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Scope selectors name the instrument surface**
- **Found during:** Task 1
- **Issue:** `tokens.test.ts` ("every style rule is scoped to an instrument surface") rejected bare `[data-listen] ...` selectors; the plan says that test must still pass.
- **Fix:** every rule is written `[data-surface='instrument'][data-listen] ...` (both attributes sit on the same root element in every planned use).
- **Files modified:** dashboard-next/src/styles/tokens.css
- **Commit:** 20566b2

**2. [Rule 1 - Bug] The h1 uses `display-xl`, not `display-l`**
- **Found during:** Task 1
- **Issue:** the plan names `.text-display-l` as the h1 tier, but `BandSection` renders its headline at `text-display-xl`, so remapping only `display-l` would leave the /listen h1 at the fluid clamp.
- **Fix:** both `.text-display-xl` and `.text-display-l` map to a fixed 2.5rem inside the scope. The e2e spec asserts the h1 at 40 px.
- **Commit:** 20566b2

**3. [Rule 1 - Bug] `@theme inline` emits no `--text-*` variable**
- **Found during:** Task 1
- **Issue:** referencing `var(--text-body)` and similar in the scope rules would resolve to nothing at runtime.
- **Fix:** the role values (1rem/1.5, 1.5rem/1.2, 2.5rem/1.1) are written out with a comment saying why.
- **Commit:** 20566b2

**4. [Rule 3 - Blocking] Tests that pin the old values updated on purpose**
- **Found during:** Task 2
- **Issue:** `tokens.test.ts` requires every `--size-*` token to be declared once, a multiple of 4 and listed in its table; `spectrogram.test.tsx` pins the class `lg:h-[230px]`.
- **Fix:** `--size-ladder-list: 360` joined the table; `--size-well-compare` has its own test (230 on the surface root, 232 only under the `[data-listen]` rule, declared twice by design); the spectrogram test expects `lg:h-(--size-well-compare)`.
- **Files modified:** dashboard-next/tests/unit/tokens.test.ts, dashboard-next/tests/unit/spectrogram.test.tsx
- **Commit:** 2b77d97

**5. [Rule 3 - Blocking] The /explore 14 px check uses every `.text-small`**
- **Found during:** Task 1
- **Issue:** the plan suggests the contract chip, which is `text-eyebrow` (12 px), not `text-small`.
- **Fix:** the spec asserts that every `.text-small` on /explore computes to 14 px (and that at least one exists).
- **Commit:** 20566b2

**Total deviations:** 5 auto-fixed (2 bugs, 3 blocking). **Impact:** none on scope; the plan's outcome is as written, with the h1 remap slightly wider than named.

## Known Stubs

None.

## Threat Flags

None. T-07-19 (unintended restyle) is mitigated: every new rule sits under the `[data-listen]` scope except the two surface-root size tokens, and `listen-type-scale.spec.ts` proves /explore keeps 14 px text and 230 px wells.

## Next Phase Readiness

Ready for 07-08 and the plans that lay out the compare strip and ladder: `--size-ladder-list`, `--size-well-compare` and the compare strip padding are in place. Plans that add `data-listen` roots must keep the attribute on the `[data-surface='instrument']` element itself.

## Self-Check: PASSED

- FOUND: dashboard-next/tests/e2e/listen-type-scale.spec.ts
- FOUND commits: 20566b2, 2b77d97, 64bac19, a6e44ea (all ancestors of HEAD)
