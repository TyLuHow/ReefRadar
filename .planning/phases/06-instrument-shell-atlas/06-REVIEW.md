---
phase: 06-instrument-shell-atlas
reviewed: 2026-12-17T00:00:00Z
depth: standard
files_reviewed: 31
files_reviewed_list:
  - dashboard-next/package.json
  - dashboard-next/src/features/explore/AtlasStage.tsx
  - dashboard-next/src/features/explore/Bench.tsx
  - dashboard-next/src/features/explore/CompareChips.tsx
  - dashboard-next/src/features/explore/CompareDialog.tsx
  - dashboard-next/src/features/explore/ExploreWorkspace.tsx
  - dashboard-next/src/features/explore/FilterRail.tsx
  - dashboard-next/src/features/explore/InspectorPanel.tsx
  - dashboard-next/src/features/explore/InspectorSheet.tsx
  - dashboard-next/src/features/explore/LocationOnlyMark.tsx
  - dashboard-next/src/features/explore/MarkLayer.tsx
  - dashboard-next/src/features/explore/SoundPlot.tsx
  - dashboard-next/src/features/explore/TableView.tsx
  - dashboard-next/src/features/explore/focus.ts
  - dashboard-next/src/features/explore/geometry.ts
  - dashboard-next/src/features/explore/store.ts
  - dashboard-next/src/features/explore/url-state.ts
  - dashboard-next/src/features/explore/views/ClusterView.tsx
  - dashboard-next/src/features/explore/views/NearestSites.tsx
  - dashboard-next/src/features/explore/views/OverviewView.tsx
  - dashboard-next/src/features/explore/views/SiteView.tsx
  - dashboard-next/src/features/explore/workspace-copy.ts
  - dashboard-next/src/features/instrument/DataTable.tsx
  - dashboard-next/tests/e2e/explore-bench.spec.ts
  - dashboard-next/tests/e2e/explore-fixes.spec.ts
  - dashboard-next/tests/e2e/support/fixtures.ts
  - dashboard-next/tests/unit/contract-client.test.ts
  - dashboard-next/tests/unit/data-table.test.tsx
  - dashboard-next/tests/unit/explore-bench.test.tsx
  - dashboard-next/tests/unit/explore-fixes.test.tsx
  - dashboard-next/tests/unit/explore-url.test.ts
findings:
  critical: 0
  warning: 3
  info: 4
  total: 7
  necessity: 0
status: issues_found
---

# Phase 6: Code Review Report

**Reviewed:** 2026-12-17
**Depth:** standard
**Files Reviewed:** 31
**Status:** issues_found

## Summary

Reviewed the changes since 4eaa9d8 (the earlier review's fixes, the compare-window source line, compare chips, URL handling of unrecorded compare ids, tray-clipped marks, the nearest-sites focus ring, map note padding, the sound-tray loading fix, and the nuqs 2.10.1 to 2.10.3 bump). I read each changed file in full where the diff touched logic. I did not run the Playwright suite (as instructed) and did not run vitest.

No security issues and no data-loss paths were found. The new code never injects HTML (cell content is React text, `DatasetName` only adds `<wbr>`), and URL-echoed ids still go through `echoValue`. The nuqs pin is consistent between `package.json`, `package-lock.json` and `node_modules` (2.10.3). Hook order is safe in `AtlasStage`: all hooks run before the `mapUnavailable` early return. The focus keeper, the keyed live region, the compare pause in `BenchBody` and the URL notice consolidation all trace correctly.

The findings are one real behaviour defect (a camera fit that silently does nothing on short maps), one pointer-user side effect of the new focus restore in `MarkLayer`, and one test that cannot fail. The rest are Info.

No structural (fallow) findings were supplied. No necessity findings.

## Warnings

### WR-01: The new bottom padding can make a fit impossible on a short map, and MapLibre then ignores the fit

**File:** `dashboard-next/src/features/explore/geometry.ts:27-28` (used at `dashboard-next/src/features/explore/AtlasStage.tsx:76, 155-159, 301`)
**Issue:** `fitPadding` now always adds `OFFSET_NOTE_ROOM` (24 px) to the bottom padding, on top of the Half-sheet inset. `sheetInsetPx` (AtlasStage.tsx:136-140) caps the inset at 60 percent of the map height, and its comment says this "keeps some room above the sheet". With the new padding the vertical room left is `h - 48 - (48 + 24 + 0.6h) = 0.4h - 72`. That is zero or negative for any map shorter than 180 px, and a fit with a Half sheet fails to fit at all once `h` is 300 px or less. A phone in landscape with the Inspector at Half is in this range (about 230 px of map under the header). MapLibre's `cameraForBounds` then warns "Map cannot fit within canvas with the given bounds, padding, and/or offset" and returns undefined, and `fitBounds` returns without moving (checked in `node_modules/maplibre-gl/dist/maplibre-gl-dev.mjs`: `_fitInternal` returns early when the camera is falsy, and `cameraBoundsWarning` is the `warnOnce` at line 12049). The visible result is that selecting a hexagon or pressing "Fly to {Place}" selects the cluster but the camera does not move. The initial-view fit (`initialViewOf`) has no inset, so it needs a map above 120 px and is not affected.
**Fix:** Cap the total bottom padding rather than only the inset, so the fit always keeps usable room, for example in `fitPadding`:
```ts
export function fitPadding(pad: number = FIT_PADDING, inset = 0, height = Infinity) {
  const bottom = Math.min(pad + OFFSET_NOTE_ROOM + inset, Math.max(pad, height - 2 * pad - 48));
  return { top: pad, left: pad, right: pad, bottom };
}
```
and pass `map.getContainer().clientHeight` from `applyCameraRequest`. Alternatively lower the `sheetInsetPx` cap to something like `0.6h - 72`, and add a short-viewport case (for example 844x390 with the sheet at Half) to `explore-fixes.spec.ts`.

### WR-02: Restoring focus after a hexagon is clicked with a mouse also pops the label chip of the first site

**File:** `dashboard-next/src/features/explore/MarkLayer.tsx:749-763` (with `onFocusIn`, line 903)
**Issue:** The new layout effect that re-focuses a mark after the focused one is removed does not distinguish keyboard from pointer. In Chromium a mouse click focuses the hexagon button, so `focusedKey` is set (via `onFocusIn`). The click selects the cluster and the camera crosses the sites level, which removes the hexagon. The effect then focuses the first site mark of that place. `onFocusIn` runs for that programmatic focus and, because `lastPointerType` is `'mouse'` (only `'touch'` is excluded), calls `showChip(key, 'focus')`. A mouse user therefore gets a label chip for a site they never pointed at, and it stays until blur (`source: 'focus'` chips are only cleared in `onBlur`). `holdCamera` correctly prevents a camera move, but nothing prevents the chip. The e2e test added for this ("Enter on a hexagon moves focus to the first site...") only covers the keyboard path, so the pointer path is untested. I could not run a browser here, so the chip popping up in practice is inferred from the code path, not observed.
**Fix:** Only restore focus (or only show the chip) when the removal came from the keyboard, for example by recording `lastPointerType.current` at the moment `focusedKey` is set and skipping the restore when it was `'mouse'` or `'pen'`, or by skipping `showChip` while `holdCamera.current` is true:
```ts
if (lastPointerType.current !== 'touch' && !holdCamera.current) showChip(key, 'focus');
```
Add a pointer case to the e2e spec (click the hexagon, expect no `[data-chip]`).

### WR-03: A new unit test passes vacuously and does not assert what its title says

**File:** `dashboard-next/tests/unit/explore-fixes.test.tsx:92-97`
**Issue:** "an unknown-status site without a label does not claim a label is missing" returns early when the fixture holds no such site (`if (bare === undefined) return;`), so it reports green while testing nothing. When such a site does exist it only asserts that `status_basis` is present. It never asserts the title's claim, namely that the "not recorded" text (`NOT_RECORDED`) is absent. A regression back to the old `label_original ?? NOT_RECORDED` branch for unknown sites would pass.
**Fix:** Replace the early return with an explicit expectation (or `it.skipIf`/`expect(bare).toBeDefined()` if the fixture is meant to guarantee one), and add the negative assertion:
```ts
expect(bare, 'the contract fixture has an unlabelled unknown site').toBeDefined();
show(<SiteView site={bare!} sites={SITES} />);
expect(screen.getByText(bare!.status_basis!)).toBeInTheDocument();
expect(screen.queryByText(NOT_RECORDED)).toBeNull();
```

## Info

### IN-01: The tiles-failed line clears as soon as any basemap tile loads, so a partial failure can flicker

**File:** `dashboard-next/src/features/explore/AtlasStage.tsx:403-406`
**Issue:** `onSourceData` sets `tilesFailed` to false on every basemap `sourcedata` event that carries a tile. In a partial outage (for example a rate-limited tile host that fails some of the roughly dozen tiles in view) errors and loads interleave. The state then toggles with each event, and the line ends up on or off depending on which tile settled last, even though part of the basemap is still missing. The fix is correct for "tiles are back", but it does not track "none are missing".
**Fix:** Count outstanding failures (add on a basemap error, subtract on the matching tile load by tile id), or clear only on `event.isSourceLoaded === true` for the basemap source.

### IN-02: A map that failed after it had loaded stays in `map` state

**File:** `dashboard-next/src/features/explore/AtlasStage.tsx:215, 296-317, 320-326`
**Issue:** When a fatal error sets `failed`, the `<Map>` unmounts and react-map-gl removes the instance, but `map` still holds it. `markHost` correctly switches to the plot host, but the URL-to-map and camera-request effects still guard on `map !== null` and would call `jumpTo`/`fitBounds`/`easeTo` on a removed map (for example a Back that changes the URL camera, or a "Fly to" press in the place lens, where the stage shows the unavailable state). I could not show that this throws, so it is Info. The condition predates this change, but the new sound-lens fallback keeps the stage mounted longer in this state.
**Fix:** Clear it when the map is declared unusable: `if (failed) setMap(null)` in the error handler, or treat `mapUnavailable` as "no map" in those effects (`if (map === null || mapUnavailable) return;`).

### IN-03: The compact table header relies on the internal markup of `Column`

**File:** `dashboard-next/src/features/instrument/DataTable.tsx:114`
**Issue:** `COMPACT_HEADER = 'px-2! [&_span[aria-hidden]]:-me-2'` reaches the sort-arrow wrapper through the selector `span[aria-hidden]` and overrides padding with important modifiers (`px-2!`, and `wrap-break-word!` on cells). Any other `aria-hidden` span in a column label would pick up the negative margin, and a change to `Column`'s markup would silently break the arrow offset. The unit test only checks the cell class, not the header.
**Fix:** Give `Column` a `density` prop (or a `data-sort-icon` attribute on its arrow span) and style that directly, so the override does not depend on markup or on `!`.

### IN-04: The consolidated compare notice says "no recording" for ids the contract does not know

**File:** `dashboard-next/src/features/explore/url-state.ts:466-479`
**Issue:** The loop drops an id when either `!siteIds.has(id)` or `!ctx.recorded.has(id)`, and one notice, "Removed X from compare: no recording.", covers both. An id that is not a contract site at all (a mistyped or stale link, which is the usual way unrecorded ids arrive) is told to the visitor as a site without a recording, which is not what happened. The wording predates the consolidation, but the single combined notice now also hides which of the two reasons applied.
**Fix:** Split the lists (`unknown` and `unrecorded`) and word them separately, for example "Removed X from compare: no such site." and "Removed X from compare: no recording.", keeping one notice per kind.

---

_Reviewed: 2026-12-17_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
