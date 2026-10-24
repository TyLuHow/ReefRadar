'use client';

import { useMemo } from 'react';
import type { ContractSite } from '@/features/contract';
import { ProvenanceChip } from '@/features/instrument';
import { HABITAT_STATUSES, STATUS_LABELS, StatusMark, type HabitatStatus } from '@/features/ui';
import { facetCounts } from './derive';
import { FacetCard, type FacetValue } from './FacetCard';
import { useExploreActions, type FilterState } from './url-state';

/**
 * FilterRail (06-04, UI-SPEC "Filter rail"): the docked 288 px rail. This slice holds the Status card;
 * the other three cards, the header with Clear filters and the Include/Exclude toggle follow. Every
 * value and count is computed from the contract sites passed in.
 */

export interface FilterRailProps {
  sites: readonly ContractSite[];
  filters: FilterState;
}

export function FilterRail({ sites, filters }: FilterRailProps) {
  const { setFacet } = useExploreActions();
  const counts = useMemo(() => facetCounts(sites, filters, 'status'), [sites, filters]);
  const values = useMemo<FacetValue[]>(
    () =>
      HABITAT_STATUSES.map((status) => ({
        id: status,
        label: STATUS_LABELS[status],
        mark: <StatusMark status={status} size={20} className="shrink-0" />,
        count: counts.get(status) ?? 0,
      })),
    [counts],
  );

  const toggleStatus = (id: string) => {
    const status = id as HabitatStatus;
    const next = filters.status.includes(status)
      ? filters.status.filter((value) => value !== status)
      : HABITAT_STATUSES.filter((value) => value === status || filters.status.includes(value));
    setFacet('status', next);
  };

  return (
    <aside aria-label="Filters" className="w-(--size-rail) shrink-0 overflow-y-auto bg-panel p-5">
      <div className="flex flex-col gap-4">
        <FacetCard
          id="status"
          title="Status and restoration stage"
          chip={
            <ProvenanceChip
              kind="label"
              text="Labels assigned by dataset authors"
              panel={{ assignedBy: 'The authors of each dataset', definition: 'Each site carries its own dataset’s label and definition; open a site in the Inspector to read them.' }}
            />
          }
          values={values}
          selected={filters.status}
          onToggle={toggleStatus}
        />
      </div>
    </aside>
  );
}
