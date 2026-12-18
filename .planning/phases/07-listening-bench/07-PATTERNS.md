# Phase 7: Listening Bench - Pattern Map

**Mapped:** 2026-12-18
**Files analyzed:** 41 (new and modified, grouped where they share one analog)
**Analogs found:** 38 / 41
**Paths:** all under `/Users/tylerlubyhoward/Projects/ReefRadar/`; `dashboard-next/` is shortened to `dn/`. Every analog below was confirmed git-tracked (the audio WAVs under `dn/public/audio/marrs/` are tracked; no gitignored mirror path is named).

Line numbers are from files read this session. Where I quote a range I did not re-open, it is cited from RESEARCH.md's verified findings and marked "(RESEARCH)".

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `dn/src/app/listen/layout.tsx` | layout (route) | request-response | `dn/src/app/explore/layout.tsx` | exact |
| `dn/src/app/listen/page.tsx` | route page | request-response | `dn/src/app/explore/page.tsx` | exact |
| `dn/src/features/listen/url-state.ts` | store (URL state) | CRUD (URL) | `dn/src/features/explore/url-state.ts` | exact |
| `dn/src/features/listen/{FeaturedPlayer,CompareSection,LadderSection}.tsx` | component | event-driven | `dn/src/features/explore/Bench.tsx` | role-match |
| `dn/src/features/listen/LandingIsland.tsx` | component (legacy-hosted) | event-driven | `dn/src/features/explore/Bench.tsx` + `app/explore/layout.tsx` fonts | partial |
| `dn/src/features/listen/{SourceLine,ReferenceLabelCluster,ConfoundsBlock,RegionNotes,NativeAudioFallback}.tsx` | component | transform | `dn/src/features/explore/Bench.tsx` (`benchAttribution`, header cluster) | role-match |
| `dn/src/features/listen/confounds.ts` | utility (pure) | transform | `dn/src/features/instrument/compare-math.ts` | role-match |
| `dn/src/features/listen/region-sources.ts` | data module | transform | `dn/src/data/citations.json` + `dn/src/lib/audio-manifest.ts` | partial |
| `dn/src/features/listen/copy.ts` | utility (copy) | transform | `dn/src/features/explore/workspace-copy.ts` | exact |
| `dn/src/features/instrument/band-table.ts` | data module | transform | `BandDefinition` in `dn/src/features/instrument/BandToggle.tsx:28-33` | role-match |
| `dn/src/features/instrument/audio-engine.ts` (edit) | service | streaming | itself (`audio-engine.ts`) | exact |
| `dn/src/features/instrument/{useTransport,CompareDeck,Crossfader,BandToggle,Spectrogram}.tsx` (edit) | component/hook | event-driven | themselves | exact |
| `dn/src/features/explore/{Bench,CompareDialog}.tsx` (edit) | component | event-driven | themselves | exact |
| `dn/src/features/instrument/InstrumentHeader.tsx` (edit `INSTRUMENT_HREFS`) | config | n/a | itself | exact |
| `dn/src/components/layout/ConditionalShell.tsx` (edit) | middleware (layout switch) | request-response | itself (`:18`) | exact |
| `dn/src/app/page.tsx` (edit, island) | route page (legacy) | request-response | itself | exact |
| `dn/src/data/citations.json` (+`lamont2021`, `williams2022`) | data | n/a | `marrs` record, lines 5-26 | exact |
| `scripts/check-citations.mjs` (edit `EXPECTED_IDS`) | utility (CI) | batch | itself (`:35`) | exact |
| `dn/src/features/ui/...` tokens: `dn/src/app/tokens.css` (edit, `data-listen`, `:not([data-island])`) | config | n/a | existing `html:has([data-surface='instrument'])` rules (RESEARCH F2) | exact |
| `scripts/extract_marrs_excerpts.py` (edit: explicit target, key by excerpt id) | script | batch/file-I/O | itself | exact |
| `scripts/build_audio_consumers.py`, `scripts/build_gallery_manifest.py` (edit: skip `surface: "ladder"`) | script | batch | themselves | exact |
| `scripts/tests/test_audio_manifest.py`, `test_build_gallery_manifest.py` (edit), new extract test | test (pytest) | batch | `scripts/tests/test_audio_manifest.py:1-40` | exact |
| `.gitignore` (edit) + `dn/public/audio/ladder/*.wav` (new) | config/asset | file-I/O | `.gitignore:40-47` | exact |
| `dn/tests/unit/{band-table,band-range-format,audio-engine-bands,level-match,crossfade-three,confounds,ladder-copy,listen-copy,listen-type-scale,listen-url,region-sources,source-line}.test.ts(x)` | test (Vitest) | n/a | `tests/unit/{band-toggle.test.tsx,audio-engine.test.ts,compare-math.test.ts,explore-url.test.ts,citations.test.ts}` | exact |
| `dn/tests/unit/copy-claims.test.ts` (edit ALLOW) | test | n/a | itself (`:98-109`) | exact |
| `dn/tests/unit/listen-shots-config.test.ts` (new) | test (config) | n/a | `tests/unit/explore-shots-config.test.ts` | exact |
| `dn/playwright.config.ts` (edit: `listen-shots` project + `testIgnore`) | config | n/a | `explore-shots` project, lines 54-91 | exact |
| `dn/tests/e2e/listen-shots.spec.ts` + `support/listen-shots.ts` | test (visual) | request-response | `tests/e2e/explore-shots.spec.ts` | exact |
| `dn/tests/e2e/listen-{timing,sources,compare,ladder,bands,no-webaudio,keyboard,layout,targets,a11y,url}.spec.ts`, `band-filter-offline.spec.ts` | test (e2e) | request-response | `tests/e2e/explore-url.spec.ts`, `explore-keyboard.spec.ts`, `explore-targets.spec.ts`, `explore-a11y.spec.ts` | role-match |
| `dn/tests/e2e/support/audio.ts` | test util | n/a | `tests/e2e/support/explore.ts` | role-match |
| Legacy e2e edits: `ambient-removed`, `legacy-isolation`, `gallery`, `explore-nav`, `explore-bench`, `reduced-motion`, `legacy-baselines.test.ts` | test | n/a | themselves | exact |
| Landing gallery cards (`dn/src/components/gallery/*`, edit) | component (legacy) | event-driven | `features/explore/Bench.tsx` (consumed through the allowed legacy-imports-features direction) | role-match |
| Legacy `/experience` source line, `/dashboard/compare` axis fix | component (legacy) | transform | `SpectrogramCanvas.tsx:143` (RESEARCH F10) | exact |
| `dn/src/data/audio-manifest.json` mirror `data/audio-manifest.json` (+3 entries) | data | file-I/O | existing nine excerpt entries | exact |

## Pattern Assignments

### `dn/src/app/listen/layout.tsx` (layout, request-response)

**Analog:** `dn/src/app/explore/layout.tsx` (read in full, 78 lines).

**Imports and font instantiation** (lines 1-5, 21-53): copy verbatim. Fonts are called in the layout only so legacy routes download none.
```tsx
import type { Metadata } from 'next';
import { Archivo_Black, Hanken_Grotesk, Newsreader, Spline_Sans_Mono } from 'next/font/google';
import { NuqsAdapter } from 'nuqs/adapters/next/app';

const newsreaderItalic = Newsreader({ subsets: ['latin'], style: 'italic', axes: ['opsz'], variable: '--font-newsreader-italic' });
const newsreaderRoman = Newsreader({ subsets: ['latin'], style: 'normal', axes: ['opsz'], variable: '--font-newsreader-roman', preload: false });
const hanken = Hanken_Grotesk({ subsets: ['latin'], variable: '--font-hanken' });
const splineMono = Spline_Sans_Mono({ subsets: ['latin'], variable: '--font-spline-mono' });
const archivoBlack = Archivo_Black({ subsets: ['latin'], weight: '400', variable: '--font-archivo-black', preload: false });
```

**Surface root + NuqsAdapter** (lines 56-78). Change the metadata title, add `data-listen` to the root div (UI-SPEC A-18), keep the server-rendered `data-surface="instrument"` root (overlays portal into it, `features/ui/Dialog.tsx:57-60` per RESEARCH F2). Do not add a direction attribute (the semantic-token scanner forbids it outside the switcher).
```tsx
return (
  <div data-surface="instrument" data-listen className={`${fontVariables} min-h-dvh bg-ground text-ink font-body`}>
    <NuqsAdapter>{children}</NuqsAdapter>
  </div>
);
```

### `dn/src/app/listen/page.tsx` (route page)

**Analog:** `dn/src/app/explore/page.tsx` (15 lines): client body under `Suspense` with a skeleton shaped like the final layout.
```tsx
export default function ExplorePage() {
  return (
    <Suspense fallback={<WorkspaceSkeleton />}>
      <ExploreWorkspace />
    </Suspense>
  );
}
```
Swap in `ListenPage`/`ListenSkeleton`; the skeleton must reserve the final heights (UI-SPEC "Loading").

### `dn/src/features/listen/url-state.ts` (URL state, CRUD)

**Analog:** `dn/src/features/explore/url-state.ts` (read lines 1-130).

**Imports and history constants** (lines 3-24, 34-35):
```ts
import { createParser, parseAsArrayOf, parseAsString, parseAsStringLiteral, useQueryStates, type inferParserType } from 'nuqs';
const PUSH = { history: 'push' } as const;
const REPLACE = { history: 'replace' } as const;
```
**Custom parser pattern** (lines 63-70, `parseAsSort`): `createParser({ parse, serialize, eq })` returning `null` for anything outside the fixed vocabulary. Use it for `clip` and `cmp` (validate against the manifest id set, accept bare site ids and rewrite once with `replace`).

**Parser table** (lines 95-113): `parseAsStringLiteral(VALUES).withDefault(x).withOptions(PUSH|REPLACE)`. Map to the UI-SPEC table: `clip` and `cmp` PUSH; `listen`, `rung`, `bands` REPLACE; defaults omitted.
```ts
export const exploreParsers = {
  view: parseAsStringLiteral(VIEWS).withDefault('map').withOptions(PUSH),
  cmp: parseAsArrayOf(parseAsString).withDefault([]).withOptions(PUSH),
  bench: parseAsBench.withOptions(REPLACE),
};
export type ExploreState = inferParserType<typeof exploreParsers>;
```
**Rules to copy from the header comment (lines 12-24):** a push write never shares a `setState` call with a replace-only key (nuqs promotes a throttled batch to push); `cv` is owned by `features/contract` and must not be read, written or removed here; write only ids and enum values, never free text.

**Echo of invalid ids:** `dn/src/features/explore/ids.ts:30-36`:
```ts
const MAX_ECHO = 40;
export function echoValue(raw: string): string {
  return raw.length > MAX_ECHO ? `${raw.slice(0, MAX_ECHO)}...` : raw;
}
```
Render only as a React text node (RESEARCH Pattern 4, ASVS V5).

### `dn/src/features/listen/{FeaturedPlayer,CompareSection,LadderSection}.tsx` (components, event-driven)

**Analog:** `dn/src/features/explore/Bench.tsx` (read lines 1-60).

**Imports pattern** (lines 3-26): the fence-compliant import set. Instrument kit through `@/features/instrument`, primitives through `@/features/ui`, manifest helpers from `@/lib/audio-manifest`. Never `@/components`.
```tsx
import { useContract, type ContractSite } from '@/features/contract';
import { ProvenanceChip, SPECTROGRAM_SPEC, Spectrogram, Transport, formatDb, useClipSpectrogram, useTransport, whyPanelDataFromSite,
  type SpectrogramCaption, type SpectrogramHandle, type TransportClip } from '@/features/instrument';
import { Button, EmptyState, STATUS_LABELS, StatusMark } from '@/features/ui';
import { type AudioExcerpt, excerptCaption, excerptCitationId } from '@/lib/audio-manifest';
```
**Core pattern:** `describeExcerpt` (lines 41-45) builds the well's metadata-only description from the excerpt (duration, rate, manifest RMS), never content claims. `useTransport(clips, wells, ...)` plus `useClipSpectrogram` is the whole player wiring; the playhead updates through `SpectrogramHandle.setPlayhead`, not React state. Copy that wiring; generalise `PlaybackReporter` (lines 48-55) and `usePlaybackStopAnnouncer` into the live-region "Playback stopped. Clip changed to {id}." announcement.

**Compare:** wrap the existing `CompareDeck` (`dn/src/features/instrument/CompareDeck.tsx`) and `useCompareClips.ts` in `features/explore`; do not fork. Edits to `CompareDeck.tsx:95-106, 224-226` follow RESEARCH F8 (keep the two-clip label and behaviour byte-identical; three-point mode only with three clips; update the one `tests/unit/compare-deck.test.tsx:426-430` expectation on purpose).

**Ladder:** engine `setGains` (exists in `audio-engine.ts`) with one-hot gains; level gains from `levelMatchGains` over all four (RESEARCH Pattern 2). Rung list is the kit `Listbox`; no numbers, arrows or connectors (UI-SPEC "The ladder").

### `dn/src/features/listen/LandingIsland.tsx` (component hosted by legacy `app/page.tsx`)

**Analog:** the font pattern from `app/explore/layout.tsx` plus `Bench.tsx` wiring. No existing island on a legacy page: partial match.

Deviations to apply (RESEARCH F2, F3, F4, UI-SPEC A-09):
- Root carries `data-surface="instrument" data-listen data-island`, and every page-level `html:has([data-surface='instrument'])` rule in `dn/src/app/tokens.css` (lines about 246-299, 501-506 per RESEARCH) becomes `html:has([data-surface='instrument']:not([data-island]))`. Element-level rules stay.
- Fonts via `next/font/google` in a client component with `display: 'swap', preload: false`; no Newsreader.
- Reads bundled `audio-manifest.json` and `citations.json` only; no `/samples`, no contract.
- Button named exactly "Play"; every e2e locator scoped by `getByRole('region', { name: 'Featured recording' })` (F4).
- No `<section>` with an `h3` (`gallery-parity.spec.ts` compares `main section h3`), no `<canvas>`-free assumption (update `ambient-removed.spec.ts` to allow canvas inside the island only).

### `dn/src/features/listen/{SourceLine,ReferenceLabelCluster,ConfoundsBlock,RegionNotes,NativeAudioFallback}.tsx`

**Analog:** `Bench.tsx` for `benchAttribution` and `BENCH_CLUSTER` use, and `dn/src/features/explore/workspace-copy.ts` for where the strings live. Reuse, do not rebuild: `RLabel`, `ProvenanceChip`, `StatusMark`, `STATUS_LABELS` (`@/features/ui`/`@/features/instrument`), `excerptIdentity`, `doiUrl`, `safeHttpsUrl` (`safe-url.ts`), `haversineKm` (`geo.ts`). Source line comes from the manifest excerpt plus `getCitation` (add optional `short_name: "MARRS"` to the `marrs` record, RESEARCH OQ-4). Dataset display name must not come from the contract (the island cannot wait).

`NativeAudioFallback`: gate on `isAudioSupported()` exported from `audio-engine.ts` (lines 35-44, reads `window.AudioContext ?? webkitAudioContext`); render `<audio controls preload="none">` with `src` from the manifest `url_path`, validated by `isClipPath` (`useClipSpectrogram.ts:47`).

### `dn/src/features/listen/confounds.ts` (pure utility)

**Analog:** `dn/src/features/instrument/compare-math.ts` (`levelMatchGains`, `dbToLinear`, `durationsMatch`, `specsMatch`, `formatGain`; levelMatch target is the quietest clip at `:32-34`). Same shape: pure exported functions, no React, no I/O, unit-tested in `tests/unit/compare-math.test.ts`. `diffClips(clips)` returns a structured result per dimension (place, date, time of day, dataset) plus flags (`multiCountry`); strings are assembled in `copy.ts`. Distance via `haversineKm`. No typed numbers (copy-claims gate).

### `dn/src/features/listen/copy.ts` (copy module)

**Analog:** `dn/src/features/explore/workspace-copy.ts` (exports like `BENCH_CLUSTER`, `BENCH_EMPTY`, `benchAttribution`, `benchNoClip`, `playbackStopped`, used by `Bench.tsx:30`). Constants for fixed strings, functions for computed ones. Ladder strings must avoid recover/recovery/improve/progress/trajectory/heal/"over time" (use "through time"); this file is scanned by `ladder-copy.test.ts` and `copy-claims.test.ts`.

### `dn/src/features/instrument/band-table.ts` (the one band table)

**Analog:** the `BandDefinition` shape, `BandToggle.tsx:28-33`:
```ts
export interface BandDefinition { id: string; label: string; lowHz: number; highHz: number; }
```
Extend with `note` and `citationIds`. Edges 50-800 and 2000-7000 live here only (test scans `src/**` for any other edge pair). Citation ids must resolve in `citations.json` (`tests/unit/citations.test.ts` pattern). No species or guild word in id, label or range text.

### `dn/src/features/instrument/audio-engine.ts` (edit: band graph, press-before-bytes)

**Analog:** itself. Constants and rules to extend, not rewrite:
```ts
const LENGTH_TOLERANCE_S = 0.01;
const GAIN_TIME_CONSTANT_S = 0.015;   // reuse for the band bypass/bandOut ramps
export function equalPowerGains(x: number): { a: number; b: number } { ... }   // line ~50
```
Changes (RESEARCH F7, Pattern 1): move context creation before the `raw.has(id)` check (`:189` runs before `:194`); add `buildBandGraph(ctx, bus, destination, band)` as an exported pure builder (two Butterworth-4 biquads per edge, Q in dB: `20*log10(0.5412)` and `20*log10(1.3066)`); both bands on = bypass only, no filter nodes created. Existing test seam: `tests/unit/audio-engine.test.ts` uses a `contextFactory`; the fake needs `createBiquadFilter` for `audio-engine-bands.test.ts`. Keep "no AudioContext until first play, created and resumed synchronously inside the press" (header comment lines 1-12).

### `dn/src/features/instrument/BandToggle.tsx` (edit)

**Analog:** itself. Keep `formatBandRange` kHz branch byte-identical (fixtures baselines, `band-toggle.test.tsx:56` asserts `'0 to 2.7 kHz'`), add the Hz branch for high edge under 1000. Playing line, citation line and notes disclosure are opt-in props, default off (RESEARCH F9), so `fixtures-transport.spec.ts:303` (`Playing the selected bands...`) and the fixtures-shots baselines are untouched. Bands stay a prop; the app passes only `BAND_TABLE`.

### `dn/src/components/layout/ConditionalShell.tsx` and `InstrumentHeader.tsx`

**Analog:** themselves. Add `/listen` and `/listen/*` next to `/experience`, `/explore`, `/dev` (`ConditionalShell.tsx:18`; extend `conditional-shell.test.tsx`). `INSTRUMENT_HREFS.Listen` -> `/listen/` (update `composition-parts.test.tsx:26-27` and `explore-nav.spec.ts:19`). The legacy Navbar is not edited.

### `dn/src/data/citations.json` (+ two records)

**Analog:** the `marrs` record (lines 5-26). Required fields enforced by `check-citations.mjs:36`: `id, title, authors, year, licence`. Copy the shape:
```json
"lamont2021": {
  "id": "lamont2021", "kind": "paper",
  "title": "...", "authors": ["..."], "year": 2021,
  "publisher": "Journal of Applied Ecology",
  "doi": "10.1111/1365-2664.14089", "url": "https://doi.org/10.1111/1365-2664.14089",
  "licence": "CC BY 4.0", "licence_url": "https://creativecommons.org/licenses/by/4.0/",
  "short": "Lamont et al. 2021",
  "verified_from": "https://api.crossref.org/works/10.1111/1365-2664.14089"
}
```
Fill title and authors from Crossref, not memory (RESEARCH F13: issued 2021-12-07, vol 59 issue 3, CC BY 4.0). `williams2022`: Ecological Indicators 140, 108986, doi 10.1016/j.ecolind.2022.108986, CC BY 4.0. Also add `"short_name": "MARRS"` to `marrs`.

**`scripts/check-citations.mjs:35`:** `const EXPECTED_IDS = ['marrs', 'surfperch', 'irma', 'coralsoundexplorer', 'sanctsound'];` append `'lamont2021', 'williams2022'`, then `node scripts/check-citations.mjs --write-md` to regenerate `docs/CITATIONS.md`; CI runs `--check-md`. The scanner flags a line holding both `MARRS` and `2024` anywhere under `dashboard-next/src` (scope all).

### `dn/tests/unit/copy-claims.test.ts` (edit ALLOW)

**Analog:** the existing entries, lines 98-109. ALLOW matches per (file, phrase) (`:160`) and an unused entry fails `:196-203`; each `reason` must exceed 20 chars (`:179`).
```ts
export const ALLOW: AllowEntry[] = [
  { file: 'src/app/about/page.tsx', phrase: 'bleach', reason: 'About page "What It Cannot Measure" list names bleaching as out of scope (a negative statement)' },
];
```
Add one entry per banned phrase that actually appears in `src/features/listen/region-sources.ts` (likely `grouper`, `damselfish`, `parrotfish`, `snapping shrimp`; check the BANNED list at `:23-97` first). Keep `overfish`, `coral cover`, `bleach`, `recovery in sound` out of the notes (RESEARCH F11). Reason text: region notes quote published attribution with a citation and a "cannot show which animal" line.

### `dn/src/features/listen/region-sources.ts` (data module)

No exact analog (partial: `citations.json` records plus `lib/audio-manifest.ts` typed JSON helpers). Follow RESEARCH Pattern 3: key by region id derived from site-id prefix (`ind_` -> `south_sulawesi`, ...); record `{ regionId, band, attributedTo[], basis, cites[], place, preprint? }`; reference list `{ id, authors, year, title, venue, doi, read }` validated by `region-sources.test.ts` (DOI shape, id uniqueness, every `cites` resolves, no `snippet`). Test that every site in `contracts/bucket/v*/sites.json` and every manifest excerpt maps to exactly one region id.

### Python: `scripts/extract_marrs_excerpts.py` (edit)

**Analog:** itself. Today's shape (lines 326-353, 106-156): `existing_by_site = {e["site_id"]: e ...}`, `updated_by_site[site_id] = entry` (replaces the committed per-site entry), `select_file(filenames, target_time, skip_days)` has no way to name a date. Change to key by `excerpt_id`, add an explicit `--target` (date+time or file name) and update the `selection_rule` text. Keep the structure of `main()` (argparse at line 306-314, fail-fast membership checks before any download at 331-347). Reuse `get_zip_central_directory` / `download_file_from_zip` from `download_marrs_samples.py` (RESEARCH). Listing-only first step before any WAV (F14); the owner go-ahead gate precedes downloads.

### Python: `scripts/build_audio_consumers.py` and `build_gallery_manifest.py` (edit)

**Analog:** themselves. `build_audio_consumers.py:94` `excerpts_by_site_id = {e["site_id"]: e for e in manifest["excerpts"]}` is last-wins; filter out entries with `"surface": "ladder"` before building it (and the same filter in `build_gallery_manifest.py:120-135`, the TS twin `lib/audio-manifest.ts:150-166` `compareLocations()`). ATTRIBUTION.md text at `:164` mentions folders; add `ladder/`. CI order: extract, `build_gallery_manifest.py`, `build_audio_consumers.py`, `validate_audio_manifest.py`, `build_api_fixtures.py`.

### Python tests

**Analog:** `scripts/tests/test_audio_manifest.py` (lines 1-40): module-level `sys.path.insert(0, SCRIPTS_DIR)`, load `data/audio-manifest.json` plus the site snapshot, call the script's own functions, assert no failures. Add: a test that the excerpt-id keying keeps the committed `ind_D1_20220830_120000` entry; a test that gallery and compare builders skip ladder entries; edit `test_build_gallery_manifest.py:56-58` (`test_one_sample_per_excerpt`) on purpose. Python 3.12 + requests + numpy required (CI only on this machine).

### Assets and git

**Analog:** `.gitignore:40-47`:
```
*.wav
!dashboard-next/public/audio/*.wav
!dashboard-next/public/audio/compare/**/*.wav
!dashboard-next/public/audio/marrs/*.wav
```
Add `!dashboard-next/public/audio/ladder/*.wav`. New WAVs go in `public/audio/ladder/`, not `marrs/` (preprocessor tests hard-wire nine files: `test_parity.py:20`, `test_embedding_fixture.py:66`). Extend `tests/unit/support/clips.ts` (reads only `marrs`).

### Playwright: `listen-shots` project

**Analog:** `playwright.config.ts` lines 54-91.
```ts
testIgnore: /visual\.spec\.ts|-live\.spec\.ts|gallery-parity\.spec\.ts|review\.spec\.ts|style-fingerprint\.spec\.ts|(^|[\\/])fixtures\.spec\.ts$|(^|[\\/])explore-shots\.spec\.ts$/,
...
{
  name: 'explore-shots',
  testMatch: /(^|[\\/])explore-shots\.spec\.ts$/,
  snapshotPathTemplate: '{testDir}/{testFilePath}-snapshots/{arg}-{projectName}-{platform}{ext}',
  use: { ...devices['Desktop Chrome'], reducedMotion: 'reduce' },
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.001, animations: 'disabled' } },
},
```
Copy as `listen-shots` (anchored regex), add `(^|[\\/])listen-shots\.spec\.ts$` to the `e2e` `testIgnore` (anchored, so `listen-url.spec.ts` etc. keep running). Also: CI "Update listen snapshots" dispatch, `.gitattributes` LFS line, never generate baselines locally.

**Config test analog:** `tests/unit/explore-shots-config.test.ts` (`// @vitest-environment node`; `project(name)`, `matches(pattern, file)` helpers; asserts the e2e project ignores the spec, the new project matches only it, Windows-path variant, and baseline files expected). Copy it as `listen-shots-config.test.ts`, with `expectedListenBaselineFiles` from `tests/e2e/support/listen-shots.ts` (copy `support/explore-shots.ts`).

**Spec analog:** `tests/e2e/explore-shots.spec.ts` (lines 1-50): `test.afterEach(({ page }) => expectNoUnhandledApiCalls(page))`, `SNAPSHOT_DIR`, self-skip unless `PW_VISUAL=1`, CI fails closed on missing baselines, canvases hidden by stylesheet (`support/explore-shots.css`), readiness = fonts, `[data-ready]` wells, no `aria-busy`, two animation frames.

### Playwright e2e specs

**Analog:** `tests/e2e/explore-url.spec.ts` (lines 1-60): imports `expectNoUnhandledApiCalls, mockApi` from `./support/mock-api`, afterEach guard, JSON fixtures read from `contracts/bucket/v1/sites.json` and `src/data/audio-manifest.json`, fresh-context URL restore. Use for `listen-url.spec.ts`. For `listen-timing`, `listen-no-webaudio` and the AudioContext recorder, use the `addInitScript` stubs and mockApi override pattern from RESEARCH "Code Examples" (`tests/e2e/explore-fixes.spec.ts:186`, `gallery.spec.ts:35`, `[data-transport-status]` from `fixtures-transport.spec.ts:58`). Put the recorder, Web-Audio remover and CDP throttle in `tests/e2e/support/audio.ts`.

**Legacy specs to edit on purpose (RESEARCH F3):** `ambient-removed.spec.ts:14,27` (canvas count), `legacy-isolation.spec.ts:146,156,161` (`/` now has one `[data-surface][data-island]`, dark body and smooth scroll preserved), `gallery.spec.ts:55-56,74,95` (scope Play locator to the gallery card; no "Hz)" text), `gallery-parity.spec.ts` (no new `section h3`), `legacy-baselines.test.ts` hashes after CI regeneration.

## Shared Patterns

### Feature fence
**Source:** `dn/eslint.config.mjs` + `scripts/check-feature-fence.mjs`, and every import block in `features/explore/Bench.tsx:3-26`.
**Apply to:** everything under `dn/src/features/listen/` and `features/instrument/`. No `@/components` import; only `features/contract` reaches the contract CDN (`scripts/check-contract-fence.mjs`). Legacy files (`app/page.tsx`, `components/gallery/*`) may import features.

### Semantic tokens and classes
**Source:** `tests/unit/semantic-tokens.test.ts` (enforced), CLAUDE.md. Tailwind v4 utilities over semantic tokens only; join with `clsx`, not `cn` or tailwind-merge in kit components (`BandToggle.tsx:3` imports `clsx`). Four font sizes only (12, 16, 24, 40) under `[data-listen]`; spacing 4/8/16/24/32/48/64.

### Reference label vs model reading
**Source:** `RLabel`, `ProvenanceChip`, `excerptIdentity` in `features/instrument`. **Apply to:** every surface showing a status word. Solid rule and "REFERENCE LABEL" eyebrow plus "Assigned by {label_assigned_by}"; no `MODEL READING` anywhere in Phase 7 (asserted by test).

### URL echo and input validation (ASVS V5)
**Source:** `features/explore/ids.ts:30-36` (`echoValue`), `useClipSpectrogram.ts:47` (`isClipPath`), `safe-url.ts` (`doiUrl`, `safeHttpsUrl`). **Apply to:** `url-state.ts`, `SourceLine`, notices, all external links (`rel="noopener noreferrer"`).

### Autoplay and exclusivity
**Source:** `audio-engine.ts` header (lines 1-12). **Apply to:** all players. Nothing starts without a press; context created and resumed inside the press before any `await`; one module-level zustand "now playing" owner inside `useTransport` (RESEARCH Pattern 5).

### No typed numbers or dates in copy
**Source:** `tests/unit/copy-claims.test.ts` scanning `src/**` plus `public/audio/ATTRIBUTION.md` and the compare manifest (`EXTRA_FILES`, `:23-26`). **Apply to:** all strings; compute levels, distances, durations, dates from manifest and contract.

### Level matching
**Source:** `compare-math.ts` (`levelMatchGains`, attenuation-only, target = quietest, rounded to 0.1 dB, `formatGain` with U+2212). **Apply to:** compare deck (3 clips), ladder (4), never re-run per band.

## No Analog Found

| File | Role | Data Flow | Reason |
|---|---|---|---|
| `dn/src/features/listen/LandingIsland.tsx` (host mechanics) | component | event-driven | No instrument island exists inside a legacy page; follow RESEARCH F2/F3 and the layout font pattern |
| `dn/src/features/listen/region-sources.ts` | data module | transform | No cited, per-region prose data file exists; use RESEARCH region table and Pattern 3 |
| `dn/tests/e2e/band-filter-offline.spec.ts` | test | batch | No `OfflineAudioContext` spec exists; run production `buildBandGraph` on a committed WAV, gate on guard bands (>=24 dB down) and in-band (>= -3 dB), per RESEARCH F5 |
| Native `<audio>` fallback player | component | streaming | No existing native player in features; build from `isAudioSupported()` plus `isClipPath` |

## Metadata

**Analog search scope:** `dn/src/app/explore`, `dn/src/features/{explore,instrument}`, `dn/tests/{unit,e2e}`, `dn/playwright.config.ts`, `scripts/*.py`, `scripts/tests`, `scripts/check-citations.mjs`, `dn/src/data/citations.json`, `.gitignore`.
**Files read this session:** CONTEXT, RESEARCH, UI-SPEC, `app/explore/{layout,page}.tsx`, `features/explore/{url-state.ts (1-130), Bench.tsx (1-60), ids.ts (30-60)}`, `features/instrument/{audio-engine.ts (1-60), BandToggle.tsx (1-40)}`, `copy-claims.test.ts` (ALLOW area), `explore-shots-config.test.ts` (1-50), `playwright.config.ts` (explore-shots region), `explore-shots.spec.ts` (1-50), `explore-url.spec.ts` (1-60), `extract_marrs_excerpts.py` (100-160, 300-370), `build_audio_consumers.py` (85-130), `test_audio_manifest.py` (1-40), `check-citations.mjs` (1-40), `citations.json` (1-30).
**Not re-read (cited from RESEARCH.md verified lines):** `tokens.css` selectors, `useTransport.ts`, `CompareDeck.tsx`, `Crossfader.tsx`, `ConditionalShell.tsx:18`, legacy e2e line numbers, gallery builders.
**Pattern extraction date:** 2026-12-18
