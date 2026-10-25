import { HABITAT_STATUSES, type HabitatStatus } from '@/features/ui';
import type { AudioExcerpt } from '@/lib/audio-manifest';
import type { CompareRowIdentity } from './CompareRow';

/**
 * Turns a committed manifest excerpt into what CompareRow and ClipCard show about it (04-16, moved here
 * from the fixtures parts in 06-12 so the explore Bench can build the same identities). Every field is
 * the manifest's own: the dataset's label text, definition and assigner, the recorder-clock time and the
 * RMS level. A status that is not one of the five habitat statuses becomes `unknown` (the mark's hollow
 * ring), never a guess. Shared by the compare and clip-card fixtures sections, the explore compare
 * dialog and their tests, so none of them types a label or a level by hand.
 */

export function excerptStatus(excerpt: AudioExcerpt): HabitatStatus {
  const status = excerpt.label?.status;
  return (HABITAT_STATUSES as readonly string[]).includes(status ?? '') ? (status as HabitatStatus) : 'unknown';
}

export function excerptIdentity(excerpt: AudioExcerpt): CompareRowIdentity {
  return {
    clipId: excerpt.excerpt_id,
    siteId: excerpt.site_id,
    status: excerptStatus(excerpt),
    label: excerpt.label?.label_original ?? 'Unlabelled',
    definition: excerpt.label?.label_definition ?? 'No definition recorded for this recording.',
    assignedBy: excerpt.label?.label_assigned_by ?? 'not recorded',
    recordedAt: excerpt.recorded_at_recorder_clock,
    rmsDbfs: excerpt.rms_dbfs,
  };
}
