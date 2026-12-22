import { CLOSING_LINE, confoundLines, diffClips, type ClipFacts } from './confounds';

/**
 * ConfoundsBlock (07-24, LISTEN-07, UI-SPEC decision A-02): the one place that says what differs between
 * the recordings of a comparison. Always rendered, never behind a hover, whenever two or more clips are
 * shown; on the ground with the 3 px ink start rule (the Phase 4 notice style). It is a status region, so
 * a change of the compared set is announced. The sentences come from `confoundLines(diffClips(facts))`:
 * nothing is typed here, and the closing line always says sound can differ for other reasons.
 */

export interface ConfoundsBlockProps {
  facts: readonly ClipFacts[];
}

export function ConfoundsBlock({ facts }: ConfoundsBlockProps) {
  if (facts.length < 2) return null;
  const lines = confoundLines(diffClips(facts));
  return (
    <section
      role="status"
      data-confounds=""
      aria-label="What differs between these recordings"
      className="space-y-1 border-s-[3px] border-ink ps-3 text-small text-ink"
    >
      <h3 className="text-body font-semibold text-ink">What differs between these recordings</h3>
      {lines.map((line) => (
        <p key={line.key} data-confound={line.key} className={line.text === CLOSING_LINE ? 'text-muted' : undefined}>
          {line.text}
        </p>
      ))}
    </section>
  );
}
