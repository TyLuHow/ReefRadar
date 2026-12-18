---
phase: "07"
slug: "listening-bench"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-12-18"
---

# Phase 07 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 5.0.3 (jsdom) for unit; Playwright 1.63.0 for e2e (`--project=e2e`) and Docker-pinned screenshot projects (`visual`, `fixtures-shots`, `explore-shots`, plus a new `/listen` project); pytest for Python |
| **Config file** | `dashboard-next/vitest.config.ts`, `dashboard-next/playwright.config.ts`, root `pytest` via `requirements-dev.txt` |
| **Quick run command** | `cd dashboard-next && npx vitest run tests/unit/<file>` |
| **Full suite command** | `cd dashboard-next && npm test && npm run lint && npm run typecheck && node scripts/check-feature-fence.mjs && node scripts/check-contract-fence.mjs` ; e2e `npx playwright test --project=e2e tests/e2e/listen-*.spec.ts` ; Python `pytest` when Python changed |
| **Estimated runtime** | ~30 seconds quick; ~3 minutes unit full; e2e several minutes (build + server) |

---

## Sampling Rate

- **After every task commit:** Run the one or two Vitest files the task touched.
- **After every plan wave:** Run the full unit suite, lint, typecheck, both fence scripts, `node ../scripts/check-citations.mjs --check-md`, and `pytest` when Python files changed.
- **Before `/gsd-verify-work`:** Full suite must be green, plus `npx playwright test --project=e2e` and the CI screenshot dispatch for the new and changed baselines.
- **Max feedback latency:** 30 seconds (quick run).

---

## Per-Task Verification Map

Filled in by the planner from each plan's `<automated>` verify commands. Requirement-level map (from `07-RESEARCH.md` → Validation Architecture):

| Requirement | Behavior | Test Type | Automated Command | File Exists | Status |
|-------------|----------|-----------|-------------------|-------------|--------|
| LISTEN-01 | Play ready under 2 s, sound under 5 s, no AudioContext before press, API never awaited | e2e | `npx playwright test --project=e2e listen-timing.spec.ts` | ❌ W0 | ⬜ pending |
| LISTEN-02 | Dataset, site, recording time, DOI, licence on every surface | unit + e2e | `npx vitest run tests/unit/source-line.test.tsx`; `listen-sources.spec.ts` | ❌ W0 | ⬜ pending |
| LISTEN-03 | Frequency axis equals clip Nyquist; playhead tracks position | unit + e2e | `npx vitest run tests/unit/spectrogram.test.tsx`; `listen-layout.spec.ts` | partial | ⬜ pending |
| LISTEN-04 | One band table; formatting; engine graph; offline guard-band gate on a real excerpt | unit + e2e | `band-table.test.ts`, `band-range-format.test.ts`, `audio-engine-bands.test.ts`; `band-filter-offline.spec.ts` | ❌ W0 | ⬜ pending |
| LISTEN-05 | Gains over 3 clips (all ≤ 0 dB, quietest 0), neighbour-only crossfade, disclosure text | unit | `level-match.test.ts`, `crossfade-three.test.ts` | ❌ W0 | ⬜ pending |
| LISTEN-06 | Ladder copy bans, definitions from data, one audible rung | unit + e2e | `ladder-copy.test.ts`; `listen-ladder.spec.ts` | ❌ W0 | ⬜ pending |
| LISTEN-07 | Confound differences computed and shown | unit | `confounds.test.ts` | ❌ W0 | ⬜ pending |
| LISTEN-08 | Status word only inside a reference-label cluster | unit + e2e | `listen-copy.test.ts`; extend `explore-bench.spec.ts` | partial | ⬜ pending |
| LISTEN-09 | No Web Audio: native player, no bands/crossfader/switch, nothing autoplays | e2e | `listen-no-webaudio.spec.ts` | ❌ W0 | ⬜ pending |
| A11Y-02 | Keyboard: play/pause, step, band toggles, compare swap, visible focus | e2e | `listen-keyboard.spec.ts`; extend `explore-keyboard.spec.ts` | ❌ W0 | ⬜ pending |
| Cross | Region notes: every site maps to one region id, every citation resolves, no snippet-only sources, copy-claims ALLOW entries not stale | unit | `region-sources.test.ts`, `copy-claims.test.ts` | ❌ W0 | ⬜ pending |
| Cross | Ladder excerpts: manifest valid, hashes, builder flags honoured | pytest | `pytest scripts/tests/test_audio_manifest.py scripts/tests/test_build_gallery_manifest.py` | partial | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] Unit test files: `band-table`, `band-range-format`, `audio-engine-bands` (fake context gains `createBiquadFilter`), `level-match`, `crossfade-three`, `confounds`, `ladder-copy`, `listen-copy`, `listen-type-scale`, `listen-url`, `region-sources`, `source-line`
- [ ] e2e files: `listen-timing`, `listen-sources`, `listen-compare`, `listen-ladder`, `listen-bands`, `listen-no-webaudio`, `listen-keyboard`, `listen-layout`, `listen-targets`, `listen-a11y`, `listen-url`, `band-filter-offline`
- [ ] Shared e2e helper `tests/e2e/support/audio.ts` (AudioContext recorder, Web Audio remover, network throttle)
- [ ] New Docker-pinned screenshot project for `/listen` (own testMatch, snapshot template, reduced motion, CI update-dispatch step, LFS line, config unit test); baselines generated only on CI
- [ ] Deliberate updates to existing tests: `ambient-removed.spec.ts`, `legacy-isolation.spec.ts`, `gallery.spec.ts`, `compare-deck.test.tsx`, `composition-parts.test.tsx`, `explore-nav.spec.ts`, `conditional-shell.test.tsx`, `tests/unit/support/clips.ts`, `scripts/tests/test_build_gallery_manifest.py`, `legacy-baselines.test.ts` hashes

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Audible playback, band switch, A/B/C switch and crossfade | LISTEN-04, LISTEN-05 | Actual sound output cannot be asserted; filtering is checked offline | On a laptop with speakers and on a phone or tablet: play a clip, toggle each band, switch A/B/C and crossfade; listen for clicks, silence or two clips at once |
| Safari and Firefox playback and keyboard | LISTEN-09, A11Y-02 | Browsers not in the CI matrix | Play, step, toggle bands and swap compare with the keyboard only |
| Visual review of `/listen` and the changed legacy pages | criterion 5 | Taste and layout judgement | Look at every new and changed baseline from the CI dispatch before committing it |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 30s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
