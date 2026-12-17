'use client';

import { X } from 'lucide-react';
import { useQueryStates } from 'nuqs';
import { useEffect, useRef } from 'react';
import type { ContractSite } from '@/features/contract';
import { Button } from '@/features/ui';
import { CompareDialog } from './CompareDialog';
import { MAX_COMPARE, compareRemovedAnnouncement, compareSlot } from './compare';
import { recordedSiteIds } from './recordings';
import { useExploreStore } from './store';
import { exploreParsers, useExploreActions } from './url-state';

/**
 * The compare set as chips in the Bench header (06-12, PERSIST-01, UI-SPEC "Bench", Compare set): up to three
 * recorded sites, "A · ind_H1" and so on in the order they were added (the order is the slot). Each chip is a
 * pair of buttons: the id selects that site, and the x (a 44 px hit area, "Remove {id} from compare") takes it
 * out of the set and says so in the live region.
 *
 * With two or more members the Secondary button "Compare {A} and {B}" sits beside them and opens the compare
 * dialog. With none or one member nothing but the chips renders: no Compare button, enabled or disabled
 * (UI-SPEC A-12). Every member is guaranteed a committed recording by the URL cleanup and by toggleCompare, so
 * the dialog always has real audio for each row.
 */

export interface CompareChipsProps {
  sites: readonly ContractSite[];
}

export function CompareChips({ sites }: CompareChipsProps) {
  const [{ cmp }] = useQueryStates({ cmp: exploreParsers.cmp });
  const { selectSite, toggleCompare } = useExploreActions();
  const announce = useExploreStore((state) => state.announce);
  const rootRef = useRef<HTMLUListElement>(null);
  /** The Bench section of the chip being removed, held from the press until focus has been put back. */
  const refocusIn = useRef<HTMLElement | null>(null);

  // Removing a chip unmounts the button that had focus; put focus on a neighbour so a keyboard user keeps their place.
  // With the last chip the list is gone too, so the section is the one noted at the press: its collapse button, or
  // (in the Inspector, which has none) its first control.
  useEffect(() => {
    const section = refocusIn.current;
    if (section === null) return;
    refocusIn.current = null;
    const next =
      rootRef.current?.querySelector<HTMLElement>('button') ??
      section.querySelector<HTMLElement>('[data-bench-toggle]') ??
      section.querySelector<HTMLElement>('button:not(:disabled)');
    next?.focus();
  }, [cmp.length]);

  // The URL is cleaned once the contract has loaded. Until then, or if it never loads, show only ids with a recording.
  const recorded = recordedSiteIds();
  const members = [...new Set(cmp)].filter((id) => recorded.has(id)).slice(0, MAX_COMPARE);
  if (members.length === 0) return null;

  return (
    <>
      <ul ref={rootRef} aria-label="Recordings to compare" className="m-0 flex list-none flex-wrap items-center gap-2 p-0">
        {members.map((id, index) => (
          <li key={id} className="border-rule-strong flex items-center rounded-control border">
            <Button variant="quiet" onPress={() => selectSite(id)} className="font-data px-3 text-small no-underline!">
              {`${compareSlot(index)} · ${id}`}
            </Button>
            <Button
              variant="icon"
              aria-label={`Remove ${id} from compare`}
              onPress={() => {
                refocusIn.current = rootRef.current?.closest('section') ?? null;
                toggleCompare(id);
                announce(compareRemovedAnnouncement(id));
              }}
            >
              <X aria-hidden="true" size={16} />
            </Button>
          </li>
        ))}
      </ul>
      {members.length >= 2 ? <CompareDialog ids={members} sites={sites} /> : null}
    </>
  );
}
