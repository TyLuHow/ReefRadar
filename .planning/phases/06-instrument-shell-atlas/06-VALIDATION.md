---
phase: 6
slug: instrument-shell-atlas
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
status: validated
nyquist_compliant: true
wave_0_complete: true
created: 2026-10-18
---

# Phase 6 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution. Derived from `06-RESEARCH.md` § Validation Architecture.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 5.0.3 + Testing Library (unit); Playwright 1.63.0 + @axe-core/playwright 4.13.0 (e2e, fixture-mocked); Docker-pinned Playwright visual (`PW_VISUAL=1`) |
| **Config file** | `dashboard-next/vitest.config.ts`, `dashboard-next/playwright.config.ts` |
| **Quick run command** | `cd dashboard-next && npx vitest run tests/unit/explore-*.test.ts` |
| **Full suite command** | `cd dashboard-next && npm run lint && npm run typecheck && npm test && node ../scripts/check-feature-fence.mjs && node ../scripts/check-contract-fence.mjs && npx playwright test --project=e2e tests/e2e/explore` |
| **Estimated runtime** | ~30 s quick; ~6–10 min full (build + e2e) |

---

## Sampling Rate

- **After every task commit:** `npx vitest run tests/unit/explore-*.test.ts` plus the touched unit file
- **After every plan wave:** lint + typecheck + `npm test` + both fence scripts
- **Before `/gsd-verify-work`:** full suite green, plus `e2e` project (`explore*.spec.ts`, `reduced-motion`, `legacy-isolation`, touched `fixtures-*`), CI visual job green after baseline dispatch
- **Max feedback latency:** 30 seconds (unit)

---

## Per-Task Verification Map

Task IDs are filled by the planner; the requirement → test map below is the contract each task must hook into.

| Requirement | Behavior | Test Type | Automated Command | File Exists | Status |
|-------------|----------|-----------|-------------------|-------------|--------|
| ATLAS-01 | Select from map/table/nearest list updates ring, Inspector, Bench together; focus never moves; live region text | e2e | `npx playwright test --project=e2e tests/e2e/explore.spec.ts -g "selection sync"`; `explore-keyboard.spec.ts` | yes | ✅ green |
| ATLAS-02 | Hexagons below zoom 6, sites above; fly-to; deterministic offsets incl. hexagon collisions, leader lines | unit + e2e | `npx vitest run tests/unit/explore-offsets.test.ts`; `explore.spec.ts -g "semantic zoom"` | yes | ✅ green |
| ATLAS-02 | Reduced motion: tokens 0 ms, `jumpTo` instead of `easeTo` | e2e | `reduced-motion.spec.ts` (extended) | yes | ✅ green |
| ATLAS-03 | Lens morph; ring persists; tray count = sites with `projection === null`; method line = contract values | e2e + unit | `explore.spec.ts -g "lens"`; `explore-copy.test.ts` | yes | ✅ green |
| ATLAS-04 | Dashed encoding + "Location only" word in map, table, legend, tray; computed counts | unit + e2e | `explore-filters.test.ts`; `explore.spec.ts` | yes | ✅ green |
| ATLAS-05 | Facet counts ignore own facet; Include/Exclude; zero rows disabled; equals brute force; shared by map and table | unit + e2e | `npx vitest run tests/unit/explore-filters.test.ts`; `explore.spec.ts -g "filters"` | yes | ✅ green |
| ATLAS-06 | Table sort in URL; one tab stop; arrows/Home/End/Enter | e2e + unit | `explore-keyboard.spec.ts`; `data-table.test.tsx` (extended) | yes | ✅ green |
| ATLAS-07 | Inspector provenance (label, assigner, DOI, licence); nearest list rank-only = numpy reference for 48 sites, excludes self, no `%` | unit | `npx vitest run tests/unit/explore-nearest.test.ts` | yes | ✅ green |
| ATLAS-07 | Embeddings loader rejects wrong sha256 / size / dtype | unit | `npx vitest run tests/unit/contract-client.test.ts` (extend) | yes | ✅ green |
| ATLAS-08 | Four destinations; 390 px Menu `aria-expanded`, focus trapped, Escape closes + restores focus | e2e + unit | `explore-nav.spec.ts`; `conditional-shell.test.tsx` (extend) | yes | ✅ green |
| PERSIST-01 | Parsers round-trip; defaults omitted; push vs replace per key; invalid dropped; camera rounding | unit | `npx vitest run tests/unit/explore-url.test.ts` | yes | ✅ green |
| PERSIST-01 | Copied URL in fresh context restores view/lens/filters/selection/cmp/zoom; Back undoes selection not pan | e2e | `explore-url.spec.ts` | yes | ✅ green |
| Integrity / tokens / fence | No typed counts or banned claims; no raw hex/font/radius in explore; no `@/components` imports | unit/CI | `copy-claims.test.ts`, `explore-copy.test.ts`, `semantic-tokens.test.ts` (+dirs), fence scripts | yes | ✅ green |
| A11y / targets | axe zero serious/critical across 7 states at 1440 and 390; ≥44 px except E-1 marks | e2e | `explore-a11y.spec.ts`; `explore-targets.spec.ts` | yes | ✅ green |
| Legacy | `/sites`, `/dashboard/map` load; 33 legacy baselines unchanged | unit + e2e | `legacy-baselines.test.ts`; `legacy-isolation.spec.ts` (+`/explore`) | yes | ✅ green |
| Visual (SC 5) | 1440/1024/768/390: place+selected, sound, table, cluster, empty | visual | `PW_VISUAL=1 npx playwright test --project=explore-shots` (Docker/CI) | yes | ✅ green |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

### Planner task map (filled by gsd-planner, 2026-10-18)

| Requirement / gate | Plan.Task that creates or extends the test |
|--------------------|--------------------------------------------|
| ATLAS-01 selection sync | 06-01.T2 (tracer: map), 06-11.T3 (map, table, nearest list), 06-12.T1 (Bench follows) |
| ATLAS-01 focus never moves, live region | 06-01.T2, 06-03.T3, 06-07.T1 |
| ATLAS-02 semantic zoom, offsets, hexagon collisions | 06-05.T1, 06-05.T2 (explore-offsets.test.ts), 06-05.T3 |
| ATLAS-02 reduced motion (tokens 0 ms, jumpTo) | 06-05.T1 (fly token), 06-09.T1 (morph token), 06-17.T2 (reduced-motion.spec.ts) |
| ATLAS-03 lens morph, tray, method line | 06-09.T1, 06-09.T2 (explore-geometry.test.ts), 06-09.T3; 06-17.T3 (explore-copy.test.ts) |
| ATLAS-04 dashed encoding, Location only, computed counts | 06-01.T2, 06-04.T2/T3, 06-09.T3, 06-11.T1 |
| ATLAS-05 facet counts, Include/Exclude, shared map and table | 06-04.T1, 06-04.T2 (explore-filters.test.ts), 06-04.T3 |
| ATLAS-06 table sort in URL, keyboard | 06-11.T2 (data-table.test.tsx), 06-11.T3 (explore-keyboard.spec.ts) |
| ATLAS-07 Inspector provenance | 06-01.T2, 06-06.T1/T2, 06-08.T1/T2/T3 |
| ATLAS-07 nearest = numpy reference, embeddings loader rejects tampering | 06-10.T1, 06-10.T2 (explore-nearest.test.ts, contract-client.test.ts, contract-embeddings.test.tsx) |
| ATLAS-08 four destinations, mobile menu | 06-14.T1/T2 (explore-nav.spec.ts); 06-01.T3 (conditional-shell.test.tsx) |
| PERSIST-01 parsers, push vs replace, sanitize, rounding | 06-03.T2 (explore-url.test.ts) |
| PERSIST-01 fresh-context restore, history deltas | 06-03.T1 (selection + camera), 06-17.T1 (every key) |
| Integrity / tokens / fence | 06-01.T3 (SCAN_DIRS), 06-17.T3 (explore-copy.test.ts); fence scripts in every plan's verification |
| A11y / targets | 06-15.T2 (fixtures, three directions), 06-17.T2 (explore-a11y.spec.ts, explore-targets.spec.ts) |
| Legacy | 06-14.T1 (Navbar untouched), 06-17.T2 (legacy-isolation.spec.ts), legacy-baselines.test.ts in 06-11, 06-16, 06-18 |
| Visual (SC 5) | 06-16.T1/T2 (explore-shots project), 06-18.T1 (dispatch), 06-18.T2 (explore-baselines.test.ts), 06-18.T3 (owner review) |
| Wave 0 spikes | A1 and A3 in 06-01.T2; A3 confirmed on the real swap in 06-11.T3; A5 in 06-03.T1/T2 |

Note: `tests/unit/explore-baselines.test.ts` lands in 06-18 after the dispatch, not in Wave 0: a guard expecting baselines that do not exist yet would fail the web job, and the visual job (which needs the web job) could then never regenerate them.

---

## Wave 0 Requirements

- [x] Unit gates: `tests/unit/explore-url.test.ts`, `explore-filters.test.ts`, `explore-nearest.test.ts`, `explore-offsets.test.ts`, `explore-copy.test.ts`, `explore-cone-nav.test.ts`, `explore-geometry.test.ts`
- [x] `tests/fixtures/nearest-reference.json` — numpy-generated top-5 for all 48 sites, generating snippet committed beside it
- [x] e2e specs: `explore.spec.ts`, `explore-url.spec.ts`, `explore-keyboard.spec.ts`, `explore-a11y.spec.ts`, `explore-nav.spec.ts`, `explore-targets.spec.ts`; extend `reduced-motion.spec.ts`, `legacy-isolation.spec.ts`
- [x] `tests/e2e/support/` OSM tile stub + `openExplore(page, query)` helper
- [x] Spike: overlay portal wheel/drag/click behaviour (A1) and `ViewTransition` over canvas (A3) before the mark layer
- [x] `playwright.config.ts` `explore-shots` project + `tests/unit/explore-baselines.test.ts`
- [x] `SCAN_DIRS` gains `src/features/explore`, `src/app/explore`; token tests gain the new duration and layout tokens
- [x] `npm install --save-exact nuqs@2.10.1` after `checkpoint:human-verify`

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Real-tablet drag of the InspectorSheet snaps (Peek/Half/Full) | ATLAS-01 | Touch drag physics not reproducible in headless Chromium | On an iPad/Android tablet open `/explore/?site=<id>`, drag the sheet between snaps, check Escape/back behaviour |
| D-04 gate board review (Atlas default + 4 bold alternatives) | SC 5 | Owner design judgement | Open `.planning/phases/06-instrument-shell-atlas/mockups/` and the fixtures direction switcher |
| Visual review of workspace at desktop and tablet | SC 5 | Owner acceptance of visual change | Review the `explore-shots` CI artefacts |

---

## Coverage audit, 2026-12-17

gsd-nyquist-auditor read the map above against the tests (read only, a sample, no mutation testing; it did not open the bench, Inspector, sheet, states or screenshot specs). Claude then checked its gaps.

| Gap reported | Result |
|---|---|
| Back to an opening view without a camera refits the map | Real. Two tests added. The one-site test returns to an entry that does carry a camera, so the one-site refit without a camera is still untested |
| The offset note can cover a fitted mark | Real, and a defect at 1024 px. Fixed and tested at 1440 and 1024 px |
| Embeddings with another number format | The schema already refused it; a test now says so |
| "Location only" in the table and legend | Not a gap: `explore.spec.ts:915`, `legend.test.tsx:94` |
| The reduced-motion jump is checked loosely (500 ms against a 600 ms flight) | Left as is: it still fails if the flight plays |

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 30s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** automated coverage checked 2026-12-17. The manual checks above and in `06-UAT.md` are still pending.
