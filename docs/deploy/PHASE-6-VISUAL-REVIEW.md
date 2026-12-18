# Phase 6 visual review

Review of the `/explore` workspace (plan 06-18, ATLAS-01 and ATLAS-08). The workspace and its alternate-direction renderings are under screenshot regression; this page records what is being reviewed, where to look, how the baselines were produced, the checks that need a person, the open questions, and the owner's decision (last section).

## What you are reviewing

1. The built Atlas workspace at desktop and tablet widths (1440, 1024, 768 px), and at phone width (390 px).
2. The same workspace in the Nocturne and Poster directions, at 1440 and 390 px.
3. The design gate board (decision D-04): the Atlas default beside four structural alternatives, Sound-space First, Specimen Drawer, The Score and Investigation Docket. Atlas is the build target unless you pick an alternative.

The decision asked of you was to keep Atlas, switch the structure to one of the four alternatives, or request changes. The answer is in the last section. Whatever you choose, later UI gates keep showing two or three bold alternatives beside the default.

## Where to look

- Browsable page of every committed baseline, grouped by state and width for Atlas and by cell and direction for Nocturne and Poster, with the regenerated composition fixtures and the gate board captures: [phase-6-explore-review/index.html](phase-6-explore-review/index.html). Open it from a checkout. The images are linked by relative path to the committed baselines, which are stored in Git LFS, so run `git lfs pull` first or the images will be pointer text. It is regenerated with `node scripts/build-explore-review.mjs`, and `--check` fails if an image is missing from the page or the page names a file that does not exist.
- Gate board (the five layouts side by side): [.planning/phases/06-instrument-shell-atlas/mockups/index.html](../../.planning/phases/06-instrument-shell-atlas/mockups/index.html), with its [README](../../.planning/phases/06-instrument-shell-atlas/mockups/README.md). It is static mockups computed from the contract data; the basemap is not drawn.
- The live workspace: in `dashboard-next`, run `NEXT_PUBLIC_DEV_FIXTURES=1 npm run dev`, then open `/explore/`. The same workspace in each direction, with fixture data, is at `/dev/fixtures/explore-workspace/?direction=atlas`, `?direction=nocturne` and `?direction=poster`.

The map canvas is hidden in the screenshots, because MapLibre output is deterministic only in the pinned Docker image; the marks, controls and panels are captured over the flat ground colour. Judge the map itself by eye in the live route.

## Baselines

- Dispatch: GitHub Actions run 49724861759 (`workflow_dispatch`, `update_snapshots=true`, on commit `2ecc2fa`). Only the `fixtures-snapshots` and `explore-snapshots` artifacts were taken; nothing from `visual-snapshots`.
- In that run the `visual` job and both snapshot uploads succeeded. The `e2e` job failed on two timing-dependent axe checks of the explore-workspace fixtures section (Nocturne and Poster). Those checks do not touch the images, and the fix is handled separately from this plan. Do not read the dispatch run as fully green.
- Explore baselines: 40 files, all named `*-explore-shots-linux.png`. That is 20 Atlas (5 states at 4 widths), 10 Nocturne and 10 Poster (the five workspace cells at 1440 and 390 px). `tests/unit/explore-baselines.test.ts` asserts this exact set by name.
- Composition fixtures: 16 of the 32 `composition-*` baselines changed (the 768 and 390 px Atlas shots, and the 390 px Nocturne and Poster shots), because of the Phase 6 header change. The other 16 are unchanged.
- Commit `7a229cc` holds those 56 files and nothing else. The 33 legacy Linux baselines in `visual.spec.ts-snapshots` are untouched; `legacy-baselines.test.ts` passes. No PNG recompression was done.
- Storage: Git LFS, tracked by `.gitattributes` for both snapshot directories.
- Push CI run 49722178393, on `2ecc2fa` before the dispatch: `web`, `e2e`, `python` and `citations` green; `visual` failed only on the 16 expected `composition-*` shots.
- Push CI run 49728496152, on `562598e` (the fail-closed spec, the baseline-set guard and this page): every job green. The `visual` job passed all three screenshot projects against the committed baselines.
- The explore gate now fails closed: in CI, `explore-shots.spec.ts` throws when `PW_VISUAL` is not 1 (outside the update dispatch) or when any expected baseline is missing, instead of skipping. Locally it still skips.

## Manual checks

These cannot be asserted by a headless browser. Every result is pending until the owner or a device run fills it in.

| Check | Result | Notes |
|---|---|---|
| Bottom-sheet drag on a real tablet | pending | Pointer drag cannot be asserted reliably headless; the button path is tested, the drag is not |
| Bench and compare playback by ear on a device | pending | Web Audio output cannot be asserted in CI; also check that playback stops when the selection changes |
| Semantic zoom thresholds (4 and 6) against the real clusters | pending | Judge on the live route at the real cluster sizes; the 21-site cluster is the stress case |
| Whether the sound-space projection needs pan or zoom | pending | The projection is fixed today; decide whether overlapping marks justify more |
| Morph smoothness between the place and sound lenses | pending | Frame timing is not asserted in this phase; only the end state and the reduced-motion behaviour are |

## Open questions for the owner

- Legacy pages have no link to `/explore`. The legacy navigation is unchanged on purpose, because it appears in the 33 legacy baselines. A link there is override O-1 (it changes all 33 baselines and needs a visual-change record and a regeneration dispatch) or comes with Phase 17. Expected under the production merge hold.
- The camera latitude and longitude are written to the URL as the map centre, while the UI-SPEC says no site coordinates are written to the URL. Selecting a site zooms to it, so the centre is then that site's coordinates. The sites are public reference sites, so nothing private is exposed; decide whether to keep the behaviour and reword the sentence, or to drop the camera from the URL. **Decided 2026-12-17: keep it.** The UI-SPEC sentence is reworded.
- The `nuqs` URL-state library is pinned at 2.10.1 (the version approved at the package check in plan 06-01). The research also named 2.10.2; the plan is to upgrade only if the URL flush test starts to flake. Confirm that staying on 2.10.1 is fine. **Decided 2026-12-17: upgrade.** Now pinned at 2.10.3.

## Owner decision

**2026-12-15: `keep-atlas`.** The built Atlas workspace stays the Phase 6 layout, and Atlas stays the default direction. Nocturne and Poster remain available as token sets and are shown beside the default at later UI gates.

- Before choosing, the owner was also given the workspace and the four alternatives with the live OpenStreetMap basemap drawn in, which the committed captures hide.
- Manual checks: none reported. All rows in the table above remain pending.
- Open questions: no answer given. All three stay open.

### Follow-ups

None of these changes the decision. They were found during the review and are not scheduled yet.

- **Sheet over the map below 1024 px.** With a place open, the sheet covers much of the map, so on a phone only the top few sites of the South Sulawesi place are in view until the sheet is lowered.
- **Basemap in Nocturne.** The raster basemap is the same light one in every direction, so in Nocturne it is a bright panel inside a dark page. `.planning/research/STACK.md` already suggests self-hosted tiles with bathymetry and a reef overlay; a dark style would belong with that work.
- **Sound tray while the map loads.** Until the map has loaded, the tray scrolls but holds only a placeholder, so axe reports `scrollable-region-focusable`. The same commit passed and failed this check in different CI runs, depending on timing. **Fixed 2026-12-17:** the tray does not scroll while it holds the placeholder (`SoundPlot.tsx`), `explore-fixes.spec.ts` covers it on `/explore`, and `openSection` waits for the section's three maps before a check reads the page.
- **`target-size` is skipped on the loaded fixtures page.** Once the marks are drawn, axe's `target-size` rule throws and is reported as incomplete, which the gate does not read. The separate target specs still measure control sizes. The "Place" facet heading in the filters cell is partly under the sticky footer and is only reported when the rule does run. Since the fix above, the axe check always reads the loaded page, so this rule never gives a result for this section.
