'use client';

import { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import { useEmbeddings, useReferenceSites, type ContractSite } from '@/features/contract';
import { Skeleton, StatusMark } from '@/features/ui';
import { NEAREST_CAVEAT, NEAREST_NO_EMBEDDING, NEAREST_UNAVAILABLE, nearestSubtitle } from '../inspector-copy';
import { rankNearest } from '../nearest';
import { useExploreActions } from '../url-state';

/**
 * NearestSites (06-10; UI-SPEC "Site view" item 4 and N-3): the five reference sites nearest to the
 * selected site in the SurfPerch embedding, by cosine similarity over all dimensions. It is the
 * authoritative list (D-07); the sound-space scatter only illustrates it.
 *
 * Rank only: each row prints the rank, the neighbour's status mark, its id, and its dataset and place,
 * never a similarity value, a percentage or "match" wording. Dataset and place are printed because
 * neighbours often share one or both, which is a confound the reader must be able to see; the caveat
 * line under the rows says so.
 *
 * Honest absences: a location-only site has no embedding and says so; if the embeddings cannot be loaded
 * or verified the section says it is not available in this view and shows no list at all (N-3), never a
 * made-up one. While they load, five 44 px skeleton rows hold the space.
 *
 * A row is a selection surface: pressing it selects that site (a `site=` push). Selecting replaces the
 * Site view, which remounts this section, so the pressed rank is remembered at module level and the
 * same row position takes focus on the new mount; focus is never lost to the document. When the map is
 * below the sites level, the Atlas stage flies to the newly selected site (the 06-05 rule); this view
 * only selects.
 */

const ROWS = 5;
const ROW_KEYS = ['one', 'two', 'three', 'four', 'five'] as const;

/** The rank (1-based) of the row that was pressed, restored on the next mount. */
let pendingFocusRank: number | null = null;

interface NearestSitesProps {
  site: ContractSite;
}

function Section({ children }: { children: ReactNode }) {
  return (
    <section aria-labelledby="site-nearest-heading" data-testid="site-nearest">
      <h3 id="site-nearest-heading" className="type-eyebrow text-muted">
        NEAREST SITES
      </h3>
      {children}
    </section>
  );
}

export function NearestSites({ site }: NearestSitesProps) {
  const embeddings = useEmbeddings();
  const references = useReferenceSites();
  const { selectSite } = useExploreActions();
  const list = useRef<HTMLOListElement>(null);
  const locationOnly = site.reference_role === 'location_only';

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

  if (locationOnly) {
    return (
      <Section>
        <p className="mt-2 text-body" data-testid="nearest-absent">
          {NEAREST_NO_EMBEDDING}
        </p>
      </Section>
    );
  }

  if (embeddings.error !== null || references.error !== null) {
    return (
      <Section>
        <p className="mt-2 text-body" data-testid="nearest-unavailable">
          {NEAREST_UNAVAILABLE}
        </p>
      </Section>
    );
  }

  if (embeddings.data === undefined || references.data === undefined) {
    return (
      <Section>
        <div className="mt-2 flex flex-col" data-testid="nearest-loading" aria-busy="true">
          {ROW_KEYS.map((key) => (
            <Skeleton key={key} className="mt-1 h-11 w-full" />
          ))}
        </div>
      </Section>
    );
  }

  // An acoustic site the embeddings do not hold, or a neighbour the sites do not name, cannot be listed honestly.
  const rows = ranked === null ? null : ranked.map((entry) => ({ ...entry, neighbour: byId.get(entry.siteId) }));
  if (rows === null) {
    return (
      <Section>
        <p className="mt-2 text-body" data-testid="nearest-absent">
          {NEAREST_NO_EMBEDDING}
        </p>
      </Section>
    );
  }
  if (rows.some((row) => row.neighbour === undefined)) {
    return (
      <Section>
        <p className="mt-2 text-body" data-testid="nearest-unavailable">
          {NEAREST_UNAVAILABLE}
        </p>
      </Section>
    );
  }

  return (
    <Section>
      <p className="mt-1 text-small text-muted">{nearestSubtitle(embeddings.data.dim, embeddings.data.count - 1)}</p>
      <ol ref={list} className="mt-2 flex flex-col" data-testid="nearest-list">
        {rows.map(({ siteId, rank, neighbour }) => (
          <li key={rank}>
            <button
              type="button"
              data-rank={rank}
              data-site-id={siteId}
              onClick={() => {
                pendingFocusRank = rank;
                selectSite(siteId);
              }}
              className="focus-visible:focus-ring-inset flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-control px-2 py-1 text-start hover:bg-panel-hover"
            >
              <span className="font-data w-4 shrink-0 text-body">{rank}</span>
              <StatusMark status={neighbour!.status} size={16} />
              <span className="min-w-0">
                <span className="font-data block text-body wrap-anywhere">{siteId}</span>
                <span className="block text-small text-muted wrap-anywhere">{`${neighbour!.dataset_name} · ${neighbour!.location_label}`}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
      <p className="mt-2 text-small text-muted" data-testid="nearest-caveat">
        {NEAREST_CAVEAT}
      </p>
    </Section>
  );
}
