# ReefRadar visual level-up — brief

Started 2026-12-22. Owner's request: a dramatic visual upgrade whose look comes from the subject itself, keeping every function. This file is kept current through the run; it is the source of truth if the run outlasts one context.

## Subject

Coral-reef soundscapes recorded by underwater microphones (hydrophones) on real reefs: healthy, degraded and restored reefs in seven countries, mostly the MARRS reef-restoration programme in South Sulawesi, Indonesia. A reef's sound is mostly snapping shrimp (a crackle across the high band, 2 to 7 kHz) and fish calls (knocks, grunts, purrs below about 800 Hz), and it changes with reef condition and with the time of day.

## Who uses it

- Researchers and students comparing real recordings across places, restoration stages and times, and checking where every label and number comes from.
- Curious visitors arriving at the public front door, who should hear a real reef within seconds.
- People with their own recording who want to place it among the labelled references (upload as search, not verdict).

## What the new picture should show

To be decided from the domain research (section "Angle"). It must be built from real data: real spectrograms of real recordings, real site positions, real labels with their source. Nothing invented, nothing that implies an unvalidated diagnosis.

## Real data available

- 12 committed one-minute excerpts cut to 30 s (`data/audio-manifest.json`, `dashboard-next/public/audio/marrs/` and `public/audio/ladder/`), 16 kHz mono, with rms and sha256; the four South Sulawesi ladder sites share one minute (2022-09-07 12:00).
- 54 reference sites with coordinates, labels and who assigned them, datasets, DOIs and licences (contract v2 on the CDN; `contracts/bucket/`).
- 1280-dimension SurfPerch embeddings and a 2-D projection for 48 sites (contract), nearest-site rankings.
- The MARRS archive (figshare 29958062, CC BY 4.0): hourly recordings at the ladder sites across days in September 2022; one-minute files can be read by HTTP range (approved by the owner on 2026-12-22). About 96 clips per site are already on this Mac from the retraining trial (git-ignored).
- Cited band table (Lamont et al. 2021; Williams et al. 2022) and per-region sound-source notes from a literature review (`.planning/research/PHASE-7-SOUND-SOURCES.md`).

## Screens and devices

| Screen | Route | Today |
|---|---|---|
| Landing | `/` | Legacy dark brown hero and sample gallery |
| Listen | `/listen` | New instrument: featured clip, hero spectrogram, bands, chooser (Phase 7 in progress) |
| Explore | `/explore` | Atlas workspace: filter rail, map or table, by place or by sound, Inspector, Bench |
| Sites | `/sites` | Legacy map of reference sites |
| Methods / About | `/about` | Legacy cards |
| Dashboard hub | `/dashboard` | Legacy card grid |
| Analyze | `/dashboard/analyze` | Legacy upload and results |
| Compare | `/dashboard/compare` | Legacy A/B crossfader with two live spectrograms |
| Map | `/dashboard/map` | Legacy MapLibre site map |
| Experience | `/experience`, `?mode=demo`, `?mode=compare`, `?sample=` | Legacy immersive upload, demo, location compare, sample view |
| Dev fixtures | `/dev/fixtures/*` | Dev-only primitives page (not in production navigation) |

Devices: desktop and tablet first-class; phone supports listening, viewing results and sharing. Browsers: evergreen; Safari 16.4 or later. Reduced motion must be honoured everywhere. Weakest device to plan for: a mid-range phone; anything heavy needs a plain version that still carries the idea.

## Locked decisions (do not break without the owner)

- Light scientific-editorial visual system; spectrograms in dark wells (PROJECT.md Q8). One fixed spectrogram level scale (-120 to -50 dB re full scale, uncalibrated, magma) for every well.
- Atlas is the default workspace direction (owner, 2026-12-15).
- MapLibre is the only map engine; Observable Plot plus d3 the only chart libraries; React Aria components; Tailwind v4 tokens; nuqs, zustand, TanStack Query. No deck.gl, Leaflet, Recharts or wavesurfer (a CI test fails if they return).
- No synthetic or unattributed audio; every audio surface shows dataset, site, recording time, DOI and licence; reference labels say who assigned them; no probability shown that is not a probability; no implied recovery trajectory across ladder rungs; band names are frequencies, never species (cited region notes are the scoped exception).
- Status palette and shapes (degraded = down triangle, restored early = diamond, restored mid = square, healthy = filled circle, unknown = hollow ring) with the contract colours.
- Legacy routes keep working until Phase 17 retires them; the legacy navigation is not changed until Phase 15 or 17 (owner, 2026-12-17).
- Features in `src/features` may not import `src/components`; only `features/contract` reaches the contract CDN.
- The production frontend stays held (Vercel project paused) until the owner says otherwise.

## What must not change

Every function in `.planning/audit/CAPABILITY-MATRIX.md` (CAP-01 to CAP-105) marked keep, plus everything Phases 4 to 7 shipped. Summary list, by screen:

- Shell: instrument header (Listen, Explore, Analyze, Methods), legacy navigation and mobile menu, skip links, contract version chip, footer, per-route titles, client error reporting, security headers.
- Listen: featured real clip with source line; play, pause, step by window, scrub; press before bytes still plays; one player at a time; blocked-sound notice; Low and High band isolation from the cited table with playing line, citation line and region notes; spectrogram with playhead and band overlay; native audio fallback without Web Audio; "Choose a recording" list; URL keys clip, cmp, listen, rung, bands.
- Explore: filters with include/exclude and counts; map by place with clustering, leader lines and fly-to; by sound (PCA projection with its caveat) with a location-only tray; table view, sortable and keyboard navigable; Inspector overview, place, cluster, site views with reference label, source block, nearest sites and region notes; Bench with real clip; compare chips and the compare dialog (A/B/C, switch, crossfader, level-match disclosure, confounds block, per-row source lines); copy link; every view state in the URL; Inspector bottom sheet on tablet and phone; keyboard model and focus return.
- Legacy pages: landing sample gallery with inline play, "Analyze this"; Experience upload, coordinate modal, upload → analyze → poll pipeline, processing feedback, results with class probabilities, region and out-of-distribution notes, similar sites, caveats, error and retry; demo and location compare with band filters; dashboard compare crossfader with live spectrograms; dashboard map with filters and region fly-to; sites page; about page with API status.

## How to test, publish and roll back

- Tests: `cd dashboard-next && npm test && npm run typecheck && npm run lint`, both fence scripts, `node ../scripts/check-citations.mjs --check-md`; browser tests with `npx playwright test -c /private/tmp/claude-501/s/770013412732/scratchpad/pw.config.ts --workers=1`; Python with `.venv/bin/python -m pytest -p no:warnings`. Screenshot baselines only from the CI `update_snapshots` dispatch, looked at image by image.
- Publish: nothing is live. The Vercel project is paused and the production merge is held by the owner; the live API (AWS) is untouched by this work. "Publishing" here means committing to `redesign/v2-discovery`; pushing needs the owner's go-ahead.
- Roll back: everything before this work is tagged `pre-level-up` (commit 2d32510). `git revert` the level-up commits, or `git reset --hard pre-level-up` on a throwaway branch to compare.

## Before pictures

`docs/level-up/before/`: 15 screens at 1440, 768 and 390 px (production build of `pre-level-up`, reduced motion).

## Work in progress elsewhere

Phase 7 (Listening Bench) is paused at 14 of 28 plans; see `.planning/phases/07-listening-bench/.continue-here.md`. Its remaining plans may need their visual details reconciled with this level-up.

## Research

(filled in from the domain research)

## Angle

(three candidate angles, then the choice)

## Log

- 2026-12-22: Phase 7 paused at a safe point; `pre-level-up` tag; before pictures captured; domain research started.
