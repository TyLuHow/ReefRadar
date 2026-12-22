import clsx from 'clsx';
import { StatusMark } from '@/features/ui';
import type { AudioExcerpt } from '@/lib/audio-manifest';
import { excerptStatus } from './excerpt-identity';
import { ProvenanceChip } from './ProvenanceChip';
import { RLabel } from './RLabel';
import { whyPanelDataFromExcerpt } from './source-line';

/**
 * ReferenceLabelCluster (07-08, LISTEN-08, decision A-08): a status word is never shown next to a clip
 * without saying whose label it is. The cluster is the `reference` RLabel (solid rule, eyebrow REFERENCE
 * LABEL) holding the status mark and the dataset's own label text (`label_original`, verbatim), "Assigned
 * by {label_assigned_by}" and a `label` ProvenanceChip. An excerpt with no label reads "Unlabelled" and
 * "Assigned by not recorded" inside the cluster, never a bare status word. It never uses the dashed
 * model-reading style.
 *
 * `compact` puts the eyebrow, mark, word and assigner on one wrapping line (the Bench header, the island);
 * the assigner's name is never truncated or hidden.
 */

export interface ReferenceLabelClusterProps {
  excerpt: AudioExcerpt;
  compact?: boolean;
  className?: string;
}

export function ReferenceLabelCluster({ excerpt, compact = false, className }: ReferenceLabelClusterProps) {
  const status = excerptStatus(excerpt);
  const word = excerpt.label?.label_original ?? 'Unlabelled';
  const assigner = `Assigned by ${excerpt.label?.label_assigned_by ?? 'not recorded'}`;
  const panel = whyPanelDataFromExcerpt(excerpt);

  const mark = (
    <span className="inline-flex items-center gap-2 text-body font-semibold text-ink">
      <StatusMark status={status} size={16} className="shrink-0" />
      <span className="wrap-anywhere">{word}</span>
    </span>
  );

  if (compact) {
    return (
      <RLabel kind="reference" data-compact="" className={clsx('flex flex-wrap items-center gap-x-3 gap-y-1', className)}>
        {mark}
        <span className="text-body text-muted wrap-anywhere">{assigner}</span>
      </RLabel>
    );
  }

  return (
    <RLabel kind="reference" className={className}>
      <div className="mt-1 flex flex-col items-start gap-2">
        {mark}
        <p className="text-body text-muted wrap-anywhere">{assigner}</p>
        <ProvenanceChip kind="label" panel={panel} />
      </div>
    </RLabel>
  );
}
