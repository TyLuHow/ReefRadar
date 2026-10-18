'use client';

import clsx from 'clsx';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { useCallback, useLayoutEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { ContractSite } from '@/features/contract';
import { STATUS_FILL_CLASS, STATUS_LABELS, STATUS_PATH, type HabitatStatus } from '@/features/ui';

/**
 * MarkLayer (06-01, UI-SPEC "Atlas: place lens", RESEARCH Pattern 2): every site is a real `<button>`
 * in a DOM overlay. MapLibre draws the basemap and the camera only.
 *
 * - The layer is portalled into `map.getCanvasContainer()` (as MapLibre's own Marker is), so wheel and
 *   drag that start on a mark bubble to MapLibre's handlers. The layer itself is `pointer-events: none`
 *   and only the buttons take pointer events.
 * - Positions are written imperatively: `transform` from `map.project()` on mount and on every `move`,
 *   through a refs map. It is never in JSX (React would overwrite it on re-render) and never React state
 *   per frame.
 * - Acoustic reference: status fill, 1 px ink outline and a ground casing. Location only: ground fill and
 *   a dashed 2 px stroke in the status colour, so a location-only site differs from an acoustic one by
 *   its dash and from `unknown` by nothing but the dash (never by colour). A mark's colour is its own
 *   contract status and nothing else.
 * - The selected mark grows to 24 and carries a 3 px accent ring of 44 px diameter, a child of the button.
 * - Hit area 44 by 44 through an `::after` expansion of the 24 px box. Selecting never moves focus.
 */

/** Stroke colour of a location-only mark: literal classes so Tailwind's scanner sees them. */
const STROKE_CLASS: Record<HabitatStatus, string> = {
  degraded: 'stroke-hab-degraded',
  restored_early: 'stroke-hab-restored-early',
  restored_mid: 'stroke-hab-restored-mid',
  healthy: 'stroke-hab-healthy',
  unknown: 'stroke-hab-unknown',
};

/** Movement (px) between pointer down and click above which the click is the end of a drag, not a selection. */
const DRAG_TOLERANCE_PX = 5;

/** Code-point order, so the first mark is stable across locales. */
function byId(a: ContractSite, b: ContractSite): number {
  return a.site_id < b.site_id ? -1 : a.site_id > b.site_id ? 1 : 0;
}

/** "{site_id}, {Status word}, {Dataset}" plus ", location only" for a location-only site. */
export function markName(site: ContractSite): string {
  const base = `${site.site_id}, ${STATUS_LABELS[site.status]}, ${site.dataset_name}`;
  return site.reference_role === 'location_only' ? `${base}, location only` : base;
}

function MarkGlyph({ site, size }: { site: ContractSite; size: 20 | 24 }) {
  const status = site.status;
  const path = STATUS_PATH[status];
  const locationOnly = site.reference_role === 'location_only';
  const unknown = status === 'unknown';
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" focusable="false" className="overflow-visible">
      {/* The casing: a ground-coloured stroke under the mark so it reads on any tile. */}
      <path d={path} fill="none" className="stroke-ground" strokeWidth={4} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      {locationOnly ? (
        <path
          d={path}
          className={clsx('fill-ground', STROKE_CLASS[status])}
          strokeWidth={2}
          strokeDasharray="3 2"
          vectorEffect="non-scaling-stroke"
        />
      ) : unknown ? (
        <path
          d={path}
          className={clsx('fill-mark-fill-unknown', STROKE_CLASS[status])}
          strokeWidth={2.5}
          vectorEffect="non-scaling-stroke"
        />
      ) : (
        <path d={path} className={clsx(STATUS_FILL_CLASS[status], 'stroke-mark-outline')} strokeWidth={1} vectorEffect="non-scaling-stroke" />
      )}
    </svg>
  );
}

export interface MarkLayerProps {
  map: MapLibreMap;
  sites: readonly ContractSite[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

export function MarkLayer({ map, sites, selectedId, onSelect }: MarkLayerProps) {
  const ordered = useMemo(() => [...sites].sort(byId), [sites]);
  const elements = useRef(new Map<string, HTMLButtonElement>());
  const downAt = useRef<{ x: number; y: number } | null>(null);

  const place = useCallback(() => {
    for (const site of ordered) {
      const element = elements.current.get(site.site_id);
      if (element === undefined) continue;
      const { x, y } = map.project([site.longitude, site.latitude]);
      // The button is a 24 px box: its centre is the true position.
      element.style.transform = `translate3d(${x - 12}px, ${y - 12}px, 0)`;
    }
  }, [map, ordered]);

  useLayoutEffect(() => {
    place();
    map.on('move', place);
    map.on('resize', place);
    return () => {
      map.off('move', place);
      map.off('resize', place);
    };
  }, [map, place]);

  // Roving tabindex: the selected mark, else the first by id, is the one tab stop of the group.
  const tabStopId = ordered.some((site) => site.site_id === selectedId) ? selectedId : (ordered[0]?.site_id ?? null);

  return createPortal(
    <div data-mark-layer="" role="group" aria-label="Sites on the map" className="pointer-events-none absolute inset-0">
      {ordered.map((site) => {
        const selected = site.site_id === selectedId;
        return (
          <button
            key={site.site_id}
            ref={(element) => {
              if (element === null) elements.current.delete(site.site_id);
              else {
                elements.current.set(site.site_id, element);
                const { x, y } = map.project([site.longitude, site.latitude]);
                element.style.transform = `translate3d(${x - 12}px, ${y - 12}px, 0)`;
              }
            }}
            type="button"
            data-mark=""
            data-site-id={site.site_id}
            data-location-only={site.reference_role === 'location_only' ? '' : undefined}
            aria-pressed={selected}
            aria-label={markName(site)}
            tabIndex={site.site_id === tabStopId ? 0 : -1}
            onPointerDown={(event) => {
              downAt.current = { x: event.clientX, y: event.clientY };
            }}
            onClick={(event) => {
              const down = downAt.current;
              downAt.current = null;
              // A drag that began on this mark ends over it too (the mark moved with the map): not a selection.
              if (down !== null && Math.hypot(event.clientX - down.x, event.clientY - down.y) > DRAG_TOLERANCE_PX) return;
              onSelect(site.site_id);
            }}
            className={clsx(
              'pointer-events-auto absolute left-0 top-0 flex size-6 cursor-pointer items-center justify-center p-0',
              'after:absolute after:-inset-2.5 after:content-[""]',
              selected && 'z-10',
            )}
          >
            <MarkGlyph site={site} size={selected ? 24 : 20} />
            {selected ? (
              <span
                aria-hidden="true"
                data-selected-ring=""
                className="pointer-events-none absolute left-1/2 top-1/2 size-11 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-accent"
              />
            ) : null}
          </button>
        );
      })}
    </div>,
    map.getCanvasContainer(),
  );
}
