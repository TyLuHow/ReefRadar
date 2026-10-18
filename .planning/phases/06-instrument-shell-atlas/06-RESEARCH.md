# Phase 6: Instrument Shell & Atlas - Research

**Researched:** 2026-10-18
**Domain:** Next.js 16 App Router workspace (`/explore`): MapLibre basemap with a DOM mark overlay and a geographic to sound-space morph, URL-as-state with nuqs, faceted filters, a sortable table, a docked Inspector with a tablet bottom sheet, and a Bench composed from the Phase 4 kit
**Confidence:** HIGH on codebase facts, nuqs behaviour and data-driven geometry (all read or computed this session); MEDIUM on MapLibre event bubbling from overlay children, `ViewTransition` over a WebGL canvas, and Docker-pinned visual determinism (each needs a Wave 0 spike, flagged in the Assumptions Log)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

**Workspace layout**
- **D-01:** Desktop is map-led with the Inspector docked:
  - a slim filter rail on the left;
  - the Atlas in the centre;
  - the Inspector permanently docked on the right;
  - the Bench as a strip along the bottom.
  - Provenance is always visible in the Inspector. Popups are not used (ATLAS-07).
- **D-02:** The centre slot toggles **Map | Table**.
  - One view shows at a time. Both use the same filtered sites and the same selection.
  - The table is the Phase 4 `DataTable`: sortable and keyboard-navigable (ATLAS-06).
  - The view choice is part of the URL state.
- **D-03:** On tablet and phone the Inspector becomes a **bottom sheet** (Phase 4 `Sheet`).
  - It opens at half height and drags to full height.
  - The map fills the screen and the filters move behind a button.
  - Keep 44 px targets, Escape to close and managed focus.
- **D-04:** At the Phase 6 design gate, show all four structural alternatives from `INSPIRATION-TEARDOWN.md` beside the Atlas default: **Sound-space First**, **Specimen Drawer**, **The Score** and **Investigation Docket**.
  - They are mockups for the owner to compare, not shipped features.
  - The Atlas layout above is the build target unless the owner picks an alternative at that gate.
  - This continues the standing instruction to show bold alternatives at every UI gate (04-CONTEXT).

**Map vs sound-space**
- **D-05:** The Atlas opens on the **geographic map**. A "By place / By sound" toggle in the centre header switches the layout, and the lens is saved in the URL.
- **D-06:** In sound-space, the **6 location-only sites** move into a labelled tray beside the plot ("No acoustic position: N sites").
  - They show there as hollow marks, stay selectable and stay in the table.
  - They never get a fake position.
  - N is computed from the contract, never typed (ATLAS-04).
- **D-07:** Sound-space carries an **always-on method line** under the plot, read from the contract: "Position = PCA of SurfPerch embeddings, X% of variance, axes have no units, distance is approximate". The contract's projection currently explains about 33%.
  - The Inspector's nearest-site list, computed in full dimensions, is the authority. The scatter only illustrates it.
  - No modal and no first-time explainer.
- **D-08:** The morph between layouts:
  - Each site mark glides from its map position to its PCA position, about 600-800 ms. The basemap fades out while the plot axes fade in.
  - The selected site keeps its accent ring throughout so it can be followed.
  - Under reduced motion the switch is instant and focus stays on the selection (DS-06).
  - Marks are not grouped or staggered by label, which would imply the labels drive the positions.
- **D-09:** Hovering or keyboard-focusing a mark shows a **label chip only**: site id, status shape plus word, and dataset.
  - No sound and no thumbnail on hover.
  - Clicking selects, and the Inspector and Bench take over.

### Claude's Discretion
Not discussed; Claude decides within the constraints below:
- **Bench area before Phase 7:**
  - Show the selected site's real, attributed clip using the existing Phase 4 `Spectrogram` and `Transport`.
  - If the site has no clip in the contract, say so with `EmptyState`.
  - Never synthesise or substitute audio.
- **Routes:**
  - The workspace lives at a new route (expected `/explore`).
  - Legacy `/sites` and `/dashboard/map` keep working until their capabilities are confirmed rehomed per `CAPABILITY-MATRIX.md`, and only then redirect (PROJECT.md legacy-operability constraint).
  - The nav items Listen and Analyze point to their existing legacy surfaces until Phases 7 and 9 replace them.
- **URL format:**
  - Readable query parameters: layout, lens, filters, selection, compare set, zoom.
  - Use nuqs per the Key Decisions. It is not installed yet, so installing it falls under the standing package approval, subject to the package-age check.
  - Selection changes push history so Back undoes them. Pan and zoom replace history. Opening a copied URL in a fresh browser must restore the state exactly (success criterion 4).
- Semantic zoom thresholds, overlap offsets, cluster definitions, filter-rail card anatomy (per teardown P1: legend, live counts, ProvenanceChip, include/exclude), panel widths, and how the sound-space overlay renders over MapLibre (MapLibre cannot draw non-geographic coordinates, so use an SVG/Canvas overlay positioned by d3 scales).
- What the Inspector shows with nothing selected: an overview of counts computed from the contract.
- Cluster selection fills the Inspector with a site mini-table, each row with "add to compare" (teardown P2).

### Deferred Ideas (OUT OF SCOPE)
- Hover-to-hear and spectrogram-thumbnail previews on marks were considered and not chosen for Phase 6 (label chip only). They could return with the Specimen Drawer direction or in Phase 7.
- A first-time sound-space explainer was not chosen; the always-on method line covers it.

Also out of scope per CONTEXT: the real Listening Bench (Phase 7), analysis-as-search (Phase 9), time views (Phase 14), the command palette (ATLAS-09, Phase 15).

**Locked by the approved 06-UI-SPEC.md (treat as binding; this research covers HOW):** workspace regions and widths, mark encodings (five status shapes, dashed location-only, flat-top hexagon clusters, accent selection ring), semantic zoom defaults (hexagons below zoom 4 and 4 to 6 with names, sites from 6), overlap offsets with leader lines, URL key table and push/replace rules, Inspector views (Overview, Cluster, Site, Dataset), tablet bottom sheet with Peek/Half/Full snaps, Bench behaviour, copy strings, and the test list.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| ATLAS-01 | One workspace combines Atlas, persistent Inspector and Bench; selecting an entity anywhere updates all three | One selection source of truth in the URL (`site` / `cluster`) read by Atlas, table, Inspector and Bench; nuqs `useQueryStates`; selection never moves focus; live region (Patterns 1, 6) |
| ATLAS-02 | All sites on one MapLibre engine, semantic zoom (world, clusters with counts, sites with overlap offsets), region fly-to, reduced-motion | DOM mark overlay on `map.project()`; clusters are `region` groups, not spatial clustering (no supercluster); shared collision/offset function also needed for hexagons; fly-to via `easeTo`/`jumpTo` with token-read duration (Patterns 2, 3, Pitfalls 1, 2) |
| ATLAS-03 | Switch between geographic and sound-space layouts, animated | Same mark elements, CSS-transition morph keyed to `--duration-atlas-morph`; PCA via `site.projection` and `d3-scale` (Pattern 4) |
| ATLAS-04 | Maps and lists distinguish acoustic-reference from location-only | `reference_role` field; dashed encoding; tray; Evidence facet; computed counts (Patterns 2, 4, 5) |
| ATLAS-05 | Filters by status, stage, country/cluster, dataset, evidence with live counts, shared by map and list, synced to URL | Pure faceted-count function with brute-force test; per-card Include/Exclude; URL list parsers; RAC `Disclosure` cards (Pattern 5) |
| ATLAS-06 | Sortable, keyboard-navigable site table | Phase 4 `DataTable` needs three additive props (controlled sort, empty copy, error copy) (Pitfall 8) |
| ATLAS-07 | Inspector shows cluster, site, clip, analysis or dataset with provenance, replacing popups | Inspector views from contract fields; `whyPanelDataFromSite`, `doiUrl`, `safeHttpsUrl` reuse; nearest sites from a new verified `useEmbeddings` hook (Patterns 6, 7) |
| ATLAS-08 | Navigation reduced to Listen, Explore, Analyze, Methods with accessible mobile menu | `InstrumentHeader` rewrite (client component) + Phase 4 `Sheet`; `ConditionalShell` change; 32 fixture baselines invalidated (Pitfall 9) |
| PERSIST-01 | All view state in the URL and restored on load | nuqs parsers, push-wins batching rule, camera write-back guard, `nuqs/testing` adapter for unit tests; fresh-context e2e (Patterns 1, 8, Pitfalls 3, 4, 6) |
</phase_requirements>

## Summary

Phase 6 is almost entirely composition of code that already exists (Phase 3 MapLibre, Phase 4 kit, Phase 2 contract client). The genuinely new engineering is five things: (1) a DOM mark overlay synced to the MapLibre camera that is also the renderer for the sound-space lens and the morph between them; (2) URL state with nuqs; (3) a pure faceted-filter engine; (4) a non-modal draggable bottom Inspector; (5) a verified embeddings loader plus cosine ranking for the Inspector's nearest-sites list. One runtime dependency is added (`nuqs`). No clustering library, no tween library and no geometry library are needed.

Three findings change the plan relative to the UI-SPEC's assumptions and must be handled explicitly. **First**, the data is far more clustered than the spec's zoom thresholds assume: 21 South Sulawesi sites sit inside about 2 km, and at the initial fit the Florida Keys and Caribbean Mexico hexagons land 15 to 21 px apart (phone: three hexagon pairs collide), so the overlap-offset function must also resolve hexagon collisions, and site-level marks stay ring-offset until about MapLibre zoom 13. **Second**, nuqs batches push and replace so that **any push in a batch makes the whole batch a push** (read from `dist/debounce-Ynq26WfO.js:141`), which shapes how selection, filters and camera writes are sequenced. **Third**, three Phase 4 pieces the spec treats as reusable are not: `DataTable` holds sort in internal state and hard-codes its empty and error copy; `InstrumentHeader` is a server-safe component with in-page hash links (the mobile menu needs a client rewrite); `features/ui/motion.ts` exports only `useReducedMotion` (there is no tweening helper), and `MapShell` carries raw legacy colours so only its WebGL detection and error predicates are reusable.

**Primary recommendation:** Build the Atlas as `MapLibre (basemap + camera only) + one DOM mark layer` where every mark is a real `<button>` positioned by `transform`, the morph is a CSS `transition: transform var(--duration-atlas-morph)` toggled for one lens switch (reduced motion then falls out of the token being 0 ms), all view state lives in one `useQueryStates` call with per-key history, and every count/ranking/offset is a pure, unit-tested function in `features/explore`. Install `nuqs@2.10.1` exactly, behind a `checkpoint:human-verify` (the seam flags 2.10.2 as `too-new`).

## Project Constraints (from CLAUDE.md)

Extracted from `./CLAUDE.md` and `./.claude/CLAUDE.md`; the planner must verify compliance.

- **Feature fence:** nothing under `dashboard-next/src/features` may import `@/components` (ESLint `no-restricted-imports` plus `scripts/check-feature-fence.mjs` in CI); only `features/contract` may reach the contract CDN (`scripts/check-contract-fence.mjs`). New hook for embeddings therefore goes inside `features/contract`.
- **Integrity:** no synthetic or unattributed audio; no displayed probability that is not a probability; every label shows who assigned it; every count computed, never typed (`copy-claims.test.ts` scans `src/**`).
- **Legacy operability:** `/sites` and `/dashboard/map` keep working; the 33 legacy Linux visual baselines must not change (guarded by `tests/unit/legacy-baselines.test.ts`). Do not edit `Navbar.tsx`, `Footer.tsx`, `legacy.css`, legacy `ReefMap`/`WorldMap`/`SitePopup` or `STATUS_COLORS`.
- **Styling:** semantic tokens only (no raw hex, font family, px radius, direction branch) in instrument code, enforced by `tests/unit/semantic-tokens.test.ts` over explicit directory lists. Join classes with `clsx`, not `cn` (tailwind-merge 2.x drops Tailwind 4 custom utilities; Phase 4 decision 04-05).
- **Stack:** Next.js 16.3.8 / React 19.3.0 exact pins (`platform-versions.test.ts`), Node >=20.9, npm with committed lockfile (`npm ci`), Tailwind v4 reading tokens from CSS, MapLibre + react-map-gl only for maps (a CI test fails if Leaflet/deck.gl return), Observable Plot + d3 modules only for charts.
- **Browsers/devices:** evergreen, Safari >= 16.4; desktop and tablet first-class, phone supports listening, viewing results and sharing.
- **Licensing/attribution:** dataset attribution on every surface where audio or derived data appears.
- **Process:** GSD workflow enforcement (edits only through a GSD command); commits as `tylerlubyhoward@gmail.com` (user memory); production merge hold on `redesign/v2-discovery`; keep showing bold design alternatives at every UI gate (D-04).
- **Security enforcement** is enabled (`security_enforcement: true`, ASVS level 1, block on high) - see Security Domain.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Contract data (sites, manifest, embeddings) | CDN / Static (CloudFront, immutable) | Browser (TanStack Query cache, sha256 verify) | Public immutable artifacts; `features/contract` verifies every byte [VERIFIED: dashboard-next/src/features/contract/client.ts:71-117] |
| URL-encoded view state | Browser / Client (nuqs, history API) | Frontend Server (prerendered Suspense fallback only) | No server round trip: nuqs `shallow: true` default uses `history.pushState/replaceState` directly [VERIFIED: nuqs dist/impl.app-Bj58WfFP.js:44-65] |
| Filtering, faceted counts, nearest-site ranking, overlap offsets | Browser / Client (pure functions) | - | 54 sites and a 48 x 1280 matrix; no backend call exists or is needed |
| Basemap, camera, tiles | Browser (MapLibre WebGL) | External tile CDN (OSM raster) | Existing `WORLD_MAP_STYLE` |
| Site marks, labels, selection ring, morph | Browser (DOM overlay + CSS transitions) | - | Same elements serve both lenses; needs real focusable buttons |
| Inspector, Bench, rail, table | Browser (React Aria Components) | - | Kit composition |
| Audio clips | CDN / Static (`/audio/*.wav` in `public/`) | Browser (Web Audio via `useTransport`) | Committed same-origin WAVs only (`isClipPath` guard) |
| Route shell, fonts, `data-surface` root | Frontend Server (Next layout, prerender) | - | Stable server-rendered surface root avoids the Phase 4 portal bug (Pitfall 7) |
| API Gateway / Lambdas | not involved | - | `/explore` makes no API call; e2e must still run with `mockApi` so any stray call is caught |

## Standard Stack

### Core (all already installed unless marked NEW)

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| next | 16.3.8 | App Router, prerender, `next/font` | Pinned exactly [VERIFIED: dashboard-next/package.json] |
| react / react-dom | 19.3.0 | `ViewTransition` is exported as a stable symbol in this build | `node -e "typeof require('react').ViewTransition"` returned `symbol` this session; already used in `features/fixtures/sections/MotionSection.tsx:3` |
| **nuqs (NEW)** | **2.10.1 (exact pin)** | Typed URL query state, per-key history, batching | PROJECT.md Key Decision; peers `next >=14.2.0`, `react >=18.2.0 \|\| ^19.0.0-0` [VERIFIED: npm view nuqs@2.10.1 peerDependencies]; only runtime dep `@standard-schema/spec`; MIT |
| react-aria-components | 1.21.1 | `Disclosure` (facet cards), `Table` (via `DataTable`), `ToggleButtonGroup`, `Modal` (Full sheet) | Already the kit base; `Disclosure`, `DisclosureGroup`, `Toolbar`, `Focusable` all export as objects [VERIFIED: node -e on installed package] |
| react-map-gl | 8.1.3 (`/maplibre` subpath, wraps `@vis.gl/react-maplibre` 8.1.3) | React binding for the basemap + camera | Existing; `keyboard`, `scrollZoom`, `dragRotate`, `touchPitch` are handler props [VERIFIED: node_modules/@vis.gl/react-maplibre/dist/maplibre/maplibre.js:64-71] |
| maplibre-gl | 6.11.2 | Basemap, `project()`, `fitBounds`, `easeTo`, `jumpTo` | Existing; WebGL2 only (`detectWebGL2Support` in `MapShell.tsx`) |
| d3-scale | 4.0.2 | Linear scales for the PCA plot | Already a dependency; no new d3 module needed |
| d3-array | 3.2.4 | `extent` for the PCA domain | Already a dependency |
| zustand | ^4.5 | Transient UI state only (hovered id, open sheets, sheet snap, morph phase) | Existing pattern (`analysis-store`, contract version store) |
| @tanstack/react-query | ^5.51.21 | Contract hooks | Existing; new `useEmbeddings` follows `useProjection` exactly |
| zod | 4.4.3 | Parse of contract artifacts | Existing |
| lucide-react | 0.424.0 | Icons | All twelve icons named in the UI-SPEC exist in the installed version [VERIFIED: node -e on installed package] |
| clsx | ^2.1.1 | Class joining | Required instead of `cn` (04-05) |

### Supporting (existing project modules to reuse, not packages)

| Module | Use |
|--------|-----|
| `@/features/ui` | `Sheet`, `ToggleGroup`/`ToggleGroupItem`, `Button`/`LinkButton`, `EmptyState`, `ErrorState`, `LoadingState`, `Skeleton`, `StatusMark`, `STATUS_LABELS`, `HABITAT_STATUSES`, `countBy`, `useTokens`, `useReducedMotion`, `overlayContainer` |
| `@/features/instrument` | `DataTable`, `ProvenanceChip`, `Legend` (static form), `StatusBand` (static), `Stat`, `Spectrogram`, `Transport`, `useTransport`, `useClipSpectrogram`, `CompareDeck`, `AttributionFooter`, `RLabel`, `whyPanelDataFromSite`, `doiUrl`, `safeHttpsUrl`, `haversineKm` |
| `@/features/map` | `mapLib`, `WORLD_MAP_STYLE`, `detectWebGL2Support`, `isFatalMapError`, `buildTokenMapStyle` (tile-free style for visual tests). **Do not reuse** `MapShell`'s fallback panels or `MapErrorBoundary` rendering: they contain raw legacy colours and a 12 px radius |
| `@/features/contract` | `useReferenceSites`, `useContract`, `useCoverage`, `ContractVersionSync`; new `useEmbeddings` (this phase) |
| `@/lib/audio-manifest`, `@/lib/citations` | `allExcerpts()`, `getExcerpt()`, `excerptCaption()`, `attributionLine()`, `getCitation()`/`formatCitation()` |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Region-group clusters | supercluster / kdbush | Not needed. Clusters are the 7 `region` values by decision A-08; there is nothing spatial to compute. supercluster `OK` on the legitimacy seam but adds a dependency for no gain at n = 54 |
| CSS transition morph | `d3-interpolate`, WAAPI, framer-motion | The UI-SPEC cites "d3-interpolate through `features/ui/motion.ts`" but that file only exports `useReducedMotion` [VERIFIED: dashboard-next/src/features/ui/motion.ts:1-49]. A CSS transition toggled for one switch needs no dependency, honours the zero-duration token automatically, and shows up in `document.getAnimations()` for the reduced-motion test |
| Delaunay / quadtree nearest | d3-delaunay | Cone-nearest over at most 54 marks is O(n) per key press; a library is overkill |
| Hand-written focus trap for Full sheet | RAC `Modal` | Use RAC; do not hand-roll (Don't Hand-Roll) |

**Installation:**
```bash
cd dashboard-next && npm install --save-exact nuqs@2.10.1
```

**Version verification (this session):** `npm view nuqs version` = 2.10.2 (published 2026-10-08T12:20:23Z); 2.10.1 published 2026-08-25; 2.10.0 2026-08-20. Weekly downloads 3,385,824; repository `git+https://github.com/47ng/nuqs.git`; license MIT; no `scripts.postinstall`; maintainer `franky47`. [VERIFIED: npm registry + api.npmjs.org]

## Package Legitimacy Audit

Only one package is new. The seam (`gsd-tools query package-legitimacy check --ecosystem npm nuqs`) returned `SUS` with reason `too-new` for the latest release (2.10.2). Phase 4 (04-05) recorded the precedent that the seam judges only the latest release, so the plan's fallback is to pin an older release with manual registry evidence.

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| nuqs (pin 2.10.1) | npm | package created 2023-11-19 (about 3 yrs); 2.10.1 published 2026-08-25 (54 days); latest 2.10.2 is 10 days old | 3.39M/wk | github.com/47ng/nuqs | SUS (`too-new`, latest only) | Flagged. Planner adds `checkpoint:human-verify` before install; owner's standing approval (UI-SPEC "Design System", Registry Safety) covers nuqs, so the checkpoint confirms the pinned version and the evidence in this row |
| supercluster | npm | latest published 2026-09-03 | 4.6M/wk | n/a | OK | NOT USED (no clustering needed) |
| d3-interpolate | npm | 2021 | 50M/wk | d3/d3-interpolate | OK | NOT ADDED (already transitive via d3-scale; CSS transition replaces it) |
| d3-delaunay | npm | 2023 | 18M/wk | d3/d3-delaunay | OK | NOT ADDED |

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** `nuqs` (too-new on the latest release only). Planner inserts `checkpoint:human-verify` before the install task.

**Why 2.10.1 and not 2.10.2:** 2.10.2's notes mention "keep pending query state in its transition lane" and "keep flushed queue values until the adapter shows them" [CITED: github.com/47ng/nuqs/releases, summarised by WebFetch; dates in that summary were wrong, npm registry dates above are authoritative]. The first concerns `shallow: false` + `useTransition`, which this phase does not use. The second could cause a one-render revert after a flush; Wave 0 must include a unit test that sets a key then reads it back across a flush (with `nuqs/testing`'s adapter) and an e2e assertion that Back/forward and rapid sequential sets do not flicker. If that test flakes, upgrade to 2.10.2 under the same checkpoint once it clears the age gate.

*Package name provenance: `nuqs` is named by PROJECT.md Key Decisions and 06-UI-SPEC and its identity is confirmed by official docs (nuqs.dev adapter page) plus the registry; the seam still returns SUS, so it carries the checkpoint, not `[ASSUMED]`.*

## Architecture Patterns

### System Architecture Diagram

```
                     copied URL (?view&lens&site|cluster&filters&sort&cmp&bench&lat&lng&z&cv)
                                         |
                                         v
        +-----------------------------------------------------------+
        | app/explore/layout.tsx  (server)                            |
        |  next/font vars + <div data-surface="instrument"> (stable)  |
        |  <NuqsAdapter>  -> Suspense -> <ExploreWorkspace/> (client) |
        +-----------------------------+-----------------------------+
                                      |
              useQueryStates(exploreParsers)   <== single source of truth
                 |                                   ^   (push: view lens site cluster cmp;
                 |                                   |    replace: filters sort bench lat lng z)
                 v                                   |
   +-------------+-----------+              write-back (moveend, selection, filters)
   | useReferenceSites()     |  contract hooks (TanStack, sha256 + Zod)
   | useContract/useCoverage |<---- CloudFront immutable JSON (sites, manifest)
   | useEmbeddings() NEW     |<---- v1/embeddings.f32 (float32-le, 48x1280, sha256 checked)
   +-------------+-----------+
                 v
        deriveWorkspace(sites, urlState)  [pure, unit-tested]
          filtered sites | facet counts (ignore own facet) | clusters (by region)
          selection (site/cluster) | hidden-by-filter flag | compare set (recorded sites only)
                 |
   +-------------+----------------+-----------------+------------------+
   v                              v                 v                  v
 FilterRail (RAC Disclosure)   Atlas header      Centre slot        Inspector (docked >=1024)
  facet cards -> setUrl()      view/lens/zoom    view=map  -> AtlasStage                |
                               copy link          view=table-> DataTable (same rows)    |
                                                                                        v
   AtlasStage = MapLibre (basemap+camera)  +  MarkLayer (DOM overlay)     Overview/Cluster/Site/Dataset
        |   project(lng,lat) on 'move' (direct DOM writes, no React state)       |  nearest sites <- embeddings
        |   lens=place : positions = project() + overlap offsets                  |  Bench section <1024
        |   lens=sound : positions = d3 scales over site.projection + tray slots  v
        |   morph      : toggle class -> CSS transition transform 700ms         InspectorSheet (<1024)
        v                                                                        Peek|Half (aside) | Full (RAC Modal)
   Bench strip (>=1024): useClipSpectrogram + useTransport + Spectrogram + Transport
        selection change -> clips array changes -> engine disposed -> playback stops
```

### Recommended Project Structure

```
dashboard-next/src/
  app/explore/
    layout.tsx            # server: fonts, <div data-surface="instrument">, NuqsAdapter, metadata
    page.tsx              # server: <Suspense fallback={<WorkspaceSkeleton/>}><ExploreWorkspace/></Suspense>
  features/explore/
    index.ts              # public surface (used by the fixtures section)
    url-state.ts          # nuqs parsers + useExploreState (push/replace per key, exclusivity, validation)
    derive.ts             # filter predicate, facet counts, clusters, hidden-by-filter, counts for copy
    nearest.ts            # cosine ranking (pure)
    offsets.ts            # collision/ring-offset resolver, shared by hexagons and sites (pure)
    cone-nav.ts           # arrow-key cone navigation (pure)
    geometry.ts           # hexagon path, PCA scales, tray slot layout (pure)
    ExploreWorkspace.tsx  # grid, regions, skip links, live region
    AtlasStage.tsx        # dynamic (ssr:false): Map + MarkLayer + zoom controls
    MarkLayer.tsx         # buttons, roving focus, chip, leader lines, morph
    SoundPlot.tsx         # zero lines, axis titles, tray, method line
    FilterRail.tsx / FacetCard.tsx
    InspectorPanel.tsx / InspectorSheet.tsx / views/{Overview,Cluster,Site,Dataset}.tsx
    Bench.tsx / CompareChips.tsx
    store.ts              # zustand: hoveredId, filtersOpen, sheetSnap, announcements
  features/contract/      # + loadEmbeddings in client.ts, useEmbeddings in hooks.ts, export in index.ts
  features/instrument/    # InstrumentHeader rewritten (client), DataTable gains optional props
  features/fixtures/sections/ExploreWorkspaceSection.tsx   # direction review (registry, slugs, manifest)
  components/layout/ConditionalShell.tsx   # + '/explore'
tests/unit/explore-*.test.ts(x)   tests/e2e/explore*.spec.ts
```

### Pattern 1: One `useQueryStates` call, history per key (PERSIST-01)

**What:** All persisted view state in one nuqs hook. Defaults are omitted from the URL (`clearOnDefault` defaults to true [CITED: nuqs.dev/docs/options]). Selection, view, lens, cmp push; filters, sort, bench, camera replace.

**Critical batching fact:** `ThrottledQueue.push` contains `if (options.history === "push") this.options.history = "push";` and starts with `history: "replace"` [VERIFIED: nuqs@2.10.1 dist/debounce-Ynq26WfO.js:122-141, read from the npm tarball]. So within one throttle window (default 50 ms, Safari 120 ms [VERIFIED: nuqs index.d.ts:41]) **any push promotes the whole batch to push**. The WebFetch doc summary claimed "each respects its individual setting"; the source says otherwise. Consequences: (a) clearing a site and a filter in one call pushes one entry (fine); (b) a camera `moveend` write that lands in the same window as a selection push is folded into the selection's entry (fine); (c) never put a "replace-only" intent in the same call as a push expecting two behaviours.

```ts
// features/explore/url-state.ts  (names are the UI-SPEC "URL state" keys)
import { parseAsArrayOf, parseAsFloat, parseAsString, parseAsStringLiteral, useQueryStates } from 'nuqs';
import { HABITAT_STATUSES } from '@/features/ui';

const push = { history: 'push' } as const;
export const exploreParsers = {
  view: parseAsStringLiteral(['map', 'table'] as const).withDefault('map').withOptions(push),
  lens: parseAsStringLiteral(['place', 'sound'] as const).withDefault('place').withOptions(push),
  site: parseAsString.withOptions(push),
  cluster: parseAsString.withOptions(push),
  status: parseAsArrayOf(parseAsStringLiteral(HABITAT_STATUSES)).withDefault([]),
  place: parseAsArrayOf(parseAsString).withDefault([]),
  cmp: parseAsArrayOf(parseAsString).withDefault([]).withOptions(push),
  lat: parseAsFloat, lng: parseAsFloat, z: parseAsFloat,
};
// useQueryStates(exploreParsers, { /* shallow true by default */ })
```
`parseAsStringLiteral`, `parseAsArrayOf`, `parseAsFloat`, `withDefault`, `withOptions`, `createSerializer`, `useQueryStates` all exist in 2.10.1 [VERIFIED: dist/index.d.ts, dist/parsers-BSUB8CDb.d.ts]. An invalid literal parses to `null` (falls to the default) - the "dropped and cleaned" rule still needs one app-level `replace` after validating ids against the contract (unknown `site`, unknown `cluster`, `cmp` ids without a recording).

**Adapter and Suspense:** `NuqsAdapter` (`nuqs/adapters/next/app`) is a `"use client"` module, wraps its own `NavigationSpy` in `Suspense`, and patches `history.pushState/replaceState` once mounted [VERIFIED: dist/adapters/next/app.js, dist/impl.app-Bj58WfFP.js:19-31]. Mount it **in `app/explore/layout.tsx` only** (not the root layout) so legacy routes never get the patch. The fixtures section and any unit test also need an adapter (`/dev/layout.tsx` or inside the section; `nuqs/testing` exports a testing adapter [VERIFIED: package exports `./testing`]). The adapter reads `useSearchParams()`, so the workspace client component must be under `Suspense` or `next build` fails the prerender; the existing `Providers` already isolates `ContractVersionSync` the same way [VERIFIED: dashboard-next/src/app/providers.tsx].

**trailingSlash:** URLs are rendered as `origin + location.pathname + query + hash` [VERIFIED: impl.app-Bj58WfFP.js:69-71], so `/explore/` keeps its slash and `cv` (read by `ContractVersionSync` through Next's `useSearchParams`) is untouched because nuqs only rewrites keys it manages. Add a test that `?cv=2` survives a selection push.

### Pattern 2: Marks are real `<button>`s positioned by `transform`; MapLibre draws the basemap only

- Portal the layer into `map.getCanvasContainer()` (as MapLibre's own `Marker` does; react-map-gl `Marker` portals into `marker.getElement()` [VERIFIED: @vis.gl/react-maplibre/dist/components/marker.js:90]). Map `children` in react-map-gl render in a sibling `div[mapboxgl-children]` [VERIFIED: components/map.js:81-85], so an overlay rendered as a plain child would swallow wheel/drag; inside the canvas container, events bubble to MapLibre's handlers. Set `pointer-events: none` on the layer container and `auto` on the buttons.
- Positions are written imperatively on `map.on('move')`: `el.style.transform = translate3d(x,y,0)` from `map.project([lng, lat])`. No React state per frame; do **not** put `transform` in JSX (React would overwrite the imperative write on every render). A `positions` ref (`Map<id, {x,y}>`) is the single source for hit-testing, keyboard cone navigation, leader lines and the morph.
- A MapLibre `click` fires even when the target is inside the canvas container, so the "tap empty map clears selection" handler must ignore events whose `originalEvent.target.closest('[data-mark]')` is non-null.
- Disable MapLibre's keyboard handler with `keyboard={false}` on `<Map>`; arrow keys belong to the roving group (A-17).
- Set `renderWorldCopies={false}`? Not required; marks use single-copy longitudes and the initial fit spans -151.76 to 146.23 within one world copy [VERIFIED: computed from contracts/bucket/v1/sites.json].
- E2E and visual hooks: expose the map as `window.__exploreMap` only when `process.env.NEXT_PUBLIC_E2E_HOOKS === '1'`, same guard as `__reefMap` (ReefMap.tsx:180) [VERIFIED].

### Pattern 3: Semantic zoom, hexagons, overlap offsets (ATLAS-02)

- **MapLibre zoom numbers are 512-px based** (world width = 512 x 2^z), one less than the OSM/Leaflet 256-px convention. The UI-SPEC thresholds (4 and 6) are MapLibre numbers; keep them as named constants. [ASSUMED - standard MapLibre convention, not re-read in source this session]
- Clusters = the 7 `region` values; position = mean latitude/longitude of the cluster's sites; counts are the filtered counts; a cluster with zero matches disappears. Slug = lowercase hyphenated `region` (`South Sulawesi` -> `south-sulawesi`). All 7 regions are distinct under slugging [VERIFIED: computed from sites.json].
- **One collision resolver for both levels.** Pure `resolveOffsets(points, spacing)`: union-find groups of centres closer than `spacing`; per group sort by id; ring `k` (k >= 1) radius `spacing * k` and capacity `floor(PI / asin(1 / (2k)))` (6, 12, 18, 25...), which guarantees chord >= spacing on every ring; fixed start angle; return `{ position, trueAnchor, displaced }` per mark. Leader line + 6 px cross only for displaced marks. Recompute on `moveend`. Capacity formula keeps the unit test "never closer than spacing" true by construction.
- **Hexagons need the resolver too.** At the initial fit, Caribbean Coast and Florida Keys centroids are 20 px apart at a 752 px Atlas, 15 px at 592, 21 px at 768, and three pairs collide on a 390 px phone (Great Barrier Reef/South Sulawesi 29 px, Mombasa/North Male 32 px, Caribbean/Florida 9 px) against a 44 px hexagon [VERIFIED: computed this session from sites.json]. Feed hexagon centres through `resolveOffsets(points, 48)` and draw the same leader line to the true centroid.
- **Site level is a ring blob for a long time.** Share of within-cluster site pairs closer than 24 px: 286/290 at 256-px-zoom 6, 262/290 at 10, 186/290 at 12, 69/290 at 14, 11/290 at 16 [VERIFIED: computed]. South Sulawesi's 21 sites span about 0.019 deg x 0.004 deg. Therefore: cluster `fitBounds` needs `maxZoom` around 15 so a cluster click actually separates sites; "select a site below zoom 6 flies to zoom 7" produces the ring blob by design, so the leader lines and the "Marks close together are spread apart" footer line are load-bearing, not edge cases. Florida Keys (6 sites over about 50 km) separates at about zoom 7.
- Camera padding: when the Inspector is a bottom sheet, pass `padding: { bottom: sheetHeight }` to `easeTo`/`fitBounds` so the selected mark is centred in the visible area.
- Fly-to duration comes from the token: `getComputedStyle(surface).getPropertyValue('--duration-atlas-fly')` parsed to ms; `0` selects `jumpTo`. Under `prefers-reduced-motion` and `[data-reduced-motion='true']` the tokens.css override blocks zero it [VERIFIED: tokens.css:278-300 pattern for the existing four tokens; the two new tokens must be added to both override blocks].

### Pattern 4: Sound-space lens and the morph (ATLAS-03, D-06, D-07, D-08)

- Positions: `site.projection` (`{x, y}` or `null`) is already in `sites.json` and equals `projection.json`'s coordinates for all 48 acoustic sites [VERIFIED: computed equality]. **Do not fetch `projection.json`** (77,509 bytes incl. 1280-d components). The explained-variance numbers are in the manifest: `artifacts.projection.explained_variance_ratio = [0.18310361, 0.14682953]`, sum 0.32993314 = 33% (equals `projection.json`'s `cumulative_explained_variance_ratio`) [VERIFIED: contracts/bucket/contract/v2.json, projection.json]. `dim` for "all 1280 dimensions" is `manifest.artifacts.embeddings.dim`. This is ATLAS-03's only data need beyond sites.
- Scales: `scaleLinear` from `extent` of x and y with 8% padding and a **single shared pixels-per-unit** (min of the two fits) so aspect is preserved; domain fitted once to all projected sites, never to the filtered set. Real extents: x -0.975 to 0.800, y -1.073 to 0.872 [VERIFIED]. At a 752 x 357 plot box this gives about 158 px/unit and 22 of 1128 pairs closer than 20 px [VERIFIED: computed], so overlap in the plot is modest and not dodged.
- **Morph = CSS transition**, not JS tweening. Marks carry `transition: transform var(--duration-atlas-morph) var(--ease)` only while the layer has `data-morphing`. Sequence: set `data-morphing` -> write new target `transform`s -> on `transitionend` of the last mark (or a timeout of the token's duration) remove it. While not morphing, no transition (per-frame `move` writes must be instant). Under reduced motion the token computes to `0ms`: the switch is instant, `document.getAnimations()` stays empty and `transition-duration` computes to `0s`, which is exactly what `reduced-motion.spec.ts`-style probes assert [VERIFIED: tests/e2e/reduced-motion.spec.ts:44-58 probes `transitionDuration` and `document.getAnimations()`]. The tokens.css base reset sets `transition: none` on every element in the surface, so the utility class (`transition-transform duration-(--duration-atlas-morph)`) must win by layer order, as `Sheet.tsx` does with `duration-(--duration-base)`.
- Straight-line glide in screen space is what a CSS transform transition does; the selected mark's accent ring is a child of the same element, so it travels with it automatically.
- Basemap fade: set `canvas.style.opacity` (with the same transition class) on the MapLibre canvas, not on the canvas container (the marks live inside the container). Hide the attribution control when the basemap is at 0 and disable map interaction in the sound lens (`map.dragPan.disable()` etc.).
- During the morph set `pointer-events: none` on the layer, per spec.
- Location-only marks glide into tray slots: the tray rows are the focusable controls in the sound lens, so the floating location-only mark elements must be `aria-hidden` and `tabindex="-1"` there to avoid two buttons per site. Slot coordinates come from `getBoundingClientRect` of the tray row mark cell relative to the layer.
- No-WebGL: `MarkLayer` takes a `project(lng, lat) => {x,y} | null` function; with no map it returns null, the place lens shows the spec's notice and the sound lens still works with an instant switch.

### Pattern 5: Faceted filters (ATLAS-05)

- Model: per facet `{ values: ReadonlySet<string>, exclude: boolean }`; predicate = AND across facets, OR within a facet's values; Include keeps matching, Exclude removes matching. Evidence has two groups (position, audio) sharing the card's mode; each group is OR inside, AND with the other group.
- Counts for a card value = number of sites passing **every other facet** with that value (the card's own selection ignored; for Evidence, ignore both groups). Implement as one function `facetCounts(sites, state, facet) -> Map<value, number>`; unit test it against a brute-force recount over the full contract (spec test `explore-filters.test.ts`).
- Value sources, all read from data: status ids `HABITAT_STATUSES`; place = `region` slug with label `location_label`; dataset = `dataset_id` with `dataset_name`; evidence = `reference_role` plus "has a recording" = `site_id` in `allExcerpts()` (9 of 54 sites; all 9 are acoustic references) [VERIFIED: computed from src/data/audio-manifest.json and sites.json].
- Zero-count values stay visible and `isDisabled`; a selected zero-count row stays enabled so the filter can be undone (same rule as `Legend` interactive [VERIFIED: Legend.tsx header comment]).
- Cards: RAC `Disclosure` inside `DisclosureGroup` (`allowsMultipleExpanded`); defaults Status and Place expanded. The existing `Legend interactive` toggles statuses but has no Include/Exclude and counts from a caller-supplied `filtered` list; build a `FacetCard` instead and use `Legend` only in its static form (Cluster/Overview).
- Contract coverage flags that drive the "Not in this contract version" rows: `has_diel`, `has_detections`, `has_pre_post_event`, `has_effort` (all false in v2) [VERIFIED: schema.ts:48-56 and contract v2 manifest]. The spec names three rows; a fourth flag exists (`has_pre_post_event`).

### Pattern 6: Selection, announcements, focus (ATLAS-01)

- Selection source of truth = URL `site` xor `cluster`. A single `selectSite(id)` / `selectCluster(slug)` / `clearSelection()` module sets one and nulls the other in the same `setState` call (one batch, one push).
- Selection never moves focus. One polite live region (`role="status"`), messages from the Copywriting table, fed from the store; announce on commit, not on every arrow key (debounce roving focus; announce only on Enter/Space/click). Skip links first in the tab order.
- Hover linking mark <-> row via a transient `hoveredId` in zustand (A-22). One shared label chip element (not 54 `TooltipTrigger`s): RAC `Tooltip` requires a focusable RAC trigger [VERIFIED: Tooltip.tsx header comment] and the spec wants the chip `aria-hidden`. Hover delay 300 ms (matches `Tooltip` default).
- Hit-testing where 44 px areas overlap (exemption E-1): resolve with a pure `nearestMark(point, positions, radius)` in a delegated `pointerdown`/`click` on the layer, so "nearest centre wins" is testable. Buttons remain the keyboard and AT path. Playwright `getByRole('button', { name })` clicks the element centre, which resolves to itself.
- Cone navigation: pure `nextByCone(from, key, positions)` - candidates within +/-45 deg of the arrow direction, nearest wins, none = stay; `Home`/`End` by sorted id. Roving `tabindex` (selected, else first by id holds 0). Escape clears selection and keeps focus.

### Pattern 7: Embeddings and nearest sites (ATLAS-07, N-3)

- The manifest's `artifacts.embeddings` is a required, typed entry: `uri`, `sha256`, `bytes`, `content_type`, `count`, `dtype: 'float32-le'`, `dim`, `row_site_ids` (unique) [VERIFIED: schema.ts:78-88]. v2 points it at `v1/embeddings.f32`: 245,760 bytes = 48 x 1280 x 4, sha256 `f73ab3a4...16ec` [VERIFIED: contract v2 manifest]. `ARTIFACT_URI_PATTERN` accepts it [VERIFIED: schema.ts:27].
- `loadArtifact` cannot be used: it routes through `fetchVerified`, which `JSON.parse`s and Zod-parses [VERIFIED: client.ts:105-116]. Refactor `fetchVerified` into `fetchVerifiedBytes(url, expectedSha256, where)` (fetch with `credentials: 'omit'`, the same status mapping, `sha256Hex`) plus the JSON step, and add `loadEmbeddings(manifest)`. Reject unless `byteLength === entry.bytes` and `=== count * dim * 4`; decode with `DataView.getFloat32(i * 4, true)` (explicit little-endian) rather than `new Float32Array(buffer)`. Return `{ matrix: Float32Array, dim, count, rowSiteIds }` and an index `Map<site_id, row>` built from `row_site_ids`.
- `useEmbeddings(version?)`: copy `useProjection` exactly (`versionedKey`, `staleTime/gcTime: Infinity`, `retryTransient`, `keepPreviousData` while following latest) [VERIFIED: hooks.ts:228-261]. Export from `features/contract/index.ts`. Keep the contract client header-free (`contract-no-preflight.test.ts`) and add the new fetch to the allowlist tests that enumerate contract fetch sites.
- Cosine ranking in `features/explore/nearest.ts`: accumulate in JS doubles (reading float32 values yields doubles), precompute norms once, tie-break by `site_id`. **Near-ties are real**: across the 48 sites the smallest gap between consecutive neighbours in the top 6 is 1.88e-6 [VERIFIED: computed with numpy float64]; float32 vs float64 order never differed in the top 5 for any site [VERIFIED: computed], but a float32 accumulation in JS could. Test against a committed reference for **all 48 sites' top-5** generated by a documented numpy snippet (`tests/fixtures/nearest-reference.json`), not only the three sites in the spec.
- Evidence for the confound caveat (never typed into copy): 150 of 240 top-5 neighbours (62%) share the site-id prefix, i.e. the same place/dataset [VERIFIED: computed]. The spec's rule of printing each neighbour's dataset and place beside its rank is therefore essential.

### Pattern 8: Camera <-> URL without a feedback loop

- First render builds `initialViewState` from URL `lat/lng/z`; absent + `site` present => centred on the site at zoom 7; both absent => `bounds` of filtered sites via `initialViewState.bounds` + `fitBoundsOptions` [VERIFIED: maplibre.d.ts:6-14].
- Write-back only on `moveend`, rounded (3 and 2 decimals), `history: 'replace'`, skipped while `lens=sound` (map is idle) and while a programmatic move is in flight (ref flag).
- Apply URL -> camera only when the URL camera differs from the last value this component wrote (ref) by more than the rounding step, i.e. on Back/Forward or a pasted URL. Otherwise the map's own motion re-triggers itself.
- Browser Back after "select, then pan" must return to the pre-selection entry: pans are `replace` so `history.length` does not grow; assert that in e2e.

### Pattern 9: InspectorSheet (N-2)

- Peek and Half: a plain `<aside aria-label="Inspector">` fixed to the bottom with a CSS variable height and `transition: height var(--duration-base)`. Handle row: pointer events with `setPointerCapture`, `touch-action: none`, snap by direction with a 25% threshold; the "Expand details"/"Collapse details" button (`aria-expanded`) is the keyboard path.
- Full: render the content in a RAC modal (reuse `SurfaceModalOverlay`/`Modal` machinery from `features/ui/Dialog.tsx`, or add an optional "full" size to `Sheet`; the existing bottom `Sheet` caps at `max-h-[85dvh]` and the spec wants `100dvh` minus header [VERIFIED: Sheet.tsx:SIDE.bottom]). RAC provides the focus trap, `aria-hidden` on outside content, Escape, and focus restoration; Escape -> `onOpenChange(false)` -> step down to Half. Do not hand-roll a focus trap. The content re-mounts between Half and Full, which resets inner scroll; acceptable because all Inspector content derives from the URL.
- First selection in a session opens Half; afterwards respect the last snap (zustand, transient).
- Drag cannot be asserted reliably headless (spec marks it manual); the button path is covered by e2e.

### Pattern 10: Bench before Phase 7

- Clip lookup: `allExcerpts().find(e => e.site_id === id)` (one 30 s excerpt per site, 9 sites) [VERIFIED: computed]. `useClipSpectrogram(excerpt.url_path)` -> `useTransport({ clips, wells, observe })` -> `Transport size="compact"` + `Spectrogram variant="panel"`. Mirror `useFixtureClip` (memoise `transportClips` on `buffer/samples/sampleRate`) [VERIFIED: features/fixtures/parts/useFixtureClip.ts].
- Changing the selected site changes `clips`, which disposes the audio engine (`useEffect` cleanup `engine.dispose()` in `useTransport`) [VERIFIED: useTransport.ts:140-155], so playback stops and the playhead resets with no extra code. Track the previous status to announce "Playback stopped. Clip changed to {id}." only if it was playing.
- Attribution: `attributionLine()` takes no argument and is MARRS-only (`${citation.short} - DOI: ${citation.doi} - ${citation.licence}`) [VERIFIED: audio-manifest.ts `attributionLine`]. The UI-SPEC's "Audio: {authors} ({year}). {title}. {publisher}. {licence}." string does not match that function. Since every committed excerpt is MARRS, use `attributionLine()` plus the excerpt caption, or add an explicit `formatCitation(id, 'apa')` line; planner to pick one and update the copy test.
- Compare: `CompareDeck` takes `rows: CompareRowData[]` and `clips: TransportClip[]` matched by `clipId`; mounting it in a `Dialog` needs a loader hook for N clips (see `fixtures/parts/useCompareFixture.ts`). Per A-12, the planner may defer the dialog and ship chips + URL only; never a dead button.

### Anti-Patterns to Avoid

- **Supercluster/hex-bin libraries for the cluster level:** clusters are regions; adding a library invents a second grouping.
- **React state per map frame:** 54 buttons re-rendering at 60 fps; use refs and direct style writes.
- **MapLibre circle layers for marks:** cannot draw the five shapes with an ink outline and cannot morph (A-03).
- **Feeding URL camera back into the map every render:** infinite move loop.
- **Reusing `MapShell` fallback panels, `STATUS_COLORS`, `getStatusColorClass`, `features/map/layers.ts`:** legacy colours, forbidden by the spec and the token scanner.
- **`data-direction` in new code:** the scanner forbids the string outside two exempt files; the Atlas direction is the default when the attribute is absent [VERIFIED: tokens.css:28-32 `[data-surface='instrument']:not([data-direction])`], so `/explore` simply omits it.
- **Page scroll on desktop:** the shell is `100dvh`, each region scrolls inside itself.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| URL state parse/serialise/history/batching | Custom `URLSearchParams` + `history` code | `nuqs` | Throttling for Safari's history rate limit (120 ms), batching, defaults omission, popstate queue reset, `nuqs/testing` adapter |
| Modal focus trap, `aria-hidden` of outside, Escape, focus restore (Full sheet, mobile menu, compare dialog) | Own trap | RAC `Modal` via `Sheet` / `Dialog` | Phase 4 already passed axe and keyboard gates with it |
| Sortable keyboard grid with row selection | Custom `<table>` handlers | `DataTable` (RAC `Table`) | One tab stop, arrows, Home/End, `aria-sort` done |
| Disclosure cards | Own expand/collapse | RAC `Disclosure` | `aria-expanded`, region wiring |
| Include/Exclude, Map/Table, By place/By sound toggles | Own radiogroup | `ToggleGroup` | Radiogroup semantics, 44 px segments, forced states |
| Content verification of contract bytes | Own hashing | `fetchVerifiedBytes` in `features/contract` (`crypto.subtle`) | Single fetch path; fence enforced |
| Projection of lng/lat to pixels | Own Mercator | `map.project()` | Matches the rendered camera exactly incl. padding |
| PCA scales | Own linear mapping | `d3-scale` `scaleLinear`, `d3-array` `extent` | Already dependencies |
| Dataset/DOI/licence link safety | Own URL checks | `safeHttpsUrl`, `doiUrl` from `features/instrument` | T-04-12-01 |
| Status shapes | New glyphs | `STATUS_PATH`/`StatusMark`; hexagon is the only local shape | One geometry module |
| Distance to cluster etc. | Own haversine | `haversineKm` (`features/instrument/geo.ts`) if ever needed | Exists |

**Key insight:** the risky parts of this phase are coordination (URL, selection, camera, focus) not rendering. Everything that can be a pure function (filters, counts, offsets, cone navigation, nearest ranking, PCA fit, tray layout) should be one, because the unit gate (`vitest`, jsdom, no WebGL) can then prove the behaviour that e2e cannot make deterministic.

## Common Pitfalls

### Pitfall 1: Hexagon collisions at the initial view
**What goes wrong:** Florida Keys and Caribbean Mexico hexagons overlap at every width; on a phone three pairs overlap, so two clusters are unreachable or stacked.
**Why:** 6 deg of longitude is 15-21 px at the fit zoom; the hexagon is 44 px.
**How to avoid:** run hexagon centres through the same `resolveOffsets` with spacing about 48 and draw leader lines; unit test with the real 7 centroids at three widths.
**Warning signs:** an e2e that clicks every cluster by accessible name fails for two of seven.

### Pitfall 2: Treating "sites" zoom as separated
**What goes wrong:** At zoom 7 the 21 South Sulawesi marks are one ring blob up to 72 px radius; a user expects to zoom in and see them separate but they do not until about 14-16.
**How to avoid:** `fitBounds` for a cluster uses a high `maxZoom` (about 15); the footer note and leader lines are required UI, not polish; tune thresholds in the visual review (spec lists them as unresolved).

### Pitfall 3: Mixed push/replace in one nuqs batch
**What goes wrong:** assuming a filter `replace` stays a replace when set together with a selection `push`; the batch becomes one push entry.
**How to avoid:** accept it (it is harmless), but keep camera and filter writes out of the same call as selection when a pure replace is required; test `history.length` deltas: select +1, filter +0, pan +0, lens toggle +1.

### Pitfall 4: Missing Suspense or adapter
**What goes wrong:** `next build` fails with the `useSearchParams` Suspense error, or `useQueryStates` throws "no adapter" in the fixtures section or a unit test.
**How to avoid:** `page.tsx` wraps the workspace in `Suspense` with a skeleton that matches the final grid; the fixtures section and every component test wrap in the adapter (`withNuqsTestingAdapter` from `nuqs/testing`).

### Pitfall 5: Marks swallow wheel/drag, or a mark click also "clears" selection
**What goes wrong:** overlay placed as a react-map-gl child blocks scroll-zoom over marks; MapLibre's `click` fires for mark clicks and deselects.
**How to avoid:** portal into `getCanvasContainer()`; guard the map `click` handler by `originalEvent.target`; Wave 0 spike with two e2e assertions (wheel over a mark zooms; drag starting on a mark pans). MapLibre source showed no target-based exclusion for children (grep of `maplibre-gl-dev.mjs` found none), but absence by grep is not proof [ASSUMED].

### Pitfall 6: URL <-> camera ping-pong
See Pattern 8. A refetch-triggered re-render must not re-apply the camera; compare against the last written value.

### Pitfall 7: Surface root inside a suspended client component
**What goes wrong:** Phase 4 (04-10) found overlays mounted into a detached node in production builds when `data-surface` lived in a prerendered fallback that the client discarded.
**How to avoid:** put `<div data-surface="instrument">` in `app/explore/layout.tsx` (server, stable) with the font variable classes, not inside the Suspense'd workspace [VERIFIED: STATE.md 04-10 decision]. `Sheet`/`Dialog`/`Tooltip` portal via `overlayContainer()` into that root.

### Pitfall 8: `DataTable` is not controllable
**What goes wrong:** the spec needs `sort` in the URL and site wording in empty/error states, but `DataTable` keeps sort in `useState` [VERIFIED: DataTable.tsx:144], hard-codes "No rows match." / "Clear the filters to see all rows." [VERIFIED: DataTable.tsx:209-210] and its error copy.
**How to avoid:** additive optional props (`sort`, `onSortChange`, `emptyTitle`, `emptyBody`, `errorTitle`, `errorBody`) with current behaviour as the default so `data-table.test.tsx` and the DataTable fixtures baselines are unchanged. Row selection: use `onRowAction` for "select this site" (Enter/click) and map `onSelectionChange(null)` from Space-toggle-off to clear selection. Sticky first column and the phone scroll region already exist.

### Pitfall 9: The header rewrite invalidates fixture baselines
**What goes wrong:** `InstrumentHeader` is used only by `CompositionFrame` [VERIFIED: grep]; dropping "Compare", switching to real hrefs and adding the Menu changes the four composition sections. That is 4 sections x 4 widths = 16 Atlas baselines plus the alternate-direction composition shots (4 x 2 directions x 2 widths = 16), about 32 PNGs, all produced only by the CI `update_snapshots` dispatch inside the Docker image [VERIFIED: tests/e2e/support/fixture-shots.ts; ci.yml fixtures-shots job].
**How to avoid:** schedule the header change early, treat the baseline regeneration as an explicit task with a CI-dispatch human step, update `tests/unit/composition-parts.test.tsx`, and keep the legacy 33 untouched (`legacy-baselines.test.ts` pins their sha256).
Also: `ConditionalShell` needs `/explore` (the `isImmersive` line is `pathname.startsWith('/experience') || isDevRoute` [VERIFIED: ConditionalShell.tsx:15]) and `conditional-shell.test.tsx` needs `/explore/` in its "hides the shell" list (use `startsWith('/explore')`, mindful of `/exploration`-style false matches: match `/explore` exactly or `/explore/`).
Also: add `src/features/explore` and `src/app/explore` to `SCAN_DIRS` in `semantic-tokens.test.ts` (the list is explicit [VERIFIED: semantic-tokens.test.ts:150]); `copy-claims.test.ts` already scans all of `src/**`.

### Pitfall 10: Cosine near-ties and endianness
See Pattern 7. Use doubles, explicit little-endian decode, `site_id` tie-break, full 48-site reference.

### Pitfall 11: E2E leaks to the network
`mockApi` serves the contract and API but nothing mocks `tile.openstreetmap.org` [VERIFIED: mock-api.ts patterns cover execute-api and cloudfront only]. Add a shared helper that fulfils the OSM host with a fixed transparent PNG (and a variant that aborts, for the "Tiles failed" state). Also: `mockContract` defaults to `latest-v1.json` and there is no `latest-v2.json` fixture [VERIFIED: contracts/fixtures listing], so `/explore` e2e runs against contract v1 (same sites, embeddings and projection files, same coverage flags) unless a v2 pointer fixture is added; either is acceptable, state it in the specs.

### Pitfall 12: Duplicate focusables for location-only sites in the sound lens
Tray rows and floating marks would both be buttons. Make floating location-only marks inert in the sound lens (Pattern 4).

### Pitfall 13: Visual determinism of the map
The spec masks the map canvas; a Playwright `mask` paints over the whole region, and marks live inside the canvas container, so masking the container hides the marks. Stub tiles with a fixed transparent PNG and mask only `canvas.maplibregl-canvas`, or use the tile-free `buildTokenMapStyle` path in the visual project [ASSUMED - validate in the first CI dispatch]. Await `document.fonts.ready` and the `data-ready` pattern used by `openSection`.

### Pitfall 14: Tablet Inspector and the map
Selecting while the sheet is Half covers the selected mark unless the camera uses bottom padding (Pattern 3).

### Pitfall 15: Safari history rate limit
Safari throws if `replaceState` is called too often; nuqs throttles at 120 ms on Safari [VERIFIED: nuqs index.d.ts:41]. Only write the camera on `moveend` (one call per gesture) and never inside `move`.

## Code Examples

### Verified in-repo values used by the examples (quoted verbatim)

```ts
// dashboard-next/src/features/contract/schema.ts:139-140
export const SITE_STATUSES = ['healthy', 'degraded', 'restored_early', 'restored_mid', 'unknown'] as const;
export const REFERENCE_ROLES = ['acoustic_reference', 'location_only'] as const;
// dashboard-next/src/features/ui/status-shapes.ts:18 (display order, ordinal)
export const HABITAT_STATUSES = ['degraded', 'restored_early', 'restored_mid', 'healthy', 'unknown'] as const;
// dashboard-next/src/features/ui/status-shapes.ts:22-28
export const STATUS_LABELS: Record<HabitatStatus, string> = { degraded: 'Degraded', restored_early: 'Restored (early)', restored_mid: 'Restored (mid)', healthy: 'Healthy', unknown: 'Unknown' };
// dashboard-next/src/features/contract/schema.ts:78-83
export const EmbeddingsArtifactBase = PresentArtifactBase.extend({ count: positiveInt, dtype: z.literal('float32-le'), dim: positiveInt, row_site_ids: z.array(nonEmpty) });
// dashboard-next/src/features/contract/schema.ts:48-56 (Coverage keys)
//   has_diel, has_detections, has_pre_post_event, has_effort (boolean); total_sites, sites_with_embeddings, countries
// dashboard-next/src/features/instrument/InstrumentHeader.tsx:15
export const INSTRUMENT_DESTINATIONS = ['Listen', 'Explore', 'Compare', 'Analyze', 'Methods'] as const;
// nuqs@2.10.1 dist/debounce-Ynq26WfO.js:141
if (options.history === "push") this.options.history = "push";
```
Site fields used by derive/Inspector: `site_id, country, region, location_label, latitude, longitude, status, reference_role, dataset_id, dataset_name, doi, doi_note, dataset_url, licence, licence_url, label_source_name, label_assigned_by, label_original, label_definition, status_basis, period, label_note, embedding_row, projection` [VERIFIED: schema.ts:144-170].

### Overlap resolver (pure, shared by hexagons and sites)

```ts
// features/explore/offsets.ts
export interface Placed { id: string; x: number; y: number }
export interface Resolved { id: string; x: number; y: number; anchorX: number; anchorY: number; displaced: boolean }

const capacity = (k: number) => Math.floor(Math.PI / Math.asin(1 / (2 * k))); // 6, 12, 18, 25 ... keeps chord >= spacing

export function resolveOffsets(points: readonly Placed[], spacing: number): Resolved[] {
  // 1. union-find groups of centres closer than `spacing`
  // 2. per group (size > 1): centroid c; ids sorted; fill ring k = 1.. with capacity(k) marks,
  //    angle_i = -PI/2 + 2*PI*i/n_k, radius = spacing*k
  // 3. singletons are returned unchanged with displaced = false
  /* implementation is the planner's; the contract above is what the unit test pins */
  return [];
}
```

### Morph toggle (CSS transition, token driven)

```tsx
// MarkLayer: positions are written imperatively; the class only enables the transition for one switch
<div ref={layerRef} data-morphing={morphing ? '' : undefined}
     className="absolute inset-0 pointer-events-none data-morphing:pointer-events-none">
  {/* each mark: className="absolute left-0 top-0 pointer-events-auto
        [[data-morphing]_&]:transition-transform [[data-morphing]_&]:duration-(--duration-atlas-morph) [[data-morphing]_&]:ease-(--ease)" */}
</div>
// after writing targets: read the token, clear the flag when it elapses (0 under reduced motion)
const ms = parseFloat(getComputedStyle(layerRef.current!).getPropertyValue('--duration-atlas-morph')) || 0;
```
(Arbitrary-variant syntax is Tailwind 4; confirm it passes the repo's `tailwind-v4-sources.test.ts` and the semantic-token scanner, which only forbids raw colours/fonts/radii.)

### Embeddings loader (inside `features/contract/client.ts`)

```ts
export async function loadEmbeddings(manifest: ContractManifest): Promise<EmbeddingMatrix> {
  const entry = manifest.artifacts.embeddings;           // required + typed by ManifestArtifactsBase
  const url = resolveArtifactUrl(contractBaseUrl(), entry.uri, manifest.contract_version);
  const bytes = await fetchVerifiedBytes(url, entry.sha256, { version: manifest.contract_version, path: entry.uri });
  if (bytes.byteLength !== entry.bytes || bytes.byteLength !== entry.count * entry.dim * 4) {
    throw new ContractIntegrityError('The embeddings size does not match the manifest.', { version: manifest.contract_version, path: entry.uri });
  }
  const view = new DataView(bytes);
  const matrix = new Float32Array(entry.count * entry.dim);
  for (let i = 0; i < matrix.length; i += 1) matrix[i] = view.getFloat32(i * 4, true); // float32-le
  return { matrix, count: entry.count, dim: entry.dim, rowOf: new Map(entry.row_site_ids.map((id, row) => [id, row])) };
}
```

### Faceted count (pure)

```ts
export function facetCounts(sites: readonly ContractSite[], state: FilterState, facet: FacetId): Map<string, number> {
  const others = { ...state, [facet]: EMPTY_FACET };        // ignore this card's own selection (A-09)
  const pool = sites.filter((site) => passes(site, others)); // AND across the other facets
  const counts = new Map<string, number>();
  for (const site of pool) for (const value of valuesOf(site, facet)) counts.set(value, (counts.get(value) ?? 0) + 1);
  return counts;                                             // test: equals a brute-force recount
}
```

### `ConditionalShell` and layout skeleton

```tsx
// app/explore/layout.tsx (server component)
import { NuqsAdapter } from 'nuqs/adapters/next/app';
export const metadata = { title: 'Explore reference sites | ReefRadar' };
export default function ExploreLayout({ children }: { children: React.ReactNode }) {
  return (
    <div data-surface="instrument" className={`${fontVariables} min-h-dvh bg-ground text-ink font-body`}>
      <NuqsAdapter>{children}</NuqsAdapter>
    </div>
  );
}
```
Font loaders must be called at module scope; extract the five `next/font/google` calls from `app/dev/layout.tsx` into a shared module imported by both layouts, or duplicate them in the explore layout (identical output, less risk to the `/dev` baselines) [VERIFIED: dev/layout.tsx declares Newsreader x2, Hanken Grotesk, Spline Sans Mono, Archivo Black with the variables tokens.css reads].

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| MapLibre circle layers for markers | DOM overlay on `project()` for custom shapes and morph | Phase 6 decision A-03 | Five status shapes, outline, morph, real buttons |
| Phase 3 `WorldMap` markers (`react-map-gl` `Marker` per site, legacy colours) | Own mark layer, token colours | this phase | Legacy components untouched |
| Hand-rolled `URLSearchParams` (`?cv=` via `useSearchParams`) | nuqs for the new route; `cv` stays with `ContractVersionSync` | this phase | Two readers of the URL coexist; neither writes the other's keys |
| JS tweening libraries | CSS transitions keyed to duration tokens (+ `<ViewTransition>` for swaps) | React 19.3 stable `ViewTransition` | Reduced motion is the token, not a code branch |
| MapLibre 6 zoom (512-px tiles) vs Leaflet (256-px) | Use MapLibre numbers everywhere | n/a | Thresholds 4/6 and "zoom 7" are MapLibre zooms |

**Deprecated/outdated for this phase:** `framer-motion` (installed for legacy; do not use in new code), `STATUS_COLORS`, the legacy `Navbar` (7 items; unchanged by decision A-04, so there is no link from legacy pages to `/explore` until the owner takes override O-1 or Phase 17).

## Runtime State Inventory

Not applicable. This is a new-surface phase; the navigation rename touches only source files (`INSTRUMENT_DESTINATIONS`, header, fixtures). No stored data, live service config, OS-registered state, secrets or build artifacts carry the renamed string. The only generated state affected is the committed Docker-pinned screenshot set (Pitfall 9).

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | MapLibre's canvas-container handlers do not exclude events whose target is a child element (mark button), so wheel/drag/click bubble as for MapLibre `Marker` | Pattern 2, Pitfall 5 | Wheel over marks would not zoom or drag would not pan; fix = forward events or hit-test through the map; found by the Wave 0 spike |
| A2 | MapLibre zoom numbering is 512-px based (one lower than the 256-px convention) | Pattern 3 | All "zoom N" thresholds shift by 1; tuned in visual review anyway |
| A3 | `<ViewTransition>` over a subtree containing a WebGL canvas (Map to Table swap) animates acceptably | Spec "Atlas header" | Falls back to an instant swap; no correctness loss |
| A4 | A transparent-PNG tile stub makes the MapLibre canvas pixel-deterministic in the Docker image, with marks unmasked | Pitfall 13 | Visual baselines flake; fallback = token-style tile-free map in the visual project |
| A5 | nuqs 2.10.1 has no state-revert-after-flush bug that affects shallow URL updates | Package audit | One-render flicker; fix = bump to 2.10.2 after the age gate |
| A6 | A cluster `fitBounds` with `maxZoom` about 15 separates South Sulawesi sites to >= 24 px for most pairs | Pattern 3 | Cluster click still shows a blob; raise `maxZoom` (OSM raster supports to 19) |
| A7 | Fading the MapLibre `canvas` element with CSS opacity during the morph looks acceptable (vs a `raster-opacity` paint transition) | Pattern 4 | Visual only; swap approach |
| A8 | Safari >= 16.4 supports every CSS feature used (`dvh`, `:has`, arbitrary variants through Tailwind 4) | Constraints | Already the project baseline; no new feature introduced |
| A9 | Camera `lat/lng` in the URL satisfy the spec line "no site coordinates are written to the URL" because they are map centre, not site data | URL state | Selecting a site at zoom 7 centres on it, so the centre is that site's coordinates; the sites are public reference sites, so no privacy impact, but the owner may want the sentence reworded |

## Open Questions

1. **Hexagon collisions (Pitfall 1) - spec did not anticipate.**
   - Known: 3 colliding pairs on a phone, 1 pair at every width.
   - Recommendation: planner adopts the shared offset resolver for hexagons (spacing about 48) with leader lines; no owner decision needed unless they dislike displaced hexagons.
2. **nuqs pin: 2.10.1 or 2.10.2.** Recommendation 2.10.1 (age-gate compatible), upgrade only if the flush test flakes. Owner confirms at the `checkpoint:human-verify`.
3. **Fixture baseline regeneration (about 32 PNGs) is a CI-dispatch human step.** Schedule the header change in an early wave so the dispatch overlaps with later work; the explore visual baselines (`explore.visual`) need their own dispatch.
4. **New Playwright project vs reuse.** `fixtures-shots` is slug x width by construction and `fixtures-baselines.test.ts` pins its file set. Recommendation: add an `explore-shots` project and `tests/e2e/explore.visual.spec.ts-snapshots/` modelled on it (own baseline-set unit test), and register the fixtures "Explore workspace" section for direction review, which adds 4 more Atlas baselines (one slug x 4 widths) plus alternates to `fixture-shots.ts`. Planner may instead limit direction review to the `explore-shots` project and skip a fixtures slug to cut baselines.
5. **Bench attribution string.** UI-SPEC string vs `attributionLine()` (see Pattern 10). Planner chooses and updates tests.
6. **A-12 compare dialog.** Cost is a loader for up to three clips plus `CompareDeck` rows; the spec allows chips-only. Decide at planning; recommended default is chips + URL in Phase 6 and the dialog only if a slice has room.
7. **Discoverability.** Legacy pages (unchanged Navbar) have no link to `/explore` (A-04, O-1). Expected under the merge hold; mention in the phase summary.
8. **Production e2e contract version.** v1 by default (no `latest-v2.json` fixture). Add one fixture file if the plan wants the contract chip to read "Contract v2".

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | build, test | yes | v24.18.0 (engines >=20.9.0) | - |
| npm | install (`npm ci`, `npm install nuqs`) | yes | 11.16.0, registry reachable (`npm view` worked) | - |
| Playwright + Chromium | e2e, axe | yes | @playwright/test 1.63.0; chromium-1217/1243 installed | - |
| Docker | local reproduction of visual baselines | yes | 29.8.2 | CI `update_snapshots` dispatch is the authority |
| GitHub CLI | CI dispatch for baselines | yes | 2.102.0 | - |
| git-lfs | screenshot baselines stored in LFS | yes | 3.7.1 | - |
| WebGL2 in headless Chromium | MapLibre e2e | expected (maps.spec.ts already runs MapLibre in CI) | - | stub style / skip map-only assertions |
| OSM tile host | basemap | external; must be stubbed in tests | - | transparent PNG route (Pitfall 11) |

**Missing dependencies with no fallback:** none.
**Local limitation:** visual baselines only compare in the Linux Docker image; locally the visual projects self-skip (Windows).

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Unit | Vitest 5.0.3, jsdom 30.1.1, Testing Library (react 16.3.3, user-event 14.6.7), `vitest.setup.ts` registers `cleanup`; `include: tests/unit/**/*.test.ts(x)` |
| E2E | Playwright 1.63.0, project `e2e` (fixture-mocked, `mockApi`), `@axe-core/playwright` 4.13.0; webServer `npm run build && npm run start -p 3100` with `NEXT_PUBLIC_E2E_HOOKS=1`, `NEXT_PUBLIC_DEV_FIXTURES=1` |
| Visual | Docker-pinned, `PW_VISUAL=1`, baselines from CI dispatch only; new `explore-shots` project recommended |
| Config files | `dashboard-next/vitest.config.ts`, `dashboard-next/playwright.config.ts` |
| Quick run | `cd dashboard-next && npx vitest run tests/unit/explore-<name>.test.ts` (each under 30 s; no WebGL) |
| Full suite | `cd dashboard-next && npm run lint && npm run typecheck && npm test` then `npx playwright test --project=e2e tests/e2e/explore` |

### Phase Requirements -> Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| ATLAS-01 | Select from map, table, nearest list updates ring, Inspector, Bench together | e2e | `npx playwright test --project=e2e tests/e2e/explore.spec.ts -g "selection sync"` | Wave 0 |
| ATLAS-01 | Selection never moves focus; live region text | e2e | `... explore-keyboard.spec.ts` | Wave 0 |
| ATLAS-02 | Hexagons below zoom 6, sites above; fly-to; offsets deterministic, spacing kept, leader lines; hexagon collisions resolved on real centroids | unit + e2e | `npx vitest run tests/unit/explore-offsets.test.ts`; `explore.spec.ts -g "semantic zoom"` | Wave 0 |
| ATLAS-02 | Reduced motion: tokens resolve to `0ms`, `easeTo` replaced by `jumpTo` | e2e | `reduced-motion.spec.ts` (extended to `/explore`) | extend |
| ATLAS-03 | Lens toggle morphs; ring present before/during/after; tray count equals sites with `projection === null`; method line numbers equal contract | e2e + unit | `explore.spec.ts -g "lens"`; `explore-copy.test.ts` | Wave 0 |
| ATLAS-04 | Dashed encoding and "Location only" word in map, table, legend, tray; counts computed | unit + e2e | `explore-filters.test.ts`; `explore.spec.ts` | Wave 0 |
| ATLAS-05 | Facet counts ignore own facet; Include/Exclude; zero rows disabled; equals brute force | unit | `npx vitest run tests/unit/explore-filters.test.ts` | Wave 0 |
| ATLAS-05 | Filters shared by map and table, live "k of N" | e2e | `explore.spec.ts -g "filters"` | Wave 0 |
| ATLAS-06 | Table sort in URL, one tab stop, arrows/Home/End/Enter | e2e + unit | `explore-keyboard.spec.ts`; `data-table.test.tsx` (extended for new props) | extend + Wave 0 |
| ATLAS-07 | Inspector views carry label, assigner, DOI, licence; nearest list rank-only, equals numpy reference for all 48 sites, excludes self, no `%` in rendered text | unit | `npx vitest run tests/unit/explore-nearest.test.ts` | Wave 0 |
| ATLAS-07 | Embeddings loader rejects wrong sha256 / wrong size / wrong dtype | unit | `npx vitest run tests/unit/contract-client.test.ts` (extend) | extend |
| ATLAS-08 | Four destinations and hrefs; at 390 Menu toggles `aria-expanded`, Sheet trapped, Escape closes and restores focus, link closes | e2e | `explore-nav.spec.ts` | Wave 0 |
| ATLAS-08 | `ConditionalShell` hides legacy shell on `/explore/` only | unit | `npx vitest run tests/unit/conditional-shell.test.tsx` | extend |
| PERSIST-01 | Parsers round-trip; defaults omitted; push vs replace per key; `site`/`cluster` exclusive; invalid dropped; camera rounding | unit | `npx vitest run tests/unit/explore-url.test.ts` (uses `nuqs/testing`) | Wave 0 |
| PERSIST-01 | Copied URL in a fresh browser context restores view, lens, filters, selection, cmp, zoom; Back undoes a selection not a pan (`history.length` deltas) | e2e | `explore-url.spec.ts` | Wave 0 |
| Integrity | No typed counts or banned claims in `features/explore`; copy gate passes | unit | `copy-claims.test.ts`, `explore-copy.test.ts` | extend + Wave 0 |
| Tokens | No raw hex/font/radius/direction branch in `features/explore`, `app/explore` | unit | `semantic-tokens.test.ts` (add dirs), `token-contrast.test.ts`, `status-palette.test.ts` | extend |
| Fence | Explore imports no `@/components`; contract reached only via `@/features/contract` | unit/CI | `feature-fence.test.ts`, `node ../scripts/check-feature-fence.mjs`, `check-contract-fence.mjs` | exists |
| A11y | axe zero serious/critical in default, table, sound lens, site selected, cluster selected, filters Sheet, mobile menu at 1440 and 390 | e2e | `explore-a11y.spec.ts` | Wave 0 |
| Targets | Coarse-pointer sweep: all interactive >= 44 px except cap-limited E-1 marks | e2e | `explore-targets.spec.ts` | Wave 0 |
| Legacy | `/sites`, `/dashboard/map` still load; 33 baselines unchanged | unit + e2e | `legacy-baselines.test.ts`, `legacy-isolation.spec.ts` (+ `/explore`) | extend |
| Visual (success 5) | Desktop and tablet screenshots (1440, 1024, 768, 390): place+selected, sound, table, cluster, empty | visual | `PW_VISUAL=1 npx playwright test --project=explore-shots` (Docker/CI) | Wave 0 + dispatch |

### Sampling Rate

- **Per task commit:** `npx vitest run tests/unit/explore-*.test.ts` plus the touched unit file.
- **Per wave merge:** `npm run lint && npm run typecheck && npm test` and `node ../scripts/check-feature-fence.mjs && node ../scripts/check-contract-fence.mjs`.
- **Phase gate:** the above plus the `e2e` project (`explore*.spec.ts`, `reduced-motion`, `legacy-isolation`, `fixtures-*` that touched the header) green; CI visual job green after the baseline dispatch; owner review of the gate board (D-04) and a real-tablet drag check (manual per spec).

### Wave 0 Gaps

- [ ] `tests/unit/explore-url.test.ts`, `explore-filters.test.ts`, `explore-nearest.test.ts`, `explore-offsets.test.ts`, `explore-copy.test.ts`, plus `explore-cone-nav.test.ts` and `explore-geometry.test.ts` (PCA fit, tray layout, hexagon path) - pure-function gates
- [ ] `tests/fixtures/nearest-reference.json` - numpy-generated top-5 for all 48 sites, with the generating snippet committed beside it
- [ ] `tests/e2e/explore.spec.ts`, `explore-url.spec.ts`, `explore-keyboard.spec.ts`, `explore-a11y.spec.ts`, `explore-nav.spec.ts`, `explore-targets.spec.ts`; extend `reduced-motion.spec.ts`, `legacy-isolation.spec.ts`
- [ ] `tests/e2e/support/` helper: OSM tile stub (transparent PNG; abort variant) and `openExplore(page, query)` that waits for contract load, fonts and `data-ready`
- [ ] Wave 0 spike (before building the mark layer): portal-into-canvas-container wheel/drag/click behaviour (A1) and `ViewTransition` over the canvas (A3)
- [ ] `playwright.config.ts`: new `explore-shots` project (self-skips without `PW_VISUAL=1`, own snapshot dir) and `tests/unit/explore-baselines.test.ts` pinning its file set
- [ ] Add `src/features/explore` and `src/app/explore` to `SCAN_DIRS` in `semantic-tokens.test.ts`; add the two new duration tokens and the layout size tokens to the existing token tests
- [ ] Framework install: `npm install --save-exact nuqs@2.10.1` (after `checkpoint:human-verify`)

## Security Domain

`security_enforcement` is true (ASVS level 1, block on high). The attack surface is client-side only: no new endpoint, no auth, no storage.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | none (no accounts; PROJECT.md) |
| V3 Session Management | no | none |
| V4 Access Control | no | none (public read-only data) |
| V5 Input Validation | **yes** | The URL is untrusted input: nuqs literal parsers for enums; allowlist every `site`, `cluster`, `place`, `dataset`, `evidence`, `sort` column against the loaded contract; clamp `lat` to [-90, 90], `lng` to [-180, 180], `z` to the map's min/max; cap `cmp` at 3 and each list at the number of known values; drop and `replace`-clean invalid values; echo only through React text with `echoParam` truncation (existing helper in `features/contract/version.ts`) |
| V6 Cryptography | yes (reuse) | `crypto.subtle` SHA-256 in `features/contract`; never hand-rolled; embeddings are verified like every other artifact; fail closed when `crypto.subtle` is missing |
| V12 Files and resources | yes | Only `/audio/*.wav` through `isClipPath`; no user-supplied URL reaches `fetch` |
| V14 Configuration | yes | `window.__exploreMap` only when `NEXT_PUBLIC_E2E_HOOKS === '1'`; never set on Vercel (existing T-03-08-02) |

### Known Threat Patterns for this stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Reflected content through query params (`site`, `cluster`, `sort`) | Tampering / XSS | React escaping only (no `dangerouslySetInnerHTML`), allowlists, truncated echo; no param is used to build a fetch URL or `href` |
| Unsafe external links from contract strings (`dataset_url`, `licence_url`, DOI) | Spoofing | `safeHttpsUrl`/`doiUrl`; plain text if not https; `rel="noopener noreferrer"` on new-tab links |
| Tampered contract bytes (CDN or MITM) | Tampering | sha256 against the manifest/pointer; length check; typed errors; never fall back |
| Huge `cmp`/filter lists causing work | DoS | Cap list lengths and parse with bounded loops |
| URL leaks to error reports | Information disclosure | `features/monitoring` already scrubs URLs; the new keys are public reference ids and map centre only |
| Prototype pollution via param names | Tampering | Parsers are keyed by a fixed map; unknown params untouched |
| Clipboard misuse (Copy link) | n/a | `navigator.clipboard.writeText(location.href)` with try/catch and the spec's failure message |

## Sources

### Primary (HIGH confidence)
- Codebase read this session (paths cited inline): `features/contract/{client,hooks,schema,config,index,version,ContractVersionSync}`, `features/map/{MapShell,WorldMap,TokenProbeMap,token-style,setup,style,index}`, `features/ui/{Sheet,ToggleGroup,Table,Tooltip,status-shapes,count-by,motion,tokens,index}`, `features/instrument/{DataTable,InstrumentHeader,Legend,ProvenanceChip,WhyPanel,ClipCard,CompareDeck,Transport,useTransport,useClipSpectrogram}`, `features/fixtures/{FixturesApp,slugs,state-manifest,parts/useFixtureClip}`, `app/{layout,providers,dev/layout}`, `components/layout/ConditionalShell`, `styles/tokens.css`, `lib/{audio-manifest,citations}`, tests (`semantic-tokens`, `copy-claims`, `conditional-shell`, `fixtures-baselines`, `legacy-baselines`, `reduced-motion.spec`, `fixtures-targets.spec`, `legacy-isolation.spec`, `maps.spec`, `support/{fixtures,mock-api,fixture-shots}`), `playwright.config.ts`, `package.json`, `.github/workflows/ci.yml`
- Contract data: `contracts/bucket/contract/v2.json`, `contracts/bucket/v1/{sites,projection}.json`, `contracts/bucket/v1/embeddings.f32`, `contracts/PUBLISHED.json`, `src/data/{audio-manifest,citations}.json` - used for every computed figure (cluster geometry, collision distances, overlap pair counts, cosine near-ties, neighbour-prefix share, 9 recorded sites)
- nuqs 2.10.1 package tarball source (`npm pack`): `dist/debounce-Ynq26WfO.js`, `dist/impl.app-Bj58WfFP.js`, `dist/adapters/next/app.js`, `dist/index.d.ts`, `dist/parsers-BSUB8CDb.d.ts`, `package.json` exports
- npm registry: `npm view nuqs`, `npm view nuqs@2.10.1`, `api.npmjs.org` weekly downloads; GSD seam `package-legitimacy check` (nuqs SUS too-new; supercluster, d3-interpolate, d3-delaunay OK)
- Installed packages: `@vis.gl/react-maplibre` 8.1.3 (`map.js`, `marker.js`, `maplibre.d.ts`/`.js`), `react` 19.3.0 (`ViewTransition` symbol), `react-aria-components` 1.21.1 exports, `lucide-react` 0.424.0 icons

### Secondary (MEDIUM confidence)
- nuqs.dev docs via WebFetch (adapters page for `NuqsAdapter` import and placement; options page for `clearOnDefault`, `shallow`, throttle defaults). The options page's batching sentence was contradicted by the source and is not relied on.
- github.com/47ng/nuqs/releases via WebFetch (2.10.2 / 2.10.1 note topics; dates in the summary were wrong and are superseded by npm registry dates)

### Tertiary (LOW confidence)
- WebSearch result list on nuqs + Suspense (general guidance, consistent with the source read); not relied on for any decision

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - versions read from `package.json`/installed modules; one new package verified against the registry and the seam
- Architecture: HIGH for URL state, contract hook, filters, ranking, Inspector composition (all grounded in read code and computed data); MEDIUM for the MapLibre overlay event behaviour (A1), `ViewTransition` over canvas (A3) and visual determinism (A4), each with a Wave 0 spike
- Pitfalls: HIGH - hexagon collisions, ring-blob zoom range, push-wins batching, DataTable/Header/motion gaps, near-tie cosine gaps and the baseline blast radius were all measured or read this session

**Research date:** 2026-10-18
**Valid until:** 2026-11-17 for stack and codebase facts (30 days); re-check the nuqs registry entry before the install task (7 days), because 2.10.2 will clear the age gate soon and may become the better pin.
