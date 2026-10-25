'use client';

import { Link2, Maximize2, ZoomIn, ZoomOut } from 'lucide-react';
import { useQueryStates } from 'nuqs';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ContractSite } from '@/features/contract';
import { Button, ToggleGroup, ToggleGroupItem, Tooltip } from '@/features/ui';
import { CLUSTER_FIT_MAX_ZOOM, FIT_PADDING, SITE_FLY_ZOOM } from './geometry';
import { useExploreStore, type CameraRequest } from './store';
import { LENSES, exploreParsers, useExploreActions } from './url-state';
import { LINK_COPIED, LINK_COPY_FAILED, countLine } from './workspace-copy';

export type Lens = (typeof LENSES)[number];

const lensParsers = { lens: exploreParsers.lens };

/**
 * The Atlas lens (`place` or `sound`) on its own URL subscription, so a pan or a selection does not re-render
 * what only needs the lens. The header owns the toggle, so the hook lives here for the stage and the rail.
 */
export function useLens(): Lens {
  const [state] = useQueryStates(lensParsers);
  return state.lens;
}

/**
 * AtlasHeader (06-03, UI-SPEC "Atlas header"): the strip over the Atlas, 60 high, `ground` with a 1 px
 * `rule` below. It is a plain group of labelled controls, not a toolbar, so each control keeps its own
 * tab stop. It holds the result count, the camera controls of the place lens (06-05: Show all,
 * Zoom in, Zoom out, each a 44 by 44 icon button with a tooltip) and Copy link. Plan 06-11 adds the view
 * and lens toggles; the camera controls are for the place lens only.
 *
 * The count is computed from the contract's sites, never typed, and sits in a polite live region.
 * Copy link copies `location.href` (the URL is the whole view state), swaps its label to "Link copied"
 * for two seconds (a text swap, no motion) and announces the result through the workspace live region.
 */

export interface AtlasHeaderProps {
  /** Sites shown after the filters; undefined while the contract loads. */
  shown: number | undefined;
  /** Sites in the contract; undefined while the contract loads. */
  total: number | undefined;
  /** True while a filter is active (the count then reads "{k} of {n} sites"). */
  filtered?: boolean;
  /** The sites that pass the filters: what the Show all button fits. */
  sites?: readonly ContractSite[];
}

const COPIED_MS = 2000;

/** The name and the tooltip of the button that frames every filtered site. */
const SHOW_ALL_LABEL = 'Show all sites';

/** The camera request that frames every site given: one site is centred at the site zoom, several are fitted. */
function showAllRequest(sites: readonly ContractSite[]): CameraRequest {
  const [only] = sites;
  if (only !== undefined && sites.length === 1) {
    return { kind: 'center', center: [only.longitude, only.latitude], zoom: SITE_FLY_ZOOM };
  }
  const lngs = sites.map((site) => site.longitude);
  const lats = sites.map((site) => site.latitude);
  return {
    kind: 'fit-bounds',
    bounds: [
      [Math.min(...lngs), Math.min(...lats)],
      [Math.max(...lngs), Math.max(...lats)],
    ],
    padding: FIT_PADDING,
    maxZoom: CLUSTER_FIT_MAX_ZOOM,
  };
}

export function AtlasHeader({ shown, total, filtered = false, sites = [] }: AtlasHeaderProps) {
  const announce = useExploreStore((state) => state.announce);
  const requestCamera = useExploreStore((state) => state.requestCamera);
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lens = useLens();
  const { setLens } = useExploreActions();

  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );

  const copyLink = useCallback(async () => {
    try {
      // `navigator.clipboard` is absent outside a secure context; reading `.writeText` then throws, which lands below.
      await navigator.clipboard.writeText(window.location.href);
    } catch {
      announce(LINK_COPY_FAILED);
      return;
    }
    announce(LINK_COPIED);
    setCopied(true);
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), COPIED_MS);
  }, [announce]);

  return (
    <div className="border-rule bg-ground flex h-(--size-atlas-header) shrink-0 items-center justify-between gap-4 border-b px-5">
      <div className="flex items-center gap-5">
        <p aria-live="polite" data-count-line="" className="font-data text-body font-semibold">
          {shown !== undefined && total !== undefined ? countLine(shown, total, filtered) : ''}
        </p>
        {/* Lens (D-05): the URL's `lens` key changes first (a history push); the Atlas morphs when it has. */}
        <ToggleGroup
          aria-label="Layout"
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={[lens]}
          onSelectionChange={(keys) => {
            const next = LENSES.find((candidate) => keys.has(candidate));
            if (next !== undefined && next !== lens) setLens(next);
          }}
        >
          <ToggleGroupItem id="place">By place</ToggleGroupItem>
          <ToggleGroupItem id="sound">By sound</ToggleGroupItem>
        </ToggleGroup>
      </div>
      <div className="flex items-center gap-2">
        {lens === 'place' ? (
          // The camera controls are for the place lens only: absent (not disabled) in the sound lens, whose frame is fixed.
          <>
            <Tooltip content={SHOW_ALL_LABEL}>
              <Button
                variant="icon"
                aria-label={SHOW_ALL_LABEL}
                isDisabled={sites.length === 0}
                onPress={() => {
                  if (sites.length > 0) requestCamera(showAllRequest(sites));
                }}
              >
                <Maximize2 size={20} strokeWidth={1.5} aria-hidden="true" />
              </Button>
            </Tooltip>
            <Tooltip content="Zoom in">
              <Button variant="icon" aria-label="Zoom in" onPress={() => requestCamera({ kind: 'zoom-by', delta: 1 })}>
                <ZoomIn size={20} strokeWidth={1.5} aria-hidden="true" />
              </Button>
            </Tooltip>
            <Tooltip content="Zoom out">
              <Button variant="icon" aria-label="Zoom out" onPress={() => requestCamera({ kind: 'zoom-by', delta: -1 })}>
                <ZoomOut size={20} strokeWidth={1.5} aria-hidden="true" />
              </Button>
            </Tooltip>
          </>
        ) : null}
        <Button variant="quiet" onPress={() => void copyLink()}>
          <Link2 size={16} strokeWidth={1.5} aria-hidden="true" />
          {copied ? 'Link copied' : 'Copy link'}
        </Button>
      </div>
    </div>
  );
}
