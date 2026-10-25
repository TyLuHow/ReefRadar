'use client';

import { useCallback, useSyncExternalStore } from 'react';

/**
 * A media query as a boolean (06-13). `fallback` is the answer on the server, during hydration and where
 * `matchMedia` does not exist (a test environment); the workspace passes the desktop answer so the prerendered
 * page is the desktop layout and a tablet switches on the client.
 */
export function useMediaQuery(query: string, fallback: boolean): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (typeof window.matchMedia !== 'function') return () => undefined;
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    [query],
  );
  const getSnapshot = useCallback(
    () => (typeof window.matchMedia === 'function' ? window.matchMedia(query).matches : fallback),
    [query, fallback],
  );
  return useSyncExternalStore(subscribe, getSnapshot, () => fallback);
}

/** At 1024 px and up the Inspector is docked at the right; below it, it is the bottom sheet. */
export const DOCKED_INSPECTOR_QUERY = '(min-width: 1024px)';
/** At 1280 px and up the filter rail is docked at the left; below it, it lives behind the Filters button. */
export const DOCKED_RAIL_QUERY = '(min-width: 1280px)';
/** From 640 px up the Filters sheet opens at the right; below it from the bottom. */
export const SHEET_RIGHT_QUERY = '(min-width: 640px)';
