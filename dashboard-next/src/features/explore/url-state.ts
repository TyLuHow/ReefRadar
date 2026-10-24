'use client';

import { parseAsFloat, parseAsString, useQueryStates } from 'nuqs';
import { useCallback, useMemo } from 'react';

/**
 * The /explore URL state (PERSIST-01, 06-01). Persisted view state lives in the URL and nowhere else;
 * nuqs owns the parsing. This module holds the keys the tracer needs: `site` (the selection, a history
 * push, so the browser Back button undoes it) and the camera (`lat`, `lng`, `z`, replace-only: pan and
 * zoom must not flood history). Plan 06-03 completes it with every other key; the exports stay stable.
 *
 * nuqs batches writes inside one throttle window and promotes the whole batch to a push as soon as one
 * key asks for it, so a camera write that lands with a selection folds into the selection's entry. For
 * that reason the camera is written through its own setter and never in the same call as a selection.
 */
export const exploreParsers = {
  site: parseAsString.withOptions({ history: 'push' }),
  lat: parseAsFloat,
  lng: parseAsFloat,
  z: parseAsFloat,
};

export function useExploreState() {
  return useQueryStates(exploreParsers);
}

export interface Selection {
  /** The selected site id as written in the URL; it may not be a contract site (the caller validates it). */
  siteId: string | null;
  selectSite: (id: string) => void;
  clearSelection: () => void;
}

/** The selection, read from and written to the URL. Selecting never moves focus. */
export function useSelection(): Selection {
  const [state, setState] = useExploreState();
  const selectSite = useCallback(
    (id: string) => {
      void setState({ site: id });
    },
    [setState],
  );
  const clearSelection = useCallback(() => {
    void setState({ site: null });
  }, [setState]);
  return { siteId: state.site, selectSite, clearSelection };
}

// ---- camera ---------------------------------------------------------------

/** Decimals the camera is written with: about 100 m for lat and lng, and a hundredth of a zoom level. */
export const CAMERA_DECIMALS = { lat: 3, lng: 3, z: 2 } as const;
export const MIN_ZOOM = 0;
export const MAX_ZOOM = 19;

export interface Camera {
  lat: number;
  lng: number;
  z: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Round half away from zero at `decimals` places, working on the decimal text of the number so that
 * 1.0005 is 1.001 (multiplying first would give 1000.4999999999999 and round down). Never returns -0.
 */
function roundHalfAway(value: number, decimals: number): number {
  const magnitude = Math.abs(value);
  const text = String(magnitude);
  // Exponent notation (tiny or huge magnitudes) cannot take the text trick; plain scaling is fine there.
  const scaled = text.includes('e') ? magnitude * 10 ** decimals : Number(`${text}e${decimals}`);
  const rounded = Number(`${Math.round(scaled)}e-${decimals}`);
  const signed = Math.sign(value) * rounded;
  return signed === 0 ? 0 : signed;
}

/**
 * The camera as it is written to the URL: clamped (lat to [-90, 90], lng to [-180, 180], z to
 * [MIN_ZOOM, MAX_ZOOM]) and rounded half away from zero. A non-finite input is the caller's to drop.
 */
export function roundCamera(camera: Camera): Camera {
  return {
    lat: roundHalfAway(clamp(camera.lat, -90, 90), CAMERA_DECIMALS.lat),
    lng: roundHalfAway(clamp(camera.lng, -180, 180), CAMERA_DECIMALS.lng),
    z: roundHalfAway(clamp(camera.z, MIN_ZOOM, MAX_ZOOM), CAMERA_DECIMALS.z),
  };
}

/** True when two cameras round to different URL values on any axis (the rounding step is the threshold). */
export function cameraDiffers(a: Camera, b: Camera): boolean {
  const half = (decimals: number) => 10 ** -decimals / 2;
  return (
    Math.abs(a.lat - b.lat) >= half(CAMERA_DECIMALS.lat) ||
    Math.abs(a.lng - b.lng) >= half(CAMERA_DECIMALS.lng) ||
    Math.abs(a.z - b.z) >= half(CAMERA_DECIMALS.z)
  );
}

const cameraParsers = { lat: exploreParsers.lat, lng: exploreParsers.lng, z: exploreParsers.z };

export interface CameraState {
  /** The URL camera, clamped and rounded; null unless all of `lat`, `lng` and `z` are present and finite. */
  camera: Camera | null;
  /** Write the camera (rounded) with history replace. Never batched with a selection write. */
  writeCamera: (camera: Camera) => void;
}

/**
 * The camera keys on their own subscription, so a component that only needs the camera does not
 * re-render on a selection and the other way round. `writeCamera` is its own call with
 * `{ history: 'replace' }`: a pan or zoom must never add a history entry, and must never ride along
 * with a push (RESEARCH Pitfall 3).
 */
export function useCamera(): CameraState {
  const [raw, setRaw] = useQueryStates(cameraParsers);
  const { lat, lng, z } = raw;
  const camera = useMemo<Camera | null>(() => {
    if (lat === null || lng === null || z === null) return null;
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !Number.isFinite(z)) return null;
    return roundCamera({ lat, lng, z });
  }, [lat, lng, z]);
  const writeCamera = useCallback(
    (next: Camera) => {
      void setRaw(roundCamera(next), { history: 'replace' });
    },
    [setRaw],
  );
  return { camera, writeCamera };
}
