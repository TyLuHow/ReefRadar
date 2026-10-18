# Phase 6: Instrument Shell & Atlas - Pattern Map

**Mapped:** 2026-10-18
**Files analyzed:** 34 new or modified (grouped below)
**Analogs found:** 29 / 34 (5 have no real analog; pure-function and nuqs files rely on RESEARCH.md)

All paths are under `C:/Users/TylerLubyHoward/reefradar/dashboard-next/` unless noted. Line numbers were read this session.

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match |
|---|---|---|---|---|
| `src/app/explore/layout.tsx` | layout (server, fonts, surface root) | request-response | `src/app/dev/layout.tsx` + root div from `src/features/fixtures/FixturesApp.tsx:243-259` | exact |
| `src/app/explore/page.tsx` | route (server, Suspense) | request-response | `src/app/dev/fixtures/page.tsx` (shape) | role-match |
| `src/features/explore/ExploreWorkspace.tsx` | component (grid composition) | event-driven | `src/features/fixtures/FixturesApp.tsx:190-235` | role-match |
| `src/features/explore/AtlasStage.tsx` | component (MapLibre basemap) | event-driven | `src/features/map/WorldMap.tsx:133-160` | role-match |
| `src/features/explore/MarkLayer.tsx` | component (DOM overlay, roving focus) | event-driven | `src/features/map/ReefMap.tsx` (easeTo + reduced motion), `features/ui/StatusMark.tsx` | partial |
| `src/features/explore/SoundPlot.tsx`, `geometry.ts` | component + utility | transform | `src/features/charts/StripPlot.tsx`, `ui/status-shapes.ts` | partial |
| `src/features/explore/url-state.ts` | hook (nuqs) | request-response | none in repo (RESEARCH Pattern 1) | no analog |
| `src/features/explore/derive.ts` | utility (pure) | transform | `src/features/ui/count-by.ts` | role-match |
| `src/features/explore/nearest.ts`, `offsets.ts`, `cone-nav.ts` | utility (pure) | transform | `src/features/instrument/geo.ts` (+ `tests/unit/geo.test.ts`) | role-match |
| `src/features/explore/FilterRail.tsx`, `FacetCard.tsx` | component | event-driven | `src/features/instrument/Legend.tsx` (interactive), `ui/ToggleGroup.tsx` | role-match |
| `src/features/explore/InspectorPanel.tsx`, `views/*` | component | request-response | `src/features/fixtures/sections/CompositionInspector.tsx`, `instrument/WhyPanel.tsx` | role-match |
| `src/features/explore/InspectorSheet.tsx` | component (non-modal drag sheet + RAC Modal at Full) | event-driven | `src/features/ui/Sheet.tsx` | role-match |
| `src/features/explore/Bench.tsx`, `CompareChips.tsx` | component | streaming/audio | `src/features/fixtures/parts/useFixtureClip.ts` + `sections/MotionSection.tsx` | exact |
| `src/features/explore/store.ts` | store (zustand, transient) | event-driven | `src/features/contract/version.ts` (`useContractVersionStore`), `src/stores/analysis-store.ts` | role-match |
| `src/features/contract/client.ts` (+ `fetchVerifiedBytes`, `loadEmbeddings`) | service | file-I/O | same file `fetchVerified` lines 71-117 | exact |
| `src/features/contract/hooks.ts` (+ `useEmbeddings`) | hook | request-response | `useProjection` lines 227-261 | exact |
| `src/features/contract/index.ts` | barrel | n/a | same file | exact |
| `src/features/instrument/InstrumentHeader.tsx` (rewrite, client) | component | request-response | same file + `ui/Sheet.tsx` for mobile menu | exact |
| `src/features/instrument/DataTable.tsx` (additive props) | component | CRUD | same file lines 119-279 | exact |
| `src/components/layout/ConditionalShell.tsx` | component | request-response | same file line 15 | exact |
| `src/styles/tokens.css` (+ layout/duration tokens) | config | n/a | existing `--duration-*` and reduced-motion override blocks (tokens.css ~278-300) | exact |
| `src/features/fixtures/sections/ExploreWorkspaceSection.tsx`, `registry.tsx`, `slugs.ts` | fixture section | request-response | `sections/MotionSection.tsx`, `registry.tsx` | exact |
| `tests/unit/explore-*.test.ts(x)` | test | n/a | `tests/unit/data-table.test.tsx`, `contract-projection.test.tsx`, `geo.test.ts`, `conditional-shell.test.tsx` | exact |
| `tests/unit/semantic-tokens.test.ts` (SCAN_DIRS), `conditional-shell.test.tsx` | test edits | n/a | same files | exact |
| `tests/e2e/explore*.spec.ts` | e2e | n/a | `tests/e2e/maps.spec.ts` (stub style, mockApi, `__reefMap`) | exact |

## Pattern Assignments

### `src/app/explore/layout.tsx` (server layout, fonts, stable surface root)

**Analog:** `src/app/dev/layout.tsx` lines 1-63. Copy the five `next/font/google` calls verbatim (variable names are the ones tokens.css reads). Do NOT put them in the root layout (legacy routes must download nothing new).

```typescript
import type { Metadata } from 'next';
import { Archivo_Black, Hanken_Grotesk, Newsreader, Spline_Sans_Mono } from 'next/font/google';
const newsreaderItalic = Newsreader({ subsets: ['latin'], style: 'italic', axes: ['opsz'], variable: '--font-newsreader-italic' });
const hanken = Hanken_Grotesk({ subsets: ['latin'], variable: '--font-hanken' });
const splineMono = Spline_Sans_Mono({ subsets: ['latin'], variable: '--font-spline-mono' });
// ... newsreaderRoman (preload:false), archivoBlack (weight '400', preload:false)
export default function DevLayout({ children }) {
  const fontVariables = [newsreaderItalic.variable, /* ... */].join(' ');
  return <div className={fontVariables}>{children}</div>;
}
```

Differences to apply: drop `robots: noindex` (explore is a public route; set a normal title). Add the surface root as a **server-rendered stable** element (Pitfall 7, Phase 4 04-10): `<div data-surface="instrument" className={fontVariables + ' ' + SURFACE_CLASS}>`, with **no** `data-direction` (Atlas is the default via `[data-surface='instrument']:not([data-direction])`; the semantic-token scanner forbids the string `data-direction` outside two exempt files). Wrap children in `NuqsAdapter` (`nuqs/adapters/next/app`) here only.

Surface-root reference: `FixturesApp.tsx:243-259` (`FixturesSurfaceFallback` carries `data-surface="instrument"` so prerendered HTML paints the atlas ground; `SURFACE_CLASS` is defined in that file, reuse its value or export a shared const).

### `src/app/explore/page.tsx` (server, Suspense)

**Analog:** `src/app/dev/fixtures/page.tsx` (async server page that renders one client app) and `src/app/providers.tsx` (Suspense isolation of `useSearchParams` consumers).

```typescript
export default function ExplorePage() {
  return <Suspense fallback={<WorkspaceSkeleton />}><ExploreWorkspace /></Suspense>;
}
```
Skeleton must match the final grid (rail 288 / atlas / inspector 400). Lazy-load the map exactly as `src/app/sites/page.tsx:11-27` does (`dynamic(() => import('@/features/map')..., { ssr: false, loading })`) but the loading fallback must use instrument tokens (`Skeleton`, "Loading sites…"), not the legacy inline rgba styles shown there.

### `src/features/explore/AtlasStage.tsx` (MapLibre basemap and camera only)

**Analog:** `src/features/map/WorldMap.tsx` lines 1-12, 133-160. Reuse imports and the `<Map>` prop set; marks are NOT react-map-gl `Marker`s.

```typescript
import { Map, AttributionControl, type MapRef } from 'react-map-gl/maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';
import { mapLib } from './setup';            // in explore: import { mapLib, WORLD_MAP_STYLE, detectWebGL2Support, isFatalMapError } from '@/features/map'
...
<Map onError={onMapError} ref={mapRef} mapLib={mapLib} mapStyle={WORLD_MAP_STYLE}
     initialViewState={initialViewState} style={{ width: '100%', height: '100%' }}
     scrollZoom={true} dragRotate={false} attributionControl={false} onLoad={() => setReady(true)}>
  <AttributionControl compact={false} position="bottom-right" />
```
Add per RESEARCH Pattern 2: `keyboard={false}`, `touchPitch` off, portal `MarkLayer` into `mapRef.current.getMap().getCanvasContainer()`, `pointer-events:none` on the layer and `auto` on buttons. Do NOT reuse `MapShell`'s fallback panels/`MapErrorBoundary` rendering (raw legacy colours); only reuse its predicates (`detectWebGL2Support`, `isFatalMapError`, `prefersReducedMotion` at `MapShell.tsx:7-31`). Check `features/map/index.ts` line 2 exports: `detectWebGL2Support`, `prefersReducedMotion` are exported; `isFatalMapError` may need an export (RESEARCH says it exists; verify, add to the barrel if missing).

**Camera/reduced-motion pattern** (`ReefMap.tsx:109-120`):
```typescript
map?.easeTo({ center: [site.longitude, site.latitude], zoom: Math.max(map.getZoom(), 5),
              duration: prefersReducedMotion() ? 0 : 800 });
```
Explore variant: read `--duration-atlas-fly` from the surface via `getComputedStyle`, `0` => `jumpTo` (RESEARCH Pattern 3). E2E hook: expose `window.__exploreMap` only when `process.env.NEXT_PUBLIC_E2E_HOOKS === '1'`, copying the `__reefMap` guard at `ReefMap.tsx:~180`.

### `src/features/explore/MarkLayer.tsx` (real buttons, imperative positioning, morph)

**Analogs:** `src/features/ui/StatusMark.tsx` + `ui/status-shapes.ts` (shape geometry: `STATUS_PATH`, `STATUS_FILL_CLASS`, `STATUS_LABELS`, `HABITAT_STATUSES` lines 18-28, 87-107). Draw marks as SVG using `STATUS_PATH[status]` in the 16-unit box; the hexagon is the only local geometry (put it in `geometry.ts`). Colour only through `fill-hab-*` classes or `statusColorVar` (never `STATUS_COLORS`, `features/map/layers.ts`).

Imperative-position rule (RESEARCH Pattern 2): write `el.style.transform` in `map.on('move')`, never in JSX. Morph: toggle a `data-morphing` attribute and use a Tailwind class like `transition-transform duration-(--duration-atlas-morph) ease-(--ease)` (the same `duration-(--token)` syntax as `Sheet.tsx:51`: `transition-[opacity,translate] duration-(--duration-base) ease-(--ease)`). Tokens.css base reset sets `transition: none` on the surface; the utility must win by layer order as `Sheet.tsx` does.

Reduced motion: `useReducedMotion(ref?)` from `@/features/ui` (`features/ui/motion.ts:30-49`) is the only exported helper; it has NO tweening function (UI-SPEC claim of "d3-interpolate through motion.ts" is wrong, use CSS transition).

### `src/features/explore/url-state.ts` (nuqs)

**No in-repo analog** (nuqs is new). Use RESEARCH Pattern 1 code verbatim (`useQueryStates(exploreParsers)`, push on view/lens/site/cluster/cmp, replace on filters/sort/bench/camera). Reuse `HABITAT_STATUSES` from `@/features/ui` as the status literal list. Constraint: one push in a batch promotes the batch to push (nuqs source). Tests wrap in `withNuqsTestingAdapter` from `nuqs/testing`. Existing URL consumer to keep compatible: `ContractVersionSync` reads `?cv=` via Next `useSearchParams` (see `src/features/contract/ContractVersionSync.tsx`, isolated under Suspense in `src/app/providers.tsx`); add a test that `?cv=2` survives a selection push.

### `src/features/explore/derive.ts` (filter predicate, facet counts, clusters)

**Analog:** `src/features/ui/count-by.ts` lines 13-21 (pure, ordered map, zeros included, "never a typed figure").

```typescript
export function countBy<T>(items: readonly T[], accessor: (item: T) => HabitatStatus): Map<HabitatStatus, number> {
  const counts = new Map<HabitatStatus, number>(HABITAT_STATUSES.map((status) => [status, 0]));
  for (const item of items) { ... }
  return counts;
}
```
Site shape to filter on (`src/features/contract/schema.ts:143-168`): `site_id, country, region, location_label, latitude, longitude, status, reference_role ('acoustic_reference'|'location_only'), dataset_id, dataset_name, doi, doi_note, dataset_url, licence, licence_url, label_source_name, label_assigned_by, label_original, label_definition, status_basis, period, label_note, embedding_row (number|null), projection ({x,y}|null)`. Import type from `@/features/contract` (`ContractSite`). "Has a recording" = `allExcerpts().some(e => e.site_id === id)` from `@/lib/audio-manifest`. Invariants already enforced by Zod (`schema.ts:173-205`): location-only => `embedding_row === null && projection === null`.

### `src/features/explore/nearest.ts`, `offsets.ts`, `cone-nav.ts`

**Analog:** `src/features/instrument/geo.ts` (`haversineKm`) and its test `tests/unit/geo.test.ts`: small pure module, one export per function, tested against hand-checked values. For `nearest.ts` the test must compare against a committed numpy reference for all 48 sites (RESEARCH Pattern 7). Use `DataView.getFloat32(i*4, true)` decoding (done in the contract client, not here).

### `src/features/contract/client.ts` (+ `fetchVerifiedBytes`, `loadEmbeddings`)

**Analog:** same file, `fetchVerified` lines 71-117. Split it: bytes half (lines 77-103) becomes `fetchVerifiedBytes(url, expectedSha256, where): Promise<ArrayBuffer>`; JSON half (105-116) stays in `fetchVerified` calling it. Keep error mapping identical:

```typescript
response = await fetch(url, { credentials: 'omit' });            // header-free (contract-no-preflight.test.ts)
if (response.status === 403 || response.status === 404) throw new ContractNotFoundError(...)
if (!response.ok) throw new ContractFetchError(`The contract server answered HTTP ${response.status}.`, { ...where, status: response.status });
...
const actual = await sha256Hex(bytes, where);
if (actual !== expectedSha256) throw new ContractIntegrityError('Contract data does not match its published sha256 and was rejected.', where);
```
`loadEmbeddings(manifest)` copies `loadArtifact` lines 176-188 (`isPresent(entry)`, `resolveArtifactUrl(contractBaseUrl(), entry.uri, version)`) and the count-check style of `loadContractSites` lines 191-200 (`throw new ContractIntegrityError(..., { version, path })`): reject unless `byteLength === entry.bytes === count*dim*4`. Add the new fetch site to the contract-fence / no-preflight allowlist tests (`tests/unit/contract-fence.test.ts`, `contract-no-preflight.test.ts`).

### `src/features/contract/hooks.ts` (+ `useEmbeddings`)

**Analog:** `useProjection`, lines 227-261. Copy exactly, changing the key name, loader and result type:

```typescript
const embeddings = useQuery({
  queryKey: versionedKey(contract.version, 'embeddings', contract.verified),
  queryFn: () => loadEmbeddings(manifest as ContractManifest),
  enabled: manifest !== undefined,
  staleTime: Infinity, gcTime: Infinity, retry: retryTransient,
  placeholderData: contract.following ? keepPreviousData : undefined,
});
// refetch = refetchContract + refetchEmbeddings; splitErrors([{ ...embeddings, error: embeddings.error as Error | null }]);
// return { data, version, following, verified, isLoading: embeddings.data === undefined && error === null, error, refreshError, refetch }
```
Export from `features/contract/index.ts` (line 6 export list). Test: copy `tests/unit/contract-projection.test.tsx` (uses `installContractFetch`, `readContractJson`, `resetContractStore`, `setContractPin` from `tests/unit/support/contract-fetch`); binary body needs support in that helper.

### `src/features/instrument/InstrumentHeader.tsx` (rewrite to client + real hrefs + mobile menu)

**Analog:** same file lines 15-60 (keep `contractChipText`, `LINK` class, `rule-top-heavy` rule, `clsx` not `cn`). Change `INSTRUMENT_DESTINATIONS` to `['Listen','Explore','Analyze','Methods']`, hrefs `/experience`, `/explore`, `/dashboard/analyze`, `/about` (use `next/link`; note trailingSlash is true). Add `'use client'`. Current-item style stays: `isCurrent ? 'text-accent font-semibold underline decoration-2' : 'text-ink'` + `aria-current="page"`. Mobile menu: Phase 4 `Sheet` (`Sheet.tsx:67-92`: `<Sheet side="right" title="Menu" trigger={<Button ...>} isOpen onOpenChange>`), trigger is a RAC Button with `aria-label="Menu"`, `aria-expanded`. Dependent files to update: `features/fixtures/sections/Composition*.tsx` (consumers via `parts/CompositionFrame.tsx`), `tests/unit/composition-parts.test.tsx`, and regenerate ~32 fixture baselines via CI dispatch only (Pitfall 9).

### `src/features/instrument/DataTable.tsx` (three additive props)

**Analog:** same file. Current internal sort at line 144 and hard-coded copy at 209-210, 215:

```typescript
const [sort, setSort] = useState<SortDescriptor | undefined>(initialSort);          // line 144
<EmptyState title="No rows match." body="Clear the filters to see all rows." action={...} />   // 209-211
<ErrorState announce="status" title="The table could not be loaded." body="Reload the page to try again." onRetry={onRetry} />  // 215
<Table ... sortDescriptor={sort} onSortChange={setSort}>                              // 234-235
```
Add optional `sort`/`onSortChange` (controlled; fall back to internal state), `emptyTitle`, `emptyBody`, `errorTitle`, `errorBody`, defaults equal to current strings so `tests/unit/data-table.test.tsx` and fixtures baselines are unchanged. Selection already supports `selectedId` controlled + `onRowAction` (lines 128-133, 159-164, 230-233).

### `src/features/explore/InspectorSheet.tsx`

**Analog:** `src/features/ui/Sheet.tsx`. For Full snap reuse the RAC machinery: `SurfaceModalOverlay`, `Modal`, `RacDialog`, `PanelLayout`, `OverlayBody`, `CloseButton` imported from `../ui/Dialog` (Sheet.tsx:5-14; note these come from `./Dialog` internally, not exported through `features/ui/index.ts`, so either add a `size="full"` to `Sheet` (preferred, one-line `SIDE.bottom` variant replacing `max-h-[85dvh]` at line 43) or export them). Motion class to copy: `transition-[opacity,translate] duration-(--duration-base) ease-(--ease)` (line 51); height transition for Peek/Half uses `transition: height var(--duration-base)`. Peek/Half is a plain `<aside aria-label="Inspector">` (not a Sheet).

### `src/features/explore/Bench.tsx`

**Analog (exact):** `src/features/fixtures/parts/useFixtureClip.ts` lines 50-89 and `sections/MotionSection.tsx` imports (lines 1-33). Parameterise the fixed `FIXTURE_EXCERPT` by the selected site:

```typescript
const clip = useClipSpectrogram(excerpt.url_path);
const sites = useReferenceSites();
const dataset = sites.data?.find((s) => s.site_id === excerpt.site_id)?.dataset_name;
const caption = useMemo<SpectrogramCaption | undefined>(() => dataset === undefined ? undefined : {
  siteId, dataset, recordedAt: excerpt.recorded_at_recorder_clock, durationS: excerpt.duration_s,
  sampleRateHz: excerpt.sample_rate_hz, fftSize: SPECTROGRAM_SPEC.fftSize }, [dataset]);
const { buffer, samples, sampleRate } = clip;
const transportClips = useMemo<TransportClip[]>(
  () => (buffer && samples && sampleRate ? [{ id, buffer, durationS: samples.length / sampleRate }] : []),
  [buffer, samples, sampleRate]);                    // memoise: identity change disposes the engine
```
Imports: `SPECTROGRAM_SPEC, useClipSpectrogram, useTransport, Spectrogram, Transport, type TransportClip, type SpectrogramCaption` from `@/features/instrument`; `allExcerpts, attributionLine` from `@/lib/audio-manifest`. Lookup: `allExcerpts().find(e => e.site_id === id)`; no clip => `EmptyState` (copy in UI-SPEC). Do not copy the fixture's `getExcerpt(FIXTURE_EXCERPT_ID)` at module scope. Changing the selection changes `clips`, `useTransport` disposes its engine (stops playback). Note: `attributionLine()` takes no argument and is MARRS-only; the UI-SPEC string needs `formatCitation` from `@/lib/citations`; planner decides and updates the copy test. Compare dialog: `parts/useCompareFixture.ts` + `instrument/CompareDeck`; may be deferred per A-12 (never a dead button).

### `src/features/explore/store.ts` (zustand, transient only)

**Analog:** `src/features/contract/version.ts` (`useContractVersionStore`, plain `create<T>()` used with selectors as in `hooks.ts:99-100`: `useContractVersionStore((state) => state.resolved)`). Holds hoveredId, filtersOpen, sheetSnap, announcements only. Persisted view state lives in the URL.

### `src/components/layout/ConditionalShell.tsx`

**Analog:** same file line 14-15:
```typescript
const isDevRoute = pathname === '/dev' || pathname.startsWith('/dev/');
const isImmersive = pathname.startsWith('/experience') || isDevRoute;
```
Add `const isExploreRoute = pathname === '/explore' || pathname.startsWith('/explore/');` (avoid false matches such as `/exploration`) and OR it in. Test: extend `tests/unit/conditional-shell.test.tsx` arrays: add `'/explore', '/explore/'` to the "hides" list and `'/exploration/'` to the "keeps" list (lines ~28-38).

### `src/features/fixtures/sections/ExploreWorkspaceSection.tsx` (+ `registry.tsx`, `slugs.ts`)

**Analog:** `sections/MotionSection.tsx` (imports lines 1-33, `FixtureSection` + `FixtureSectionMeta` from `../parts/FixtureSection`, `StateCell`) and `registry.tsx` (`import { X_META, XSection } from './sections/XSection'` + `define(X_META, XSection)` entries; slug list kept equal and in order by `tests/unit/fixtures-registry.test.ts`). Needs a `NuqsTestingAdapter` wrapper because `useQueryStates` requires an adapter outside `/explore`.

### Tests

- Unit pure functions: `tests/unit/geo.test.ts` shape. Filters: brute-force recount over the full contract (`explore-filters.test.ts`).
- Component tests: `tests/unit/data-table.test.tsx` (RTL + userEvent, lines 1-50 show the `Row`/`COLUMNS` helper pattern).
- Hooks: `tests/unit/contract-projection.test.tsx` lines 1-40.
- Scanner edits: `tests/unit/semantic-tokens.test.ts:150` add `'src/features/explore'`, `'src/app/explore'` to `SCAN_DIRS` (explicit list; `copy-claims.test.ts` already scans all `src/**`).
- E2E: `tests/e2e/maps.spec.ts` lines 1-50: `mockApi` + `expectNoUnhandledApiCalls` in `afterEach`, a `STUB_STYLE` routed over `dark-matter-gl-style\/style\.json` (for explore route the style is `WORLD_MAP_STYLE` OSM raster, so stub `tile.openstreetmap.org` instead), `hasWebGL2(page)` skip, map read from `window.__exploreMap` guarded by `NEXT_PUBLIC_E2E_HOOKS`. Also extend `legacy-isolation.spec.ts`, `reduced-motion.spec.ts` (probes `transitionDuration` and `document.getAnimations()`, lines 44-58), `fixtures-targets.spec.ts` exemption caps (E-1).

## Shared Patterns

### Feature fence and imports
**Apply to:** every file under `src/features/explore/`. Import only from `@/features/ui`, `@/features/instrument`, `@/features/contract`, `@/features/map`, `@/features/charts`, `@/lib/*`. Never `@/components` (ESLint + `scripts/check-feature-fence.mjs`). Only `features/contract` may reach the contract CDN.

### Semantic tokens and class joining
**Apply to:** all new instrument code. Classes via `clsx` (not `cn`; tailwind-merge 2.x drops Tailwind 4 custom utilities, see header comments in `Button.tsx`, `ToggleGroup.tsx:22`, `InstrumentHeader.tsx:11`). Token utilities: `text-ink`, `text-muted`, `bg-ground`, `bg-panel`, `text-accent`, `font-data`, `font-numeral`, `text-eyebrow`, `text-body`, `text-small`, `rule-top-heavy`, `min-h-11 min-w-11` for 44 px, `focus-state:focus-ring-inset`. No raw hex/px radius/font family; no `data-direction`.

### Contract hook consumption
**Apply to:** workspace, filters, inspector, bench. `useReferenceSites()` returns `ContractQueryResult<ContractSite[]> & { manifest }` (`hooks.ts:279`), with `isLoading`, `error`, `refetch`; map loading/error to `LoadingState`/`ErrorState` (+ `onRetry={refetch}`) from `@/features/ui`. Explained variance: `manifest.artifacts.projection.explained_variance_ratio` and embeddings `dim` come from `manifest` (do NOT fetch `projection.json`; positions are `site.projection`). Coverage rows: `useCoverage()`.

### Loading / empty / error states
**Source:** `DataTable.tsx:177-216` (`LoadingState label=`, `EmptyState title body action={{label,onPress}}`, `ErrorState announce="status" title body onRetry`). Copy strings come from UI-SPEC tables; counts always computed (`copy-claims.test.ts` forbids typed figures).

### Reduced motion
`useReducedMotion` (`ui/motion.ts:30`) for JS; CSS durations via tokens that compute to 0 (`--duration-atlas-morph`, `--duration-atlas-fly` must be added to BOTH override blocks in `tokens.css`, the `prefers-reduced-motion` media block and `[data-reduced-motion='true']`, as the existing four are).

### Overlays portal
`Sheet`/`Dialog`/`Tooltip` portal via `overlayContainer()` into `[data-surface="instrument"]` (`ui/Dialog.tsx:59`), which is why the surface root must be stable in the server layout.

### Hit areas, status never colour alone
Status = shape + word (`STATUS_LABELS`), location-only = dashed stroke; 44 px via `min-h-11 min-w-11` or `::after`; E-1 exemption capped in `fixtures-targets.spec.ts`.

## No Analog Found

| File | Role | Data Flow | Reason |
|---|---|---|---|
| `src/features/explore/url-state.ts` | hook | URL state | nuqs not yet installed; no URL-state hook exists (closest conceptual: `features/contract/version.ts` + `ContractVersionSync`). Use RESEARCH Pattern 1 and the `checkpoint:human-verify` for `nuqs@2.10.1` |
| `MarkLayer.tsx` overlay/morph | component | event-driven | No DOM overlay on MapLibre exists (legacy uses react-map-gl `Marker` in `features/map/SiteMarker.tsx`, not suitable). Use RESEARCH Patterns 2-4 |
| `offsets.ts` | utility | transform | No collision/ring-offset function exists |
| `cone-nav.ts` | utility | transform | No spatial keyboard navigation exists |
| Draggable `InspectorSheet` Peek/Half | component | event-driven | No draggable or non-modal sheet exists; Phase 4 `Sheet` is modal and undraggable (use only for Full) |

## Metadata

**Analog search scope:** `src/features/{ui,instrument,contract,map,charts,fixtures}`, `src/app`, `src/components/layout`, `tests/unit`, `tests/e2e`
**Files read this session:** CONTEXT, UI-SPEC (lines 1-474), RESEARCH (lines 1-442), hooks.ts, client.ts (55-200), InstrumentHeader.tsx, ConditionalShell.tsx, useFixtureClip.ts, dev/layout.tsx, DataTable.tsx (100-279), Sheet.tsx, motion.ts, count-by.ts, status-shapes.ts, ReefMap.tsx (1-120), WorldMap.tsx (map block), FixturesApp.tsx (180-259), schema.ts (140-211)
**Not read (truncated by tool, planner should read):** UI-SPEC lines 475-690 (remaining copy, test list, decisions log A-xx/N-xx) and RESEARCH lines 443-730 (pitfall 10, assumptions log, validation architecture, security domain, open questions)
**Pattern extraction date:** 2026-10-18
