'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BAND_TABLE, doiUrl, formatBandRange, playingLine, safeHttpsUrl, type BandId } from '@/features/instrument';
import { getCitation } from '@/lib/citations';

/**
 * The legacy /experience band toggles (LISTEN-04, 07-11). The legacy pages keep their own pill look, but the
 * bands are no longer theirs: the pills, the "what is playing" line and the citation line are all computed from
 * `BAND_TABLE` (the one cited table), so a legacy page can never name or define a band the new surfaces do not.
 *
 *  - two pills, in table order, named by frequency only ("Low, 50 to 800 Hz", "High, 2 to 7 kHz");
 *  - the last band cannot be turned off: pressing it changes nothing and a polite line says why;
 *  - under the pills, in legacy muted text, what is playing and the citation line with each study linked to its DOI.
 *
 * No instrument class is used here: this file is part of the legacy look until the legacy pages retire.
 */

export interface LegacyBandTogglesProps {
  selected: ReadonlySet<BandId>;
  onToggle: (id: BandId) => void;
  disabled?: boolean;
}

export const LEGACY_LAST_BAND_NOTE = 'At least one band stays on.';

/** The legacy colour each band's pill takes (the legacy --freq-* tokens). */
const BAND_COLOR: Record<BandId, string> = {
  low: 'var(--freq-low)',
  high: 'var(--freq-high)',
};

/** How long the refusal stays in the live region, so a second refusal is announced again. */
const REFUSAL_CLEAR_MS = 4000;

const MUTED = { color: 'var(--text-muted)' } as const;
const LINK_STYLE = { color: 'var(--text-secondary)' } as const;

/** The citation ids the table rests on, once each, in table order. */
function citationIds(): string[] {
  return [...new Set(BAND_TABLE.flatMap((band) => band.citationIds))];
}

function CitationLine() {
  const parts: ReactNode[] = [];
  citationIds().forEach((id, index, all) => {
    const record = getCitation(id);
    const href = record.doi ? safeHttpsUrl(doiUrl(record.doi)) : undefined;
    if (index > 0) parts.push(index === all.length - 1 ? ' and ' : ', ');
    parts.push(
      href === undefined ? (
        <span key={id}>{record.short}</span>
      ) : (
        <a
          key={id}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2"
          style={LINK_STYLE}
          data-citation-id={id}
          aria-label={`${record.short} (opens in a new tab)`}
        >
          {record.short}
        </a>
      ),
    );
  });
  return (
    <p className="text-xs" style={MUTED} data-legacy-band-citation="">
      {'Bands from '}
      {parts}
      {'.'}
    </p>
  );
}

export function LegacyBandToggles({ selected, onToggle, disabled = false }: LegacyBandTogglesProps) {
  const [refusal, setRefusal] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const pickedCount = BAND_TABLE.filter((band) => selected.has(band.id)).length;

  function press(id: BandId) {
    if (selected.has(id) && pickedCount <= 1) {
      clearTimeout(timer.current);
      setRefusal(LEGACY_LAST_BAND_NOTE);
      timer.current = setTimeout(() => setRefusal(''), REFUSAL_CLEAR_MS);
      return;
    }
    onToggle(id);
  }

  return (
    <div className="space-y-2" data-legacy-band-toggles="">
      <div className="flex flex-wrap gap-2">
        {BAND_TABLE.map((band) => {
          const active = selected.has(band.id);
          return (
            <button
              key={band.id}
              type="button"
              disabled={disabled}
              aria-pressed={active}
              onClick={() => press(band.id)}
              className={`px-3 py-1.5 rounded-full text-xs border transition-all ${
                active ? 'border-current bg-white/5' : 'border-white/10 opacity-40'
              }`}
              style={{ color: BAND_COLOR[band.id] }}
            >
              {`${band.label}, ${formatBandRange(band.lowHz, band.highHz)}`}
            </button>
          );
        })}
      </div>
      <p className="text-xs" style={MUTED} aria-live="polite" data-legacy-band-playing="">
        {playingLine(selected)}
      </p>
      <p role="status" aria-live="polite" className="sr-only" data-live-region="legacy-band-refusal">
        {refusal}
      </p>
      <CitationLine />
    </div>
  );
}
