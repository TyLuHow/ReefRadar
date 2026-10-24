'use client';

import clsx from 'clsx';
import type { ReactNode } from 'react';
import { ToggleButton } from 'react-aria-components';
import type { FacetId } from './url-state';

/**
 * FacetCard (06-04, UI-SPEC "Filter rail"): one filter facet. A title (eyebrow), the card's provenance
 * chip and the value rows. A row is a 44 px toggle button (`aria-pressed`) showing its mark, its label
 * and its count in the data face. The counts are computed by the caller (`facetCounts`), never typed.
 * A zero-count row stays visible and is disabled unless it is selected, so the filter can be undone.
 * Classes are joined with `clsx`, not `cn` (see Button.tsx).
 */

export interface FacetValue {
  id: string;
  label: string;
  /** A status mark or other glyph shown before the label. */
  mark?: ReactNode;
  count: number;
}

export interface FacetCardProps {
  id: FacetId;
  title: string;
  /** The card's ProvenanceChip. */
  chip: ReactNode;
  values: readonly FacetValue[];
  selected: readonly string[];
  onToggle: (valueId: string) => void;
}

const ROW = clsx(
  'border-rule flex min-h-11 w-full items-center gap-3 border-t px-2 text-start text-body font-body text-ink whitespace-normal',
  'cursor-pointer transition-colors duration-(--duration-fast) ease-(--ease)',
  'hover-state:bg-panel-hover pressed-state:bg-selected focus-state:focus-ring-inset',
  'data-selected:bg-selected data-selected:font-semibold data-selected:shadow-[inset_3px_0_0_0_var(--dir-ink)]',
  'data-disabled:cursor-not-allowed data-disabled:text-muted',
);

export function FacetRow({
  facet,
  value,
  selected,
  onToggle,
}: {
  facet: FacetId;
  value: FacetValue;
  selected: boolean;
  onToggle: (valueId: string) => void;
}) {
  return (
    <ToggleButton
      isSelected={selected}
      // A zero-count row is disabled unless it is selected: a selected row stays enabled so the filter can be undone.
      isDisabled={value.count === 0 && !selected}
      onChange={() => onToggle(value.id)}
      data-facet-row={`${facet}:${value.id}`}
      className={ROW}
    >
      {value.mark}
      <span className="flex-1">{value.label}</span>
      <span data-count className="font-data tabular">
        {value.count}
      </span>
    </ToggleButton>
  );
}

export function FacetCard({ id, title, chip, values, selected, onToggle }: FacetCardProps) {
  return (
    <section aria-label={title} data-facet={id} className="flex flex-col gap-2">
      <div className="flex flex-col items-start gap-2 px-2">
        <h3 className="type-eyebrow text-muted">{title}</h3>
        {chip}
      </div>
      <div className="flex flex-col">
        {values.map((value) => (
          <FacetRow key={value.id} facet={id} value={value} selected={selected.includes(value.id)} onToggle={onToggle} />
        ))}
      </div>
    </section>
  );
}
