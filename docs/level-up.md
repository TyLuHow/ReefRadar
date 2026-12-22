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

Full notes: three reviews (visual language, best work, real data), kept in the session scratchpad and summarised here. Strongest finds, one line each on what to take:

1. Kaplan, Mooney et al. 2015, MEPS 533, Fig. 7 — https://www2.whoi.edu/site/amooney/wp-content/uploads/sites/31/2018/01/Kaplan_Mooney_etal_2015_MEPS_216664.pdf — a reef's 24 hours as a landform; dusk and dawn rise as ridges on the reef with the most coral. Take: the day as the picture, ridges as the thing to see.
2. Lin et al. 2023, Oceanography, Fig. 5 — https://tos.org/oceanography/assets/docs/ocean-observing-2023-lin.pdf — long-term spectrograms where night lights the shrimp band in vertical bands. Take: day and night as bands across one continuous strip.
3. Pattern Radio: Whale Songs (Google, NOAA) — https://patternradio.withgoogle.com/ — months of hydrophone audio as one full-bleed spectrogram with a fixed playhead and a time ruler. Take: pre-rendered tiles, one continuous strip, scrub by dragging.
4. MBARI Soundscape Visual Browser — https://www.mbari.org/data/soundscape-visual-browser/ — a whole day above, a lens funnelling one hour into a detail view below. Take: overview to detail funnel.
5. The Great Animal Orchestra (Krause, UVA) — https://uva.co.uk/features/great-animal-orchestra-cartier-foundation — spectrogram as the room, one thin playhead, tiny labels placed next to the sound they name. Take: labels on the sound, not in a legend.
6. Lamont et al. 2022, "The sound of recovery" — https://repository.essex.ac.uk/31858/ — the MARRS ladder; healthy and restored reefs share the number of distinct sound types, loudness alone does not separate them; the 10 sound types with their shapes and peak times. Take: never show the ladder as loudness; name sounds by type and time.
7. iZotope RX spectrogram — https://www.izotope.com/en/learn/understanding-spectrograms — resolution and a black floor make a spectrogram look expensive. Take: high resolution, true-black silence.
8. Merlin Sound ID — https://www.macaulaylibrary.org/2021/06/22/behind-the-scenes-of-sound-id-in-merlin/ — your clip above a reference, same scales. Take: same-scale stacking for comparison.
9. NOAA fathogram over coral heads — https://noaa.gov/media/99883 — ruled grid with labels set inside it, fix marks along the edge, hand notes. Take: ticks and labels inside the record, marks along the top edge for events (sunrise, sunset).
10. Allen Coral Atlas — https://allencoralatlas.org/atlas/ — reefs drawn as their real zones (CC BY 4.0, non-commercial terms on the site). Take: later, real reef outlines instead of pins.
11. Calling in Our Corals (Google Arts & Culture) — https://artsandculture.google.com/experiment/calling-in-our-corals/zgFx1tMqeIZyTw — the closest neighbour; ear-training first. Avoid its pink glowing pills and decorative bubbles.
12. Lillis & Mooney 2018 (snapping shrimp) and Hobson 1972 (the dusk "quiet period" is not silent) — facts for captions.

Facts the picture depends on (checked by the reviewers):
- The four ladder sites (ind_D1, ind_N1, ind_R1, ind_H1, Bontosua reef, Spermonde) have a one-minute recording at the top of every hour on 2022-09-08, 96 files, 86.4 MiB by range from figshare 29958062 (CC BY 4.0). The recorder headers say "(UTC+8)": the filenames are local time (WITA).
- Sunrise 05:59 and sunset 18:01 local time on 8 Sept 2022 at Spermonde (reviewer's calculation; confirm with a second source before showing).
- Fish calls sit below about 800 Hz (50–800 Hz band), shrimp snaps in 2–7 kHz; the shrimp band rises at night; fish sound types peak at dawn, dusk or night (Lamont et al.).

## Angle

Three candidates:
- A. The paper record: the reef printed like a Sona-Graph sonagram or echo-sounder roll, grey burns on cream ruled paper, a typed reference card per site. Dropped: it means light spectrograms, which breaks the locked dark wells.
- B. The reef's day: one continuous 24-hour sonagram of the four ladder reefs, recorded at the same minute of every hour on 8 September 2022 and stacked from degraded to healthy, so the dawn and dusk choruses rise as ridges and the night shrimp band glows. You drag the hour line across the day and hear that reef at that hour.
- C. Plan and section: each site drawn as its real reef zones (Allen Coral Atlas) with a section showing the recorder on the slope. Kept for later (map); not the main picture: mostly still, and the atlas terms rule out live use.

Chosen: B.

Big idea: the reef's day is the picture: four real reefs, degraded to healthy, heard every hour of one day, drawn as one continuous sonagram in a dark well where brightness is sound energy on the project's one fixed scale. The main control acts on the picture: drag the hour line across the day (or press the arrow keys), and that reef at that hour plays; the funnel below opens the hour into its full one-minute spectrogram.

Material, light, camera: an echo-sounder roll seen flat, from above, under one light, the sound itself (magma, black floor, the shared -120 to -50 dB scale); the page around it stays the light editorial paper of the instrument; marks along the top edge for sunrise and sunset like fix marks on a fathogram; labels set inside the record next to what they name. Rendered in advance (offline spectrogram tiles from the real files), drawn live on a canvas; dragging redraws only the hour line, nothing animates while idle.

## Log

- 2026-12-22: Phase 7 paused at a safe point; `pre-level-up` tag; before pictures captured; domain research started.

### Paused 2026-12-22 (usage limit)
- Committed, not yet wired into any page: `scripts/build_reef_day.py` (assets builder, no test yet) and `dashboard-next/src/features/reef-day/` (manifest, geometry, ReefDayPicture canvas, ReefDay section). Type-check clean; not rendered or tested.
- The 24-hour download (`data/marrs/diel-20220908/`) was still running in the background; rerun the scratchpad `fetch_24h_resume.py` if files are missing, then `.venv/bin/python scripts/build_reef_day.py`.
- Next: pytest for the builder plus an independent number check, unit tests for geometry, place `<ReefDay />` on `/` and `/listen`, then the judge rounds, reviews and after pictures.
