---
phase: 07-listening-bench
plan: 06
subsystem: audio-pipeline
tags: [audio-manifest, ladder, marrs, figshare, attribution, vitest, pytest]
status: complete

requires:
  - phase: 07-listening-bench
    provides: 07-02 ladder extraction pipeline (--excerpt-minute, --surface ladder, --list-only), 07-05 citations
provides:
  - three same-minute ladder WAVs (ind_D1, ind_R1, ind_H1 at 2022-09-07 12:00:00) in dashboard-next/public/audio/ladder/
  - three surface "ladder" manifest entries with MARRS labels, sha256, rms_dbfs and selection_note, mirrored and attributed
  - ladderCandidateExcerpts() now holds all four rung sites at one shared recorded minute
affects: [07-08, 07-09, 07-10, 07-11]

actuals:
  tokens: 14000
  tasks: 2
  commits: 1
plan_head_before: 5809902293a25d3066fc175702230999c6f06422
plan_head_after: cb2bb95b5dd3299a612f7813c9ecf4c32e8522eb
commits: 1

key-files:
  created:
    - dashboard-next/public/audio/ladder/ind_D1_20220907_120000.wav
    - dashboard-next/public/audio/ladder/ind_R1_20220907_120000.wav
    - dashboard-next/public/audio/ladder/ind_H1_20220907_120000.wav
  modified:
    - data/audio-manifest.json
    - dashboard-next/src/data/audio-manifest.json
    - dashboard-next/public/audio/ATTRIBUTION.md
    - scripts/tests/test_build_gallery_manifest.py
    - scripts/tests/test_extract_marrs_excerpts.py
    - dashboard-next/tests/unit/audio-manifest.test.ts
    - dashboard-next/tests/unit/levels.test.ts
    - dashboard-next/tests/unit/support/clips.ts

key-decisions:
  - "Owner go-ahead for the download: option approve (including the CONTEXT fallback), answered by the owner, Tyler, on 2026-12-22 in this session: 'you can listen to and download anything'. The fallback was not needed."
  - "All three files existed at 2022-09-07 12:00, so no fallback minute and no ind_N1 re-cut; the committed ind_N1_20220907_120000 reference excerpt is reused untouched"
  - "Tests written in 07-02 that assumed a nine-entry manifest now read reference (unflagged) entries only, because the committed manifest now also holds the real ladder entries"

requirements-completed: [LISTEN-06, LISTEN-02]

duration: about 15 min
completed: 2026-12-22
---

# Phase 7 Plan 06: Same-minute ladder excerpts Summary

**Three byte-exact MARRS excerpts (ind_D1, ind_R1, ind_H1, 2022-09-07 12:00:00 recorder clock, 30 s at offset 15 s, 16 kHz 16-bit mono, gain 0) are committed under `public/audio/ladder/`, flagged `surface: "ladder"` and attributed, so the four rung sites (with the committed ind_N1) now play one recorded minute.**

## Task 1: owner decision (checkpoint:decision, blocking-human)

- **Option id:** `approve` (approve, including the CONTEXT fallback)
- **Date:** 2026-12-22
- **Answered by:** the owner, Tyler, in this session, in the words "you can listen to and download anything"; the answer reached this executor through the orchestrator's prompt. Network access to figshare article 29958062 (file listing and HTTP Range reads of the per-site zips) was authorised for this plan.
- No code or files for this task; it only gated Task 2.

## Task 2: list, cut, label and commit (tracer)

1. **Listing first.** `extract_marrs_excerpts.py --list-only --sites ind_D1,ind_N1,ind_R1,ind_H1 --excerpt-minute 20220907_120000`: all four sites report `20220907_120000 present` (ind_D1 15,768 WAVs listed, ind_N1 4,063, ind_R1 15,477, ind_H1 16,220). The CONTEXT fallback minute was therefore not used. Central-directory bytes actually read: ind_D1 1,913,890; ind_N1 505,364; ind_R1 1,871,278; ind_H1 1,958,974; **total 6,249,506** (about 1.56 MB per site on the three big archives, against the 2.7 MB estimate in RESEARCH A4; no WAV entry was requested in this step).
2. **Extraction.** `--sites ind_D1,ind_R1,ind_H1 --excerpt-minute 20220907_120000 --surface ladder --offset 15 --duration 30` (ind_N1 not re-cut, per 07-02's guard). Wrote three files of 960,044 bytes each: ind_D1 rms -62.01 dBFS, ind_R1 -61.85 dBFS, ind_H1 -57.15 dBFS.
3. **Regeneration** in order: `build_gallery_manifest.py` (9 samples, 3 stories: unchanged), `build_audio_consumers.py` (12 excerpts, ATTRIBUTION.md now lists the three ladder files and names `ladder/`), then `validate_audio_manifest.py` (12 excerpts validated), `build_audio_consumers.py --check` and `build_api_fixtures.py --check` (both OK, fixtures unchanged).
4. **Reference surfaces untouched.** `data/audio-manifest.json` diff has no removed line (insertions only); `git status`/`git show --stat` list nothing under `dashboard-next/public/audio/marrs/` (still exactly 9 WAVs). The manifest and its dashboard mirror are byte-identical (`cmp`).
5. **Shared minute.** A temporary vitest (removed afterwards) confirmed `ladderCandidateExcerpts()` holds one excerpt per rung site at `2022-09-07T12:00:00`: ind_D1, ind_R1, ind_H1 (ladder) and ind_N1 (reference, unflagged). The 30 August reference clips for ind_D1/H1/R1 remain candidates too. The same assertion now lives in `audio-manifest.test.ts`.

**Network read, recorded as it happened.** All requests were GET with a Range header (plus the figshare JSON file listing), no archive was downloaded whole:

| Step | Calls (approx.) | Bytes |
|---|---|---|
| Listing run 1 (4 sites) | 1 figshare listing + per site tail, ZIP64 end-record and central-directory ranges | 6,249,506 central directory |
| Listing run 2 (the same command, re-run to see its head; see deviation 2) | same | 6,249,506 central directory |
| Extraction run (3 sites) | 1 figshare listing + per site the same three range reads, plus per file one 301-byte header range and one data range | 5,744,142 central directory (1,913,890 + 1,871,278 + 1,958,974) + 3 WAV entries of about 1.92 MB each (about 5.76 MB) + a few small tail/header reads |

Total about 24 MB read, against the ~14 MB named in the request. The extra is the second listing run and the extraction re-reading the three central directories (each script run reads them again); the call counts are approximate because only the list-only mode counts bytes, and the small tail reads are not metered. No AWS call, no push, no deploy.

## Task Commits

1. **Task 2: ladder WAVs, manifest, mirror, attribution and the test fixes** - `cb2bb95` (feat)

## Verification

- Task 2 `<verify>` chain: `validate_audio_manifest.py` OK (12), `build_audio_consumers.py --check` OK, `build_api_fixtures.py --check` OK, marrs folder holds 9 WAVs, `scripts/tests` pytest: all pass except the known baseline `test_loso_eval.py::test_report_reproduces_refit_within_tolerance`; `lambdas/router/tests` all pass.
- Full Vitest run: 113 files, 2077 tests passed; `npm run typecheck` clean; `npm run lint` 0 errors (19 pre-existing warnings). The three named files (`audio-manifest`, `clip-card`, `copy-claims`) pass inside that run.
- Acceptance: three ladder WAVs each 960,044 bytes; `grep -c '"surface": "ladder"' data/audio-manifest.json` is 3 (>= 3); the commit's stat lists no path under `public/audio/marrs`; `git check-ignore` on a ladder path exits 1 (committed, not ignored).
- Playwright was not run (no UI changed).
- Tracer gate (auto mode): the tracer `<verify>` ran end to end and passed before closing the plan.
- Threats: T-07-16 (consent) satisfied by the owner's answer plus listing before any WAV request; T-07-17 (integrity) by sha256, size and 16 kHz mono checks in `validate_audio_manifest.py`, and the cuts are the script's untouched zero-gain extraction; T-07-18 by the regenerated ATTRIBUTION.md (MARRS DOI and CC BY 4.0, `--check` passes); T-07-SC: no package installed (existing `.venv` reused).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Tests written for a nine-entry manifest failed once the real ladder entries were committed**
- **Found during:** Task 2 (verification)
- **Issue:** four tests assumed every manifest excerpt is a reference clip: `test_ladder_excerpt_is_labelled_but_never_a_gallery_sample_or_compare_location`, `test_committed_reference_entries_survive_a_ladder_merge_byte_for_byte`, `test_ladder_extraction_end_to_end_keeps_every_committed_entry` (Python) and `audio-manifest.test.ts` "four South Sulawesi reference excerpts" plus `levels.test.ts` "covers all nine excerpts" (Vitest).
- **Fix:** the Python tests start from the reference (unflagged) entries of the committed manifest and add or replay ladder entries on top; the levels test filters unflagged entries (`ManifestExcerpt` gained `surface?`); the ladder-candidates test now asserts the four-site shared minute, which is the plan's intended end state.
- **Files modified:** scripts/tests/test_build_gallery_manifest.py, scripts/tests/test_extract_marrs_excerpts.py, dashboard-next/tests/unit/audio-manifest.test.ts, dashboard-next/tests/unit/levels.test.ts, dashboard-next/tests/unit/support/clips.ts
- **Commit:** cb2bb95

**2. [Process] The listing command was run twice**
- The first run's output was cut to its tail, so the per-site result lines were not visible; I re-ran the identical read-only listing to see them. This added one more central-directory read (6,249,506 bytes) beyond what the request named. It stayed inside the authorised figshare Range reads.

**Total deviations:** 1 auto-fixed (Rule 1), 1 process note. **Impact:** no scope change; the added reads were within the owner's authorisation.

## Decisions and Notes for Later Plans

- **Router drift (owner-gated):** `infrastructure/lambda-packages/router.json` bundles `data/audio-manifest.json`, so the deployed router's manifest differs from the tree until an owner-approved redeploy; `drift-check.py` will flag it. The router does not serve ladder clips (no gallery sample points at them). Nothing was deployed.
- **S3 sync:** `sync_sample_audio.py` loops over every manifest excerpt, so a later run would also upload the ladder WAVs under the sample prefix; check its dry run and decide whether to skip surface-flagged entries before running it.
- The ladder UI plans can take the four rung clips as the `2022-09-07T12:00:00` group of `ladderCandidateExcerpts()`; the three ladder labels are the MARRS labels of their site (ind_D1 "Degraded (D)").

## Known Stubs

None.

## Threat Flags

None. The only new surface is three static audio assets and manifest entries; the network read was the owner-approved figshare Range read.

## Self-Check: PASSED

- Files: the three ladder WAVs, both manifests and ATTRIBUTION.md exist (checked by the verify chain and `ls -l`).
- Commit: `cb2bb95` is an ancestor of HEAD; `git rev-list --count` from the ledger base is 1.
