'use client';

import { parseAsFloat, parseAsString, useQueryStates } from 'nuqs';
import { useCallback } from 'react';

/**
 * The /explore URL state (PERSIST-01, 06-01). Persisted view state lives in the URL and nowhere else;
 * nuqs owns the parsing. This module holds the keys the tracer needs: `site` (the selection, a history
 * push, so the browser Back button undoes it) and the camera (`lat`, `lng`, `z`, replace-only: pan and
 * zoom must not flood history). Plan 06-03 completes it with every other key; the exports stay stable.
 *
 * nuqs batches writes inside one throttle window and promotes the whole batch to a push as soon as one
 * key asks for it, so a camera write that lands with a selection folds into the selection's entry.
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
