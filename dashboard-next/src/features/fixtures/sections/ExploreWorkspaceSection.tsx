'use client';

import { NuqsTestingAdapter } from 'nuqs/adapters/testing';
import type { ReactNode } from 'react';
import { useReferenceSites, type ContractSite } from '@/features/contract';
import { ExploreWorkspace } from '@/features/explore';
import { ErrorState, LoadingState, Skeleton } from '@/features/ui';
import { FixtureSection, type FixtureSectionMeta } from '../parts/FixtureSection';
import { StateCell } from '../parts/StateCell';

/**
 * Explore workspace (06-15, UI-SPEC "How alternatives are reviewed", kind 1: token directions): the real
 * ExploreWorkspace, in its embedded mode, mounted against the committed contract so the owner can flip the
 * direction switcher over it. /explore itself ships Atlas only (A-23); this section is the only place the
 * workspace is seen in Nocturne and Poster.
 *
 * Each cell is its own workspace with its own in-memory URL state: the explore layout's NuqsAdapter is not
 * mounted on /dev, and the testing adapter (`hasMemory`) keeps one query string per cell, so a cell never
 * writes the page address and the cells never see each other's selection. Because of that, the camera
 * (`writeCamera`) is a no-op here (it writes only under /explore): each cell opens on the camera its URL names
 * and stays put until moved by the visitor.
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
    'The real Explore workspace in five states: a selected site on the place lens, the sound lens, the site table, a selected place cluster, and the filter rail in its Sheet. Each cell is a live workspace with its own in-memory URL state; switch the direction and reduced-motion toggles above to review it.',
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

function PlaceSelectedCell() {
  return (
    <WithSites>
      {(sites) => {
        const site = selectedSite(sites);
        const camera = { lat: site.latitude, lng: site.longitude, z: PLACE_ZOOM };
        return (
          <Frame search={`?site=${site.site_id}&${cameraQuery(camera)}`}>
            <ExploreWorkspace embedded />
          </Frame>
        );
      }}
    </WithSites>
  );
}

export function ExploreWorkspaceSection() {
  return (
    <FixtureSection {...EXPLORE_WORKSPACE_META}>
      <StateCell primitive="explore-workspace" state="place-selected" span="full" note="A selected site on the place lens: the Atlas, the Inspector's site view and the Bench.">
        <PlaceSelectedCell />
      </StateCell>
    </FixtureSection>
  );
}
