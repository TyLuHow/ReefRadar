---
quick_id: 261216-0jw
status: complete
completed: 2026-12-16
---

# Quick task 261216-0jw: SanctSound positions corrected in contract v3

| Site | Reef | Moved |
|---|---|---|
| sanctsound_fk01 | Western Dry Rocks | 55.0 km |
| sanctsound_fk02 | Eastern Sambo | 16.1 km |
| sanctsound_fk03 | 9 Foot Stake (Eyeglass Bar) | 69.6 km |
| sanctsound_fk04 | Sombrero Reef | 71.0 km |

NOAA gives the same position for every one of the 20 deployments, to within 20 m. As an independent check, FK01 and FK02 now fall within 1.6 km and 0.5 km of the Hurricane Irma sites on the same reefs.

## Verification

- `build_contract.py --version 3 --check`, `check_contract.py --check --additive` and `--published-history` pass; v1, v2 and `PUBLISHED.json` are unchanged.
- Web unit tests: 1961 passed. Typecheck clean.
- Python tests: one failure, `test_report_reproduces_refit_within_tolerance`. It fails the same way on the unchanged commit on this ARM Mac and passes in CI on Linux.
- `/explore` loads contract v3 with no page error and draws the four sites at the corrected positions.

## Not done

- **v3 is not published.** `latest.json` still points at v2, so a live site keeps the old positions until `publish_contract.py --version 3 --confirm` runs with AWS credentials.
- The live API's `/sites` reads `reference/metadata_v6.json` in S3, which still has the old positions.
- The app's tests still serve v1, so no screenshot baseline changes.
