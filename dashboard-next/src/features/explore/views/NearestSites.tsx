'use client';

import { useLayoutEffect, useMemo, useRef } from 'react';
import { useEmbeddings, useReferenceSites, type ContractSite } from '@/features/contract';
import { StatusMark } from '@/features/ui';
import { rankNearest } from '../nearest';
import { useExploreActions } from '../url-state';

/**
 * NearestSites (06-10; UI-SPEC "Site view" item 4): the five reference sites nearest to the selected
 * site in the SurfPerch embedding, by cosine similarity over all dimensions. It is the authoritative
 * list (D-07); the sound-space scatter only illustrates it.
 *
 * Rank only: each row prints the rank, the neighbour's status mark, its id, and its dataset and place,
 * never a similarity value, a percentage or "match" wording. Dataset and place are printed because
 * neighbours often share one or both, which is a confound the reader must be able to see.
 *
 * A row is a selection surface: pressing it selects that site (a `site=` push). Selecting replaces the
 * Site view, which remounts this section, so the pressed rank is remembered at module level and the
 * same row position takes focus on the new mount; focus is never lost to the document.
 */

const ROWS = 5;

/** The rank (1-based) of the row that was pressed, restored on the next mount. */
let pendingFocusRank: number | null = null;

interface NearestSitesProps {
  site: ContractSite;
}

export function NearestSites({ site }: NearestSitesProps) {
  const embeddings = useEmbeddings();
  const references = useReferenceSites();
  const { selectSite } = useExploreActions();
  const list = useRef<HTMLOListElement>(null);

  const ranked = useMemo(
    () => (embeddings.data === undefined ? null : rankNearest(embeddings.data, site.site_id, ROWS)),
    [embeddings.data, site.site_id],
  );
  const byId = useMemo(() => new Map((references.data ?? []).map((candidate) => [candidate.site_id, candidate])), [references.data]);

  useLayoutEffect(() => {
    if (pendingFocusRank === null || ranked === null || list.current === null) return;
    const target = list.current.querySelector<HTMLElement>(`[data-rank="${pendingFocusRank}"]`);
    pendingFocusRank = null;
    target?.focus({ preventScroll: true });
  }, [ranked]);

  if (ranked === null) return null;

  return (
    <section aria-labelledby="site-nearest-heading" data-testid="site-nearest">
      <h3 id="site-nearest-heading" className="type-eyebrow text-muted">
        NEAREST SITES
      </h3>
      <ol ref={list} className="mt-2 flex flex-col" data-testid="nearest-list">
        {ranked.map(({ siteId, rank }) => {
          const neighbour = byId.get(siteId);
          if (neighbour === undefined) return null;
          return (
            <li key={rank}>
              <button
                type="button"
                data-rank={rank}
                data-site-id={siteId}
                onClick={() => {
                  pendingFocusRank = rank;
                  selectSite(siteId);
                }}
                className="focus-ring-inset flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-control px-2 py-1 text-start hover:bg-panel-hover"
              >
                <span className="font-data w-4 shrink-0 text-body">{rank}</span>
                <StatusMark status={neighbour.status} size={16} />
                <span className="min-w-0">
                  <span className="font-data block text-body wrap-anywhere">{siteId}</span>
                  <span className="block text-small text-muted wrap-anywhere">{`${neighbour.dataset_name} · ${neighbour.location_label}`}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
