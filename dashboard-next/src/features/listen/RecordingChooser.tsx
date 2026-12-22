'use client';

import { useId } from 'react';
import { Listbox, ListboxItem, HABITAT_STATUSES, type HabitatStatus } from '@/features/ui';
import type { AudioExcerpt } from '@/lib/audio-manifest';
import { CHOOSER_LABEL, LADDER_CLIP_MARK, countryFromSiteId, optionText } from './copy';
import { chooserExcerpts } from './url-state';

/**
 * Choose a recording (07-23, UI-SPEC "Choose a recording"): a single-selection list of every committed excerpt,
 * the nine reference excerpts first and the same-minute ladder clips after them, each marked "Ladder clip"
 * because it repeats a reference site id. Every option shows the status mark (decorative; the status word is in
 * the row for assistive technology), the site id in the data face and "{Place} · {recorded date}" muted. The
 * list is five rows tall and scrolls inside. Choosing a row other than the one shown reports its excerpt id;
 * the caller loads it, stops playback and writes `clip`. Nothing starts by itself.
 */

export interface RecordingChooserProps {
  /** The excerpt id of the clip now in the player. */
  selectedId: string;
  onChoose: (excerptId: string) => void;
  /** The contract's place label for a site, once loaded; without it the option shows the country from the site id. */
  placeOf?: (siteId: string) => string | undefined;
}

function statusOf(excerpt: AudioExcerpt): HabitatStatus {
  const status = excerpt.label?.status;
  return (HABITAT_STATUSES as readonly string[]).includes(status ?? '') ? (status as HabitatStatus) : 'unknown';
}

export function RecordingChooser({ selectedId, onChoose, placeOf }: RecordingChooserProps) {
  const headingId = useId();
  return (
    <div data-testid="recording-chooser" className="flex flex-col gap-3">
      <h2 id={headingId} className="type-eyebrow text-muted">
        {CHOOSER_LABEL}
      </h2>
      <Listbox
        aria-label={CHOOSER_LABEL}
        selectionMode="single"
        disallowEmptySelection
        selectedKeys={[selectedId]}
        onSelectionChange={(keys) => {
          if (keys === 'all') return;
          const [next] = keys;
          if (typeof next === 'string' && next !== selectedId) onChoose(next);
        }}
        className="max-h-80 overflow-y-auto bg-panel"
      >
        {chooserExcerpts().map((excerpt) => {
          const place = placeOf?.(excerpt.site_id) ?? countryFromSiteId(excerpt.site_id);
          const date = excerpt.recorded_at_recorder_clock.slice(0, 10);
          const ladder = excerpt.surface === 'ladder';
          const line = optionText(place, date);
          return (
            <ListboxItem
              key={excerpt.excerpt_id}
              id={excerpt.excerpt_id}
              textValue={`${excerpt.site_id} ${line}${ladder ? ` ${LADDER_CLIP_MARK}` : ''}`}
              status={statusOf(excerpt)}
              description={
                ladder ? (
                  <>
                    {line} · <span data-ladder-mark="">{LADDER_CLIP_MARK}</span>
                  </>
                ) : (
                  line
                )
              }
            >
              <span className="font-data">{excerpt.site_id}</span>
            </ListboxItem>
          );
        })}
      </Listbox>
    </div>
  );
}
