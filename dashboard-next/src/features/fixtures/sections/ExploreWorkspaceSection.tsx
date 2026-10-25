'use client';

import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import { useMemo, type ReactNode } from 'react';
import { useReferenceSites, type ContractSite } from '@/features/contract';
import { ExploreWorkspace } from '@/features/explore';
import { filterSites } from '@/features/explore/derive';
import { FilterRail } from '@/features/explore/FilterRail';
import { clusterSlug } from '@/features/explore/ids';
import { recordedSiteIds } from '@/features/explore/recordings';
import { useFilters } from '@/features/explore/url-state';
import { showSitesButton } from '@/features/explore/workspace-copy';
import { Button, ErrorState, LoadingState, SheetSurface, Skeleton } from '@/features/ui';
import { FixtureSection, type FixtureSectionMeta } from '../parts/FixtureSection';
import { StateCell } from '../parts/StateCell';

/**
 * Explore workspace (06-15, UI-SPEC "How alternatives are reviewed", kind 1: token directions): the real
 * ExploreWorkspace, in its embedded mode, mounted against the committed contract so the owner can flip the
 * direction switcher over it. /explore itself ships Atlas only (A-23); this section is the only place the
 * workspace is seen in Nocturne and Poster.
 *
 * Each cell is its own workspace that opens on its own in-memory URL state: the explore layout's NuqsAdapter is
 * not mounted on /dev, and the testing adapter (`hasMemory`) keeps one query string per cell, so a cell never
 * writes the page address. The camera (`writeCamera`) is a no-op here (it writes only under /explore): each cell
 * opens on the camera its URL names.
 *
 * Known limit of nuqs: a write to a key is emitted to every hook of that key on the page, whatever its adapter
 * (its emitter is a global). So the cells open independent, and stay independent as long as nobody writes (the
 * embedded workspace writes nothing on load: see `UrlCleanup`), but a selection, lens or view change made in one
 * cell is followed by the others until the page is reloaded. The section says so in its contract text. A true
 * per-cell isolation needs nuqs `urlKeys` threaded through the eleven `useQueryStates` call sites of the explore
 * feature; it is left out of this plan on purpose (no production URL behaviour changes for a review aid).
 *
 * Nothing in a cell is typed: the selected site, its camera and the cluster fit are computed from the
 * contract sites at render time.
 */

export const EXPLORE_WORKSPACE_META: FixtureSectionMeta = {
  slug: 'explore-workspace',
  group: 'Composition',
  kind: 'Explore',
  title: 'Explore workspace',
  contract:
    'The real Explore workspace in five states: a selected site on the place lens, the sound lens, the site table, a selected place cluster, and the filter rail in its Sheet. Each cell is a live workspace that opens on its own in-memory URL state; switch the direction and reduced-motion toggles above to review it. The library that reads the URL shares a change of a key (a selection, a lens, a view) with every workspace on the page, so after you use one cell the others follow it; reload to return each to its own state.',
  data: 'contracts/bucket/v1 (sites.json, projection.json, manifest) through the contract hooks (useReferenceSites, useProjection); the committed excerpts of data/audio-manifest.json for the Bench and the Inspector; src/data/citations.json (attribution). The selected site, the cluster and both cameras are computed from the contract sites.',
};

/** The site every cell that selects one opens on. */
const SELECTED_SITE_ID = 'ind_H1';
/** Every cell's frame: tall enough for the Atlas, the Bench and the Inspector to show at once. */
const FRAME_HEIGHT_CLASS = 'h-[900px]';
/** A nominal Atlas size (px) for fitting a cluster: the Atlas is about this wide at 1440 px with the rail and the Inspector docked. */
const NOMINAL_ATLAS = { width: 480, height: 700, padding: 48 } as const;
const MAX_FIT_ZOOM = 15;
const PLACE_ZOOM = 9;

interface UrlCamera {
  lat: number;
  lng: number;
  z: number;
}

/** Web Mercator y (radians, up is positive) of a latitude. */
function mercatorY(lat: number): number {
  const radians = (lat * Math.PI) / 180;
  return Math.log(Math.tan(Math.PI / 4 + radians / 2));
}

/**
 * The camera that fits the sites in the nominal Atlas: centred on the middle of their bounds (in Mercator
 * space for the latitude) at the largest zoom, to a hundredth, that keeps every site inside the padding.
 */
export function fitCamera(sites: readonly ContractSite[]): UrlCamera {
  const lats = sites.map((site) => site.latitude);
  const lngs = sites.map((site) => site.longitude);
  const [minLat, maxLat] = [Math.min(...lats), Math.max(...lats)];
  const [minLng, maxLng] = [Math.min(...lngs), Math.max(...lngs)];
  const spanLng = Math.max(maxLng - minLng, 1e-6);
  const spanY = Math.max(mercatorY(maxLat) - mercatorY(minLat), 1e-9);
  const usableWidth = NOMINAL_ATLAS.width - 2 * NOMINAL_ATLAS.padding;
  const usableHeight = NOMINAL_ATLAS.height - 2 * NOMINAL_ATLAS.padding;
  // A tile is 512 px at zoom 0, so the world is 512 * 2^z px wide (360 degrees) and tall (2 pi of Mercator y).
  const zoomForWidth = Math.log2((usableWidth * 360) / (512 * spanLng));
  const zoomForHeight = Math.log2((usableHeight * 2 * Math.PI) / (512 * spanY));
  const zoom = Math.min(MAX_FIT_ZOOM, zoomForWidth, zoomForHeight);
  const centreY = (mercatorY(maxLat) + mercatorY(minLat)) / 2;
  const lat = (Math.atan(Math.sinh(centreY)) * 180) / Math.PI;
  return { lat, lng: (minLng + maxLng) / 2, z: Math.floor(zoom * 100) / 100 };
}

/** The camera as the query string writes it (lat and lng to three decimals, z to two). */
function cameraQuery(camera: UrlCamera): string {
  return `lat=${camera.lat.toFixed(3)}&lng=${camera.lng.toFixed(3)}&z=${camera.z.toFixed(2)}`;
}

/** One workspace in a frame, with its own in-memory URL state. `children` is what the frame holds. */
function Frame({ search, children }: { search: string; children: ReactNode }) {
  return (
    <div className={`relative overflow-hidden border border-rule ${FRAME_HEIGHT_CLASS}`}>
      <NuqsTestingAdapter searchParams={search} hasMemory>
        {children}
      </NuqsTestingAdapter>
    </div>
  );
}

/** Loading and error states for a cell that needs the contract's sites before it can say what to open. */
function WithSites({ children }: { children: (sites: readonly ContractSite[]) => ReactNode }) {
  const sites = useReferenceSites();
  if (sites.error !== null && sites.error !== undefined) {
    return (
      <ErrorState
        announce="status"
        title="The contract could not be loaded."
        body="Try again, or reload the page."
        onRetry={() => {
          void sites.refetch();
        }}
      />
    );
  }
  if (sites.data === undefined) {
    return (
      <LoadingState label="Loading the workspace…">
        <Skeleton on="ground" className="h-96 w-full" />
      </LoadingState>
    );
  }
  return <>{children(sites.data)}</>;
}

/** The cell's site: the fixed id when the contract has it, otherwise the first site (so a contract change never blanks the cell). */
function selectedSite(sites: readonly ContractSite[]): ContractSite {
  return sites.find((site) => site.site_id === SELECTED_SITE_ID) ?? sites[0]!;
}

/** A workspace whose URL is computed from the contract sites once they have loaded. */
function WorkspaceCell({ search }: { search: (sites: readonly ContractSite[]) => string }) {
  return (
    <WithSites>
      {(sites) => (
        <Frame search={search(sites)}>
          <ExploreWorkspace embedded />
        </Frame>
      )}
    </WithSites>
  );
}

/** A selected site on the place lens, with the camera centred on it. */
function placeSelectedSearch(sites: readonly ContractSite[]): string {
  const site = selectedSite(sites);
  return `?site=${site.site_id}&${cameraQuery({ lat: site.latitude, lng: site.longitude, z: PLACE_ZOOM })}`;
}

/** The sound lens (a fixed frame, no basemap, no camera) with the same site selected. */
function soundSearch(sites: readonly ContractSite[]): string {
  return `?lens=sound&site=${selectedSite(sites).site_id}`;
}

/** The site table with the same site selected. */
function tableSearch(sites: readonly ContractSite[]): string {
  return `?view=table&site=${selectedSite(sites).site_id}`;
}

/** The selected site's place cluster, with the camera fitted to its members. */
function clusterSearch(sites: readonly ContractSite[]): string {
  const slug = clusterSlug(selectedSite(sites).region);
  const members = sites.filter((site) => clusterSlug(site.region) === slug);
  return `?cluster=${slug}&${cameraQuery(fitCamera(members))}`;
}

/** The filter rail as the Filters sheet shows it, with the Healthy status chosen. */
function FiltersSheet() {
  const sites = useReferenceSites();
  const filters = useFilters();
  const list = sites.data;
  const filtered = useMemo(() => (list === undefined ? [] : filterSites(list, filters, recordedSiteIds())), [list, filters]);
  return (
    <SheetSurface side="right" title="Filters" className="h-[720px]">
      <FilterRail variant="sheet" sites={list} filtered={filtered} filters={filters} />
      {/* The workspace's Sheet closes from a footer that sticks to the end of the scroll; drawn here for review. */}
      <div className="bg-ground border-rule sticky bottom-0 -mx-6 mt-4 -mb-4 border-t px-6 py-3">
        <Button variant="primary" className="w-full">
          {showSitesButton(filtered.length)}
        </Button>
      </div>
    </SheetSurface>
  );
}

function FiltersCell() {
  return (
    <NuqsTestingAdapter searchParams="?status=healthy" hasMemory>
      <FiltersSheet />
    </NuqsTestingAdapter>
  );
}

export function ExploreWorkspaceSection() {
  return (
    <FixtureSection {...EXPLORE_WORKSPACE_META}>
      <StateCell primitive="explore-workspace" state="place-selected" span="full" note="A selected site on the place lens: the Atlas, the Inspector's site view and the Bench.">
        <WorkspaceCell search={placeSelectedSearch} />
      </StateCell>
      <StateCell primitive="explore-workspace" state="sound" span="full" note="The sound lens: sites placed by their sound, with the method line and the same selection.">
        <WorkspaceCell search={soundSearch} />
      </StateCell>
      <StateCell primitive="explore-workspace" state="table" span="full" note="The site table: the same filtered sites and selection as the Atlas.">
        <WorkspaceCell search={tableSearch} />
      </StateCell>
      <StateCell primitive="explore-workspace" state="cluster" span="full" note="A selected place cluster: its Inspector view, with the Atlas fitted to its sites.">
        <WorkspaceCell search={clusterSearch} />
      </StateCell>
      <StateCell primitive="explore-workspace" state="filters" note="The filter rail inside the Filters sheet (below 1280 px the workspace opens it from the Filters button), with Healthy chosen.">
        <FiltersCell />
      </StateCell>
    </FixtureSection>
  );
}
