---
phase: 06-instrument-shell-atlas
reviewed: 2026-12-16T00:00:00Z
depth: standard
files_reviewed: 60
files_reviewed_list:
  - dashboard-next/next.config.js
  - dashboard-next/playwright.config.ts
  - dashboard-next/src/app/explore/layout.tsx
  - dashboard-next/src/app/explore/page.tsx
  - dashboard-next/src/components/layout/ConditionalShell.tsx
  - dashboard-next/src/features/contract/client.ts
  - dashboard-next/src/features/contract/hooks.ts
  - dashboard-next/src/features/contract/index.ts
  - dashboard-next/src/features/explore/AtlasHeader.tsx
  - dashboard-next/src/features/explore/AtlasStage.tsx
  - dashboard-next/src/features/explore/Bench.tsx
  - dashboard-next/src/features/explore/CompareChips.tsx
  - dashboard-next/src/features/explore/CompareDialog.tsx
  - dashboard-next/src/features/explore/ExploreWorkspace.tsx
  - dashboard-next/src/features/explore/FacetCard.tsx
  - dashboard-next/src/features/explore/FilterRail.tsx
  - dashboard-next/src/features/explore/InspectorPanel.tsx
  - dashboard-next/src/features/explore/InspectorSheet.tsx
  - dashboard-next/src/features/explore/LabelChip.tsx
  - dashboard-next/src/features/explore/MarkLayer.tsx
  - dashboard-next/src/features/explore/SoundPlot.tsx
  - dashboard-next/src/features/explore/TableView.tsx
  - dashboard-next/src/features/explore/WorkspaceSkeleton.tsx
  - dashboard-next/src/features/explore/atlas-copy.ts
  - dashboard-next/src/features/explore/compare.ts
  - dashboard-next/src/features/explore/cone-nav.ts
  - dashboard-next/src/features/explore/derive.ts
  - dashboard-next/src/features/explore/geometry.ts
  - dashboard-next/src/features/explore/ids.ts
  - dashboard-next/src/features/explore/index.ts
  - dashboard-next/src/features/explore/inspector-copy.ts
  - dashboard-next/src/features/explore/nearest.ts
  - dashboard-next/src/features/explore/offsets.ts
  - dashboard-next/src/features/explore/recordings.ts
  - dashboard-next/src/features/explore/store.ts
  - dashboard-next/src/features/explore/url-state.ts
  - dashboard-next/src/features/explore/use-media-query.ts
  - dashboard-next/src/features/explore/useCompareClips.ts
  - dashboard-next/src/features/explore/views/ClusterView.tsx
  - dashboard-next/src/features/explore/views/DatasetView.tsx
  - dashboard-next/src/features/explore/views/NearestSites.tsx
  - dashboard-next/src/features/explore/views/OverviewView.tsx
  - dashboard-next/src/features/explore/views/SiteView.tsx
  - dashboard-next/src/features/explore/workspace-copy.ts
  - dashboard-next/src/features/fixtures/parts/excerptIdentity.ts
  - dashboard-next/src/features/fixtures/registry.tsx
  - dashboard-next/src/features/fixtures/sections/CompositionCompare.tsx
  - dashboard-next/src/features/fixtures/sections/ExploreWorkspaceSection.tsx
  - dashboard-next/src/features/fixtures/slugs.ts
  - dashboard-next/src/features/fixtures/state-manifest.ts
  - dashboard-next/src/features/instrument/DataTable.tsx
  - dashboard-next/src/features/instrument/InstrumentHeader.tsx
  - dashboard-next/src/features/instrument/excerpt-identity.ts
  - dashboard-next/src/features/instrument/index.ts
  - dashboard-next/src/features/map/index.ts
  - dashboard-next/src/features/ui/Dialog.tsx
  - dashboard-next/src/features/ui/index.ts
  - dashboard-next/src/lib/audio-manifest.ts
  - dashboard-next/src/styles/tokens.css
  - scripts/build-explore-review.mjs
findings:
  critical: 0
  warning: 12
  info: 3
  total: 15
  necessity: 0
status: issues_found
---

# Phase 6: Code Review Report

**Reviewed:** 2026-12-16
**Depth:** standard
**Files Reviewed:** 60
**Status:** issues_found

## Summary

Reviewed the /explore workspace: URL state (nuqs), the MapLibre stage and DOM mark layer, table, Inspector (docked and sheet), Bench, filters, fixtures and the review-page script. The URL round trip is sound: history push versus replace is assigned per key and every write is a single call per concern. The camera write and apply logic has no loop. The Bench transport is disposed when the clip changes, the strip collapses or the view unmounts. Observers, listeners and timers are cleaned up. Selection exclusivity (`site` versus `cluster`) holds.

No critical issue was found. The twelve warnings fall into four groups:

- **Keyboard focus is destroyed by selection-driven unmounts:** WR-06, WR-07, WR-08 and WR-09.
- **Labels or claims that are wrong or missing in some states:** WR-01, WR-04 and WR-05.
- **Spec behaviours that the code does not deliver:** WR-02, WR-03 and WR-11.
- **Audio and announcement gaps:** WR-10 and WR-12.

I checked data-dependent claims against `contracts/bucket/v3/sites.json` and `src/data/audio-manifest.json`. A MapLibre concern about unwrapped `getCenter()` longitude was dropped: `maplibre-gl` 6.11.2 wraps the centre when world copies render (`maplibre-gl-dev.mjs:11542`).

Not reviewed in full:
- `tokens.css` was read only for the tokens and motion rules the explore code uses.
- `playwright.config.ts`, `contract/client.ts`, `contract/hooks.ts`, `contract/index.ts`, `map/index.ts`, `ui/index.ts` and `instrument/index.ts` were reviewed as diffs against `35f831a^`.
- `WorkspaceSkeleton.tsx` and `explore/index.ts` (26 and 6 lines) were not opened. Neither carries logic that a finding here depends on.

Excluded as already known:
- the sound-lens tray scroll region
- axe target-size
- Next.js advisories
- ClusterView mini-table location-only marking
- Table cell `wrap-anywhere`
- `ind_H6` under the map note

## Warnings

### WR-01: Unknown-status sites that carry a dataset label never show that label or its definition

**File:** `dashboard-next/src/features/explore/views/SiteView.tsx:225-240`
**Issue:** The reference-label block branches on `site.status === 'unknown'` and shows only `status_basis`. The schema allows `unknown` together with a real `label_original` and `label_definition`, and contract v3 has three such sites: `borabora_undisturbed`, `borabora_tourist` and `borabora_boat_traffic`. Select `borabora_tourist`. The Inspector shows "Disturbance context (tourist activity), not a health assessment." and "Assigned by ENES Bioacoustic Lab (Rouch et al. 2024)". The dataset's own label "tourist" and its definition appear nowhere in the Inspector. `whyPanelDataFromSite` passes the definition but has no `label_original`, so the label name is not reachable in the Why panel either. This breaks the Core Value that every label shows who assigned it and what it means. The UI-SPEC line "For unknown: status_basis in place of a label" assumed unknown means no label, and the data contradicts that.
**Fix:** Branch on the data, not the status. Show `label_original` and `label_definition` whenever they are non-null, and show `status_basis` as a separate line for `unknown`:
```tsx
{site.label_original !== null ? (
  <>
    <p className="text-body font-semibold wrap-anywhere">{site.label_original}</p>
    {site.label_definition ? <p className="text-small text-muted wrap-anywhere">{`“${site.label_definition}”`}</p> : null}
  </>
) : null}
{unknown || site.label_original === null ? <p className="text-body wrap-anywhere">{site.status_basis ?? NOT_RECORDED}</p> : null}
```

### WR-02: A filter that leaves one site opens the map at zoom 19, and Back refits to zoom 19

**File:** `dashboard-next/src/features/explore/AtlasStage.tsx:69-74` and `:277-280`
**Issue:** `initialViewOf` passes `bounds: boundsOf(sites)` with no `maxZoom`. For one site the bounds are a point, and MapLibre's `fitBounds` then caps the zoom at the map's `maxZoom`, which is 19 here (`maxZoom={MAX_ZOOM}`). The URL-to-map refit at lines 277-280 has the same gap.
- Open `/explore?place=mombasa-coast&status=restored_early`. That is exactly one site, with no camera and no selection. The map lands at street level over open water.
- UI-SPEC line 229 says one matching site is centred at zoom 7.
- `AtlasHeader.showAllRequest` already special-cases one site, so the initial path is the inconsistent one.
**Fix:**
```ts
if (sites.length === 1) return { longitude: sites[0]!.longitude, latitude: sites[0]!.latitude, zoom: SITE_FLY_ZOOM };
return { bounds: boundsOf(sites), fitBoundsOptions: { padding: FIT_PADDING, maxZoom: CLUSTER_FIT_MAX_ZOOM } };
```
Apply the same `maxZoom` in the refit call at `:279`.

### WR-03: With WebGL unavailable the "By sound" lens is replaced by the map-failure notice

**File:** `dashboard-next/src/features/explore/AtlasStage.tsx:381-393`
**Issue:** UI-SPEC "Place-lens states" says that when WebGL is unavailable, "the By sound lens still works (SVG, no WebGL)". `if (!webgl2 || failed)` returns the EmptyState for every lens. `SoundPlot` is not rendered, and `MarkLayer` is portalled into the map container and needs a map. On a browser without WebGL2, `?lens=sound` and the "By sound" toggle give "This browser cannot draw the map." and no plot. The toggle stays enabled and leads to this dead end.
**Fix:** Render `SoundPlot` and the sound marks without a map when `!webgl2`. That means a map-less mark host, because `MarkLayer` takes a `map`. If that is out of scope, hide the "By sound" toggle in that state and amend the spec.

### WR-04: The tablet and phone Peek line and the Filters button say "0 sites" while the contract loads or has failed

**File:** `dashboard-next/src/features/explore/ExploreWorkspace.tsx:250` and `:342`
**Issue:** `filtered?.length ?? 0` is passed as `shown`. While `useReferenceSites` is loading, or after a failure with no data, `filtered` is undefined. The sheet then reads "0 sites · Select a site or a cluster", and the Filters sheet primary button reads "Show 0 sites". The header count correctly stays blank in the same states. On a contract failure the Peek line states "0 sites" permanently, which is a false count.
**Fix:** Pass `shown={filtered?.length}` and let `PeekLine` render "Loading sites…" when undefined and "Sites could not be loaded." on error. Disable the Filters footer button, or label it "Show sites", until `filtered` exists.

### WR-05: The "Map tiles could not be loaded" line latches on one tile error and never clears

**File:** `dashboard-next/src/features/explore/AtlasStage.tsx:199`, `:374-379` and `:458-467`
**Issue:** `setTilesFailed(true)` runs on any basemap tile error (`event.tile !== undefined`, or the OSM host). Nothing sets it back. Scenario: OSM answers one tile with 429 or 5xx while panning. The bar "Map tiles could not be loaded. Sites are still shown." covers the top of the map for the rest of the session, although every other tile renders. Both the claim and the covered strip are wrong after recovery.
**Fix:** Clear the flag on a later successful load: `map.on('idle', ...)` when no source reports an error since, or `sourcedata` with `isSourceLoaded`. Alternatively count errors and show the line only when no tile has loaded since the last error.

### WR-06: Pressing Enter on a hexagon unmounts the focused button and focus falls to the page

**File:** `dashboard-next/src/features/explore/MarkLayer.tsx:923-957` (hexagons rendered only while `showHexes`), `dashboard-next/src/features/explore/AtlasStage.tsx:307-315`
**Issue:** Selecting a cluster requests `fit-bounds` with `maxZoom` 15. Every contract cluster fits at zoom 6 or more (`CLUSTER_MAX_ZOOM`), so `level` becomes `sites` and `showHexes` goes false. The hexagon `<button>` that holds focus is removed. `document.activeElement` becomes `body`. The mark-layer `onKeyDown` is attached to the layer, so Escape (clear), arrows and Home or End stop working until the person tabs back in. `grep` finds no focus restoration in the mark layer, and no keyboard e2e covers cluster selection.
**Fix:** When `showHexes` flips off while focus was inside the layer, focus the new tab stop. This is the selected cluster's first site mark, or `tabStopKey`. For example, in a layout effect keyed on `level`, if `layerRef.current.contains(document.activeElement)` was true just before, call `focusMark(tabStopKey)`. The "before" state can be recorded in `onFocusIn`.

### WR-07: Inspector sheet: "Open details" and Escape from Half destroy the focused control

**File:** `dashboard-next/src/features/explore/InspectorSheet.tsx:276-279`, `:302-308` and `:312-316`
**Issue:**
- The "Open details" button exists only while `snap === 'peek'`. Activating it with the keyboard calls `setSnap('half')`, which removes the button. Focus goes to `body`.
- Escape inside Half sets `peek` and unmounts the whole `InspectorPanel`. Focus on "Add to compare", "Clear selection" or any other inner control is destroyed the same way.
- The only restoration is `before === 'full'` (`:225`).
**Fix:** Extend the snap-change effect. When the previous snap was `half` or `peek` and `document.activeElement` is `body` or null, focus the handle button. For Peek to Half, move focus to the Inspector region or heading instead.
```ts
if (before !== 'peek' || snap !== 'full') {
  const active = document.activeElement;
  if (active === document.body || active === null) handleOf(rootRef.current)?.focus({ preventScroll: true });
}
```

### WR-08: Actions inside the Inspector swap the view and drop focus, except in Nearest sites

**File:** `dashboard-next/src/features/explore/InspectorPanel.tsx:53-65` (the view is keyed, so the old one unmounts), `dashboard-next/src/features/explore/views/SiteView.tsx:200` and `:331`, `dashboard-next/src/features/explore/views/ClusterView.tsx:111` and `:151`, `dashboard-next/src/features/explore/views/OverviewView.tsx:140`
**Issue:** Each of these actions changes the selection or the open dataset. The focused control sits in the view that is replaced: "Clear selection", "Back to {Place}", "Back to overview", a mini-table row Enter, and the dataset name button. Concrete case: Tab to "Clear selection" in the Site view and press Enter. The Overview replaces the Site view, the button is gone, and focus is on `body`. `NearestSites` alone restores focus (module-level `pendingFocusRank`), so the behaviour is inconsistent. The workspace comment "Selecting never moves focus" is not true when the control that holds focus is the thing removed.
**Fix:** In `InspectorPanel`, after a view change that the Inspector itself caused, focus the region or heading. For example, track `viewKey` in a layout effect and, if `document.activeElement === document.body`, call `headingEl.focus({ preventScroll: true })`. The heading already has an id (`headingId`) and needs `tabIndex={-1}`.

### WR-09: Removing the last compare chip leaves focus on the page, and the fallback is unreachable

**File:** `dashboard-next/src/features/explore/CompareChips.tsx:37-43`
**Issue:** The refocus effect reads `rootRef.current`. When `cmp` goes from one id to none, the component returns `null` (line 45) and the `<ul>` unmounts. React nulls the ref before passive effects, so `root` is `null`. The fallback `root?.closest('section')?.querySelector('button[aria-expanded]')` is therefore also unreachable. The effect clears `refocus` and nothing is focused. Scenario: add one recorded site to compare, Tab to its "Remove … from compare" button and press Enter. Focus is lost.
**Fix:** Do not depend on the removed list. Find the Bench section from a ref on a wrapper that stays mounted, or use `document.querySelector('[aria-label="Listening bench"] button[aria-expanded]')` in the `cmp.length === 0` branch.

### WR-10: The Bench clip keeps playing under the compare dialog, and the deck then plays on top of it

**File:** `dashboard-next/src/features/explore/CompareDialog.tsx:51-60`, `dashboard-next/src/features/explore/Bench.tsx:122-205`, `dashboard-next/src/features/ui/Dialog.tsx:219-251`
**Issue:** Each transport owns its own `AudioEngine` and `AudioContext` (`createAudioEngine`), and nothing coordinates them. Scenario:
1. Select `ind_H1` and press Play in the Bench.
2. Add `ind_H1` and `ind_D1` to compare and press "Compare ind_H1 and ind_D1".
3. The dialog opens as a modal. The Bench body stays mounted and playing behind it.
4. Press Play in the deck. Two recordings now sound at once, in a view whose purpose is fair comparison.

The spec only covers stop-on-selection-change, but nothing stops the Bench when another playback surface opens.
**Fix:** Pause the Bench while the compare dialog is open. For example, add `compareOpen` to the explore store, set it from `Dialog`'s `onOpenChange`, and have `BenchBody` pass `clips: []` while it is true. Or pause the Bench transport on open and announce it through `usePlaybackStopAnnouncer`.

### WR-11: "Fly to" buttons stay in the Table view and do nothing

**File:** `dashboard-next/src/features/explore/FilterRail.tsx:222-230`, `dashboard-next/src/features/explore/views/ClusterView.tsx:124-134`
**Issue:** Both gate only on `lens === 'place'`. `lens` defaults to `place` in the Table view, where `AtlasStage` is unmounted and nothing consumes `cameraRequest`. A late mount ignores it through `startSeq`. Open `/explore?view=table` and press the Locate button on a Place row. Nothing happens. Select a table row, then use "Back to {Place}" in the Inspector. The Cluster view shows "Fly to {Place}", which also does nothing. `AtlasHeader` already hides its camera controls when `view !== 'map'`, so these two are the inconsistent ones. The same dead control appears when the map failed to initialise (`AtlasStage.tsx:381`).
**Fix:** Read `useView()` in both places and render the control only when `view === 'map' && lens === 'place'`.

### WR-12: Repeating an action re-announces nothing, because the live-region text does not change

**File:** `dashboard-next/src/features/explore/store.ts:47-48`; affects `AtlasHeader.tsx:101-113`, `views/SiteView.tsx:132-144` and `ExploreWorkspace.tsx:83-99`
**Issue:** `announce` stores the string, and no code ever clears it (`grep` finds no reset). The comment in `store.ts` admits "the same text again does not re-announce it". Two real cases:
- "Copy link" pressed twice in a session: the second press sets the same "Link copied." and a screen reader says nothing, while the visible label does change.
- Select `ind_H1`, press Escape (no announcement is made), then select `ind_H1` again. The announcement is identical and silent.

**Fix:** Make each announcement a new value:
```ts
announce: (message) => set((s) => ({ announcement: message, announceSeq: s.announceSeq + 1 })),
```
Render the region with `key={announceSeq}`, or alternate a trailing no-break space. Clearing the text in a short timeout before setting it also works.

## Info

### IN-01: The Overview numeral reads "1 sites"

**File:** `dashboard-next/src/features/explore/views/OverviewView.tsx:115`
**Issue:** `<Stat value={filtered.length} label="sites" />` has a typed plural label. With filters that leave one site, for example Mombasa Coast with Restored (early), the Inspector reads "1 sites". Every other count uses `pluralSites`.
**Fix:** `label={filtered.length === 1 ? 'site' : 'sites'}`.

### IN-02: `useMediaQuery` is duplicated in Bench.tsx

**File:** `dashboard-next/src/features/explore/Bench.tsx:46-62`
**Issue:** It is a line-for-line copy of `use-media-query.ts:10-25`. Fixes (for example a `matchMedia` guard) would have to be made twice.
**Fix:** Import `useMediaQuery` from `./use-media-query` and keep only the two query constants in `Bench.tsx`.

### IN-03: The camera write guard matches any pathname that begins with `/explore`

**File:** `dashboard-next/src/features/explore/url-state.ts:292` and `:306`
**Issue:** `startsWith('/explore')` also accepts `/exploration` or `/explorer`. `ConditionalShell.tsx:17` is stricter and treats only `/explore` and `/explore/…` as the workspace. No such routes exist today, but the two checks disagree.
**Fix:** Use the same test: `path === '/explore' || path.startsWith('/explore/')`.

---

_Reviewed: 2026-12-16_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
