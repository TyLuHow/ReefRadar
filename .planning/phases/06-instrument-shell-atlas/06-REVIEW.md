---
phase: 06-instrument-shell-atlas
reviewed: 2026-12-17T00:00:00Z
depth: standard
files_reviewed: 33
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
  - dashboard-next/tests/unit/explore-focus.test.ts
  - dashboard-next/tests/unit/explore-geometry.test.ts
findings:
  critical: 0
  warning: 1
  info: 5
  total: 6
  necessity: 0
status: issues_found
---

# Phase 6: Code Review Report

**Reviewed:** 2026-12-17
**Depth:** standard
**Files Reviewed:** 33
**Status:** issues_found

## Summary

Round 2. I checked the three fixes from the previous review (commits 4817627, 70fe1e4, c56ee54, `git diff 1251e4b HEAD`), then read the listed source files as a whole. I did not run Playwright (as instructed). I ran vitest on `explore-fixes`, `explore-focus`, `explore-geometry`, `explore-bench`, `explore-url`, `data-table` and `contract-client` (187 tests, all pass) and `tsc --noEmit` (clean).

**Previous WR-01 (fit padding on short maps): fixed correctly.** `fitPadding` now caps the bottom padding at `max(pad, height - pad - MIN_FIT_ROOM)`, so at least 48 px stay between the paddings for any map 144 px or taller. For a shorter map the room is positive but smaller (height 100 leaves 4 px), which MapLibre still accepts. `applyCameraRequest` passes `map.getContainer().clientHeight`. The two other `fitPadding()` callers (the initial view at AtlasStage.tsx:76 and the URL-to-map refit at :301) pass no inset and no height, and the default `Infinity` height leaves their result unchanged. The unit test covers heights 100 to 390 with the inset at 60 percent, which is exactly the case that failed. Nothing new introduced.

**Previous WR-02 (label chip on restored focus after a pointer press): the source fix is correct, but its e2e test cannot fail for the bug (WR-01 below).** `showsChipOnFocus(lastPointerType, holdCamera)` gives the right answers for the three input kinds. `holdCamera` is true only inside the restore effect. A keyboard Enter still shows the chip, because `onKeyDown` sets `lastPointerType` to `'keyboard'`. The new `else` branch in `onFocusIn` clears a stale `source: 'focus'` chip and never touches a hover chip. No new defect in the source.

**Previous WR-03 (vacuous unit test): fixed correctly.** The test now asserts the fixture holds the site, asserts the status basis, and asserts that no `<p>` carries "Not recorded". The tag filter is right: `SiteView` renders the label line as a `<p>` (SiteView.tsx:230), while `NotRecorded` is a `<span>`.

Whole-file read: no security issues (every external href passes `safeHttpsUrl` or `doiUrl`, cell text is React text, URL-echoed ids go through `echoValue`, nothing writes HTML), no data-loss paths, hook order is safe in `AtlasStage`, `Bench`, `InspectorSheet` and `SoundPlot`. The focus keeper, the roving tab stop, the camera-request sequencing and the URL sanitiser trace correctly.

One Warning (the new e2e test proves nothing) and five Info items. IN-01 to IN-04 from the previous review are unchanged and still apply; IN-05 is new.

No structural (fallow) findings were supplied. No necessity findings.

## Warnings

### WR-01: The new e2e test for "no chip after a mouse click on a hexagon" passes whether or not the bug is present

**File:** `dashboard-next/tests/e2e/explore-fixes.spec.ts:166-177`
**Issue:** The test asserts, right after the first site mark becomes visible, that no `[data-label-chip][data-visible]` mentions that site. But `LabelChip` is drawn with `visible={chipLabel !== '' && !moving}` (MarkLayer.tsx:1073), and `moving` is true from `movestart` to `moveend`. The click starts a fit-bounds flight (600 ms, because the `e2e` project does not emulate reduced motion, so `--duration-atlas-fly` is 600ms per `tokens.css:292`). The hexagon is replaced by site marks when the zoom crosses 6, which happens in the middle of that flight, so the site button becomes visible while `moving` is still true and no chip can carry `data-visible` at that moment. The chip the old code created would only turn visible at `moveend`, after the assertion has already passed. `toHaveCount(0)` is also checked once, with no wait, so it cannot catch a chip that appears later. I could not run the browser here, so this is from reading the code, not from observing a green run with the fix reverted. It is the only regression test for the pointer path of the previous WR-02, and the unit test covers only the pure `showsChipOnFocus` function, not the wiring (`lastPointerType` and `holdCamera` passed into it).
**Fix:** Wait for the camera to stop, then assert, and check that the chip would be visible otherwise, for example:
```ts
await expect(page.locator(`[data-mark-layer] button[data-site-id="${first}"]`)).toBeVisible();
await expect
  .poll(() => page.evaluate(() => (window as unknown as { __exploreMap?: { isMoving(): boolean } }).__exploreMap?.isMoving()))
  .toBe(false);
await expect(page.locator('[data-label-chip][data-visible]')).toHaveCount(0);
```
Confirm once by temporarily restoring the old `if (lastPointerType.current !== 'touch') showChip(key, 'focus')` line that the test then fails.

## Info

### IN-01: The tiles-failed line clears as soon as any basemap tile loads, so a partial failure can flicker

**File:** `dashboard-next/src/features/explore/AtlasStage.tsx:403-406`
**Issue:** `onSourceData` sets `tilesFailed` to false on every basemap `sourcedata` event that carries a tile. In a partial outage (a rate-limited tile host failing some of the tiles in view) errors and loads interleave, so the line toggles with each event and ends up on or off depending on which tile settled last, even though part of the basemap is still missing. The fix is right for "tiles are back" but does not track "none are missing". (Unchanged since the previous review.)
**Fix:** Count outstanding failures (add on a basemap error, subtract on the matching tile load by tile id), or clear only on `event.isSourceLoaded === true` for the basemap source.

### IN-02: A map that failed after it had loaded stays in `map` state

**File:** `dashboard-next/src/features/explore/AtlasStage.tsx:215, 296-317, 320-326`
**Issue:** When a fatal error sets `failed`, the `<Map>` unmounts and react-map-gl removes the instance, but `map` still holds it. `markHost` correctly switches to the plot host, but the URL-to-map effect and the camera-request effect still guard on `map !== null` and would call `jumpTo`, `fitBounds` or `easeTo` on a removed map (for example a Back that changes the URL camera, or a "Fly to" press in the place lens, where the stage shows the unavailable state). I could not show that this throws, so it is Info. (Unchanged since the previous review.)
**Fix:** Clear it when the map is declared unusable: `if (failed) setMap(null)` in the error handler, or treat `mapUnavailable` as "no map" in those effects (`if (map === null || mapUnavailable) return;`).

### IN-03: The compact table header relies on the internal markup of `Column`

**File:** `dashboard-next/src/features/instrument/DataTable.tsx:114`
**Issue:** `COMPACT_HEADER = 'px-2! [&_span[aria-hidden]]:-me-2'` reaches the sort-arrow wrapper through the selector `span[aria-hidden]` and overrides padding with important modifiers (`px-2!`, and `wrap-break-word!` on cells at line 305). Any other `aria-hidden` span in a column label would pick up the negative margin, and a change to `Column`'s markup would silently break the arrow offset. The unit test only checks the cell class, not the header. (Unchanged.)
**Fix:** Give `Column` a `density` prop (or a `data-sort-icon` attribute on its arrow span) and style that directly, so the override does not depend on markup or on `!`.

### IN-04: The consolidated compare notice says "no recording" for ids the contract does not know

**File:** `dashboard-next/src/features/explore/url-state.ts:466-479`
**Issue:** The loop drops an id when either `!siteIds.has(id)` or `!ctx.recorded.has(id)`, and one notice, "Removed X from compare: no recording.", covers both. An id that is not a contract site at all (a mistyped or stale link, the usual way unrecorded ids arrive) is told to the visitor as a site without a recording, which is not what happened. (Unchanged.)
**Fix:** Split the lists (`unknown` and `unrecorded`) and word them separately, for example "Removed X from compare: no such site." and "Removed X from compare: no recording.", keeping one notice per kind.

### IN-05: `FilterRail` carries its own copy of the location-only mark

**File:** `dashboard-next/src/features/explore/FilterRail.tsx:58-65`
**Issue:** `FilterRail` defines a local `LocationOnlyMark` (20 px circle, dashed ink stroke, ground fill) while `LocationOnlyMark.tsx` in the same folder is the shared component of that encoding (16 px, same circle and dash, plus `data-dashed-mark`). `TableView` and `ClusterView` import the shared one. The two can drift, for instance if the dash pattern changes in one place, and the rail's copy would then disagree with the mark on the map and in the lists.
**Fix:** Give the shared component a `size` prop (default 16) and import it in `FilterRail` with `size={20}`; delete the local function. Keep `data-dashed-mark` off the rail's use if a test counts it.

---

_Reviewed: 2026-12-17_
_Reviewer: Claude (gsd-code-reviewer)_
_Depth: standard_
