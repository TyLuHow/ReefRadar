'use client';

import { useEffect } from 'react';
import type { ContractSite } from '@/features/contract';
import { CompareDeck, ConfoundsBlock, type CompareSlot } from '@/features/instrument';
import { Button, Dialog } from '@/features/ui';
import { excerptCitationId } from '@/lib/audio-manifest';
import { compareRemovedAnnouncement } from './compare';
import { useExploreStore } from './store';
import { useCompareClips } from './useCompareClips';
import { useExploreActions } from './url-state';
import { benchAttribution, compareButtonLabel } from './workspace-copy';

/**
 * The compare dialog (06-12, UI-SPEC "Bench", Compare set): the Phase 4 CompareDeck over the compare set's
 * real excerpts, on one colour scale, one playhead and one crossfader, in a large Dialog. The trigger is the
 * Secondary button "Compare {A} and {B}" and lives here with the dialog, so the button never exists without
 * the dialog behind it (UI-SPEC A-12). Escape closes it and focus returns to the button. Whether it is open is
 * component state only: it is not in the URL.
 *
 * The clips are loaded by the dialog's body, so nothing is decoded for the compare set until the dialog opens.
 * The body is rendered only while the dialog is open (React Aria mounts a modal's content on open).
 */

const SLOT_INDEX: Record<CompareSlot, number> = { A: 0, B: 1, C: 2 };

function CompareBody({ ids, sites }: { ids: readonly string[]; sites: readonly ContractSite[] }) {
  const setCompareOpen = useExploreStore((state) => state.setCompareOpen);
  // This body is mounted exactly while the dialog is open, also when removing a member closes it.
  useEffect(() => {
    setCompareOpen(true);
    return () => setCompareOpen(false);
  }, [setCompareOpen]);
  const { rows, clips, facts } = useCompareClips(ids, sites);
  const { toggleCompare } = useExploreActions();
  const announce = useExploreStore((state) => state.announce);

  return (
    <div className="flex flex-col gap-4">
      {/* What differs between the recordings, always visible and directly above the first row (07-24). */}
      <ConfoundsBlock facts={facts} />
      <CompareDeck
        rows={rows}
        clips={clips}
        onRetry={() => window.location.reload()}
        onRemove={(slot) => {
          const id = ids[SLOT_INDEX[slot]];
          if (id === undefined) return;
          toggleCompare(id);
          announce(compareRemovedAnnouncement(id));
        }}
      />
      {/* The Bench's own line is behind this modal (and absent while the Bench is collapsed): say it here too. */}
      <p data-testid="compare-attribution" className="text-small text-muted wrap-anywhere">
        {benchAttribution(excerptCitationId())}
      </p>
    </div>
  );
}

export interface CompareDialogProps {
  /** The compare set in slot order; two or three site ids, each with a committed recording. */
  ids: readonly string[];
  sites: readonly ContractSite[];
}

export function CompareDialog({ ids, sites }: CompareDialogProps) {
  return (
    <Dialog
      title="Compare recordings"
      size="large"
      trigger={<Button variant="secondary">{compareButtonLabel(ids)}</Button>}
    >
      <CompareBody ids={ids} sites={sites} />
    </Dialog>
  );
}
