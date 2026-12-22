---
phase: 07-listening-bench
plan: 02
subsystem: audio-pipeline
tags: [audio-manifest, ladder, extraction, figshare, gitignore, vitest, pytest]
status: complete

requires:
  - phase: 01-truth-and-data
    provides: data/audio-manifest.json, extract_marrs_excerpts.py, the gallery and consumer builders
provides:
  - extract_marrs_excerpts.py --excerpt-minute, --surface ladder, --list-only; excerpt-id keyed merge
  - "surface": "ladder" manifest flag skipped by the gallery builder, the compare builder and the TS accessors
  - dashboard-next/public/audio/ladder/ as a committed WAV folder (.gitignore exception)
  - ladderCandidateExcerpts() and a reference-only allExcerpts() in lib/audio-manifest.ts
affects: [07-06, 07-07, 07-08, 07-09, 07-10, 07-11]

actuals:
  tokens: 13700
  tasks: 2
  commits: 3
plan_head_before: 885e4cda1225608ff3397be1138ce5cde012bd62
plan_head_after: 9f1b32011817a5e4ba8f0ff79243b705e309c82e
commits: 3

tech-stack:
  added: []
  patterns:
    - "Manifest keyed by excerpt_id (merge_by_excerpt_id), never by site_id, in the extraction script"
    - "A surface flag on a manifest entry means: labelled, served, but absent from every per-site reference surface"
    - "Listing-only network mode that counts response bytes through a wrapped requests.get"

key-files:
  created:
    - scripts/tests/test_extract_marrs_excerpts.py
  modified:
    - scripts/extract_marrs_excerpts.py
    - scripts/build_gallery_manifest.py
    - scripts/build_audio_consumers.py
    - scripts/tests/test_build_gallery_manifest.py
    - .gitignore
    - dashboard-next/src/lib/audio-manifest.ts
    - dashboard-next/tests/unit/audio-manifest.test.ts
    - dashboard-next/tests/unit/support/clips.ts
    - dashboard-next/tests/e2e/fixtures-route.spec.ts

key-decisions:
  - "A ladder run never turns a committed reference excerpt into a flagged one: ind_N1_20220907_120000 already exists as a reference clip, so 07-06 cuts only ind_D1, ind_R1 and ind_H1 and the run stops naming the id if asked to re-cut a reference excerpt"
  - "--excerpt-minute requires --surface ladder (and the reverse) so an explicit-minute clip can never land in the nine-file marrs folder the preprocessor tests pin"
  - "All sites are resolved from central directories before any WAV is requested, so one site missing the minute stops the run with nothing downloaded"
  - "A surface run keeps the manifest's global selection_rule (it describes the reference excerpts); the ladder rule lives in each entry's selection_note"

patterns-established:
  - "Offline extraction tests: figshare listing, central directory and WAV download faked; requests.get and requests.post raise if reached"

requirements-completed: [LISTEN-06]

duration: 25 min
completed: 2026-12-21
---

# Phase 7 Plan 02: Ladder excerpt pipeline Summary

**The audio pipeline can now list, cut and commit three same-minute South Sulawesi ladder excerpts (`--excerpt-minute`, `--surface ladder`, `--list-only`, excerpt-id keyed manifest) while the gallery, stories, compare manifest, attribution, fixtures and `allExcerpts()` stay exactly the nine reference clips.**

## Performance

- **Duration:** about 25 min
- **Completed:** 2026-12-21
- **Tasks:** 2 (1 tracer, 1 TDD)
- **Files modified:** 10 (1 created, 9 modified)

## Accomplishments

- `build_gallery_manifest.py` still gives every excerpt its label block, but builds gallery samples and the story map only from excerpts with no `surface` flag (documented in the module docstring). `build_audio_consumers.py` builds its per-site compare map from unflagged excerpts only, and `build_attribution_md` names `ladder/` only when a ladder entry exists, so today's ATTRIBUTION.md is byte-identical.
- `lib/audio-manifest.ts`: `AudioExcerpt.surface?: 'ladder'`; `allExcerpts()` returns the unflagged excerpts (still nine); new `ladderCandidateExcerpts()` returns reference and ladder excerpts for ind_D1, ind_N1, ind_R1, ind_H1; `compareLocations()` skips flagged entries; `getExcerpt(id)` still resolves every id.
- `extract_marrs_excerpts.py`: pure helpers `select_by_minute`, `shared_noon_minutes`, `merge_by_excerpt_id`, `safe_excerpt_id`, `surface_target`, `build_entry`; `--excerpt-minute` (a site without that exact minute stops the run, naming the site and the minute), `--surface ladder` (output `dashboard-next/public/audio/ladder`, url `/audio/ladder/<id>.wav`, `"surface": "ladder"` and a per-entry `selection_note`), `--list-only` (central directories only; per site prints whether the minute is present, the central-directory bytes read, then the noon minutes between 2022-09-06 and 2022-09-13 shared by every site). Native 16 kHz, zero gain, no resampling and the fail-fast membership checks are unchanged. The docstring carries the 07-06 commands.
- `.gitignore` un-ignores `dashboard-next/public/audio/ladder/*.wav` (a nested path stays ignored); `git check-ignore -q` on a ladder path exits 1.
- Test helpers: `LADDER_DIR` and `readLadderClipBuffer(id)` in `tests/unit/support/clips.ts`; `fixtures-route.spec.ts` builds `CLIP_IDS` without ladder entries (a no-op today).

## Task Commits

1. **Task 1 (tracer): ladder-flagged excerpts flow through the builders and the TS helpers unchanged** - `9426bb1` (feat)
2. **Task 2 RED: failing offline extraction tests** - `7c95725` (test)
3. **Task 2 GREEN: minute extraction, id-keyed merge, list-only, ladder folder, helpers** - `9f1b320` (feat)

## Verification

Tracer feedback gate (auto mode): the tracer `<verify>` chain was run end to end before Task 2 and passed (`⚡ Tracer verified end-to-end — expanding`).

- `scripts/tests` full run: all pass except the known baseline `test_loso_eval.py::test_report_reproduces_refit_within_tolerance` (ARM-only numeric tolerance, passes in CI).
- `build_audio_consumers.py --check`, `validate_audio_manifest.py` (9 excerpts) and `build_api_fixtures.py --check` all OK on today's data; `git status` shows `data/audio-manifest.json` and every generated output untouched (byte-identical).
- Vitest: `audio-manifest.test.ts` (including the mocked-manifest ladder cases) and `clip-card.test.tsx` (still asserts `allExcerpts()` length 9, file not edited) pass; the full suite is 1990 passed; `npm run typecheck` clean; `npm run lint` 0 errors (the 20 pre-existing warnings).
- Acceptance greps: `surface` in build_gallery_manifest.py 3 (>= 1); `dashboard-next/public/audio/ladder` in .gitignore 1 (>= 1); `list-only` in extract_marrs_excerpts.py 3 (>= 1); `git status --porcelain dashboard-next/public/audio` is empty (no WAV added).
- Threat mitigations: T-07-04 is proved by `test_committed_reference_entries_survive_a_ladder_merge_byte_for_byte` and the end-to-end ladder extraction test (every committed entry, including `ind_D1_20220830_120000`, equal before and after); T-07-05 by the synthetic-ladder builder test and the Vitest mock cases (gallery, stories, compare map and `compareLocations()` still name only reference ids); T-07-06 by `safe_excerpt_id` (TIMESTAMP_RE plus a character allow-list; a `../../evil/` zip entry name yields only the fixed ladder path); T-07-SC: no package was installed (the existing `.venv` already had the pinned dev requirements).
- No network request was made: every extraction test fakes the figshare listing, the central directory and the download, and `requests.get`/`requests.post` raise if reached.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 2 - Missing critical] Ladder runs refuse to overwrite a committed reference excerpt**
- **Found during:** Task 2
- **Issue:** `ind_N1_20220907_120000` is already a committed reference excerpt. Listing all four rung sites in a `--surface ladder` run would have replaced it with a flagged entry, hiding it from the gallery, compare map and `allExcerpts()` (T-07-04 / T-07-05).
- **Fix:** `main()` stops, naming the excerpt id, when a surface run would re-cut an existing unflagged excerpt; the 07-06 extraction command therefore lists only `ind_D1,ind_R1,ind_H1` (the listing command still lists all four, to compute shared minutes). Covered by a test.
- **Files modified:** scripts/extract_marrs_excerpts.py, scripts/tests/test_extract_marrs_excerpts.py
- **Commit:** 7c95725 (test), 9f1b320 (fix)

**2. [Rule 2 - Missing critical] `--excerpt-minute` and `--surface ladder` must be used together**
- **Found during:** Task 2
- **Issue:** `--excerpt-minute` alone would write an explicit-minute clip into `public/audio/marrs/`, the nine-file folder the preprocessor parity and fixture tests pin (RESEARCH obstacle 4).
- **Fix:** outside `--list-only`, either flag without the other exits with an error. `--excerpt-minute` is also validated against `YYYYMMDD_HHMMSS`.
- **Commit:** 9f1b320

**Total deviations:** 2 auto-fixed (both Rule 2). **Impact:** none on scope; both are guards on the new flags.

## Decisions and Notes for Later Plans

- **Router drift after 07-06 (owner-gated):** `infrastructure/lambda-packages/router.json` bundles `data/audio-manifest.json`, so once 07-06 adds ladder entries the deployed router's copy differs from the tree until an owner-approved redeploy. The router does not serve ladder clips (they have no gallery sample), so nothing user-visible breaks, but `drift-check.py` will flag it. `sync_sample_audio.py` is unchanged and was not run (AWS is gated). It loops over every manifest excerpt (line 60), so a later run would also upload the ladder WAVs under the S3 sample prefix even though no gallery sample points at them; whoever runs it after 07-06 should check with its dry run and decide whether to skip surface-flagged entries.
- **Merge semantics changed on purpose:** the manifest is now keyed by `excerpt_id`. A reference re-extraction whose selection rule picks a different file for a site would now add the new excerpt beside the old entry instead of replacing it. Selection is deterministic and the rule is unchanged, so this does not occur today.
- **07-06 command sequence** (in the script docstring): `--list-only` over all four sites with `--excerpt-minute 20220907_120000` (reports the minute per site, the central-directory bytes for the owner go-ahead, RESEARCH A4, and the shared noon minutes as a fallback if the minute is absent), then the `--surface ladder` extraction for ind_D1, ind_R1, ind_H1, then `build_gallery_manifest.py` and `build_audio_consumers.py`. The extraction rewrites the manifest without the `gallery` key (existing behaviour), so the gallery builder must run after it.
- `excerptCaption()` reads the region from the gallery sample and so says "unknown region" for a ladder excerpt; the ladder UI plan should take the region from the site, not from `excerptCaption`.
- `readManifestExcerpts()` in the test helpers still reads every manifest excerpt (ladder included); its two callers only look up by id or check that gains never boost, so they are unaffected.
- `fixtures-route.spec.ts` was edited but not run under Playwright (a no-op today); it type-checks and lints clean.

## Known Stubs

None.

## Threat Flags

None. No new network endpoint or auth path; the one new network mode (`--list-only`) is a read-only range request to the existing figshare archives, run by the owner in 07-06.

## Next Phase Readiness

Wave 2 can rely on `ladderCandidateExcerpts()`, `getExcerpt()` for ladder ids, `LADDER_DIR`/`readLadderClipBuffer`, and the `/audio/ladder/<excerpt_id>.wav` URL shape. The three ladder WAVs do not exist yet; 07-06 asks the owner and runs the listing and extraction.

## Self-Check: PASSED

- Files: all 1 created and 9 modified files exist (checked).
- Commits: 9426bb1, 7c95725, 9f1b320 are ancestors of HEAD; `git rev-list --count` from the ledger base is 3.
