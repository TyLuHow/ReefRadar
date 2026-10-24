'use client';

import clsx from 'clsx';
import { ChevronDown } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button, Disclosure, DisclosurePanel, Focusable, Heading, ToggleButton } from 'react-aria-components';
import { ToggleGroup, ToggleGroupItem, Tooltip } from '@/features/ui';
import type { FacetId } from './url-state';

/**
 * FacetCard (06-04, UI-SPEC "Filter rail"): one filter facet, a disclosure. The header is a 44 px trigger
 * showing the eyebrow title (and "{n} selected" while collapsed with an active filter). The panel holds
 * the card's provenance chip, the Include/Exclude toggle and the value rows.
 *
 * - A row is a 44 px toggle button (`aria-pressed`) with its mark, label and count in the data face. The
 *   counts are computed by the caller (`facetCounts`), never typed here.
 * - A zero-count row stays visible and is disabled unless it is selected, so a filter can always be undone.
 * - Include/Exclude is a two-segment ToggleGroup named "{Title} filter mode", disabled until a value is
 *   selected; while disabled it carries the reason (MODE_HINT) as a tooltip and as text for
 *   assistive technology (a disabled control cannot take focus, so a focusable wrapper holds the tooltip).
 * - Labels wrap, never truncate. Classes are joined with `clsx`, not `cn` (see Button.tsx).
 *
 * The card must sit inside a React Aria `DisclosureGroup` (the rail), which owns which cards are open.
 */

export interface FacetValue {
  id: string;
  label: string;
  /** A status mark or other glyph shown before the label. */
  mark?: ReactNode;
  count: number;
  /** A line of explanation shown under the row (outside the button). */
  note?: string;
}

/** A titled subset of values; the Evidence card has two. */
export interface FacetGroup {
  title: string;
  values: readonly FacetValue[];
}

export interface FacetCardProps {
  id: FacetId;
  title: string;
  /** The card's ProvenanceChip. */
  chip: ReactNode;
  /** The value rows, when the card has one group of them. */
  values?: readonly FacetValue[];
  /** Titled groups of value rows, instead of `values`. */
  groups?: readonly FacetGroup[];
  /** Rows shown above the values (a preset row). */
  preface?: ReactNode;
  selected: readonly string[];
  exclude: boolean;
  onToggle: (valueId: string) => void;
  onModeChange: (exclude: boolean) => void;
  /** A control rendered at the end of each value row, beside the toggle (06-05: the Place card's "Fly to {Place}"). */
  rowAction?: (value: FacetValue) => ReactNode;
}

/** Why the Include/Exclude toggle is disabled. */
const MODE_HINT = 'Choose a value first.';

/** The rule above a row: on the toggle button, or on the wrapper when the row carries an action beside it. */
const ROW_RULE = 'border-rule border-t';

const ROW = clsx(
  'flex min-h-11 w-full items-center gap-3 px-2 text-start text-body font-body text-ink whitespace-normal',
  'cursor-pointer transition-colors duration-(--duration-fast) ease-(--ease)',
  'hover-state:bg-panel-hover pressed-state:bg-selected focus-state:focus-ring-inset',
  'data-selected:bg-selected data-selected:font-semibold data-selected:shadow-[inset_3px_0_0_0_var(--dir-ink)]',
  'data-disabled:cursor-not-allowed data-disabled:text-muted',
);

/** The count of a row, in the data face. */
function Count({ value }: { value: number }) {
  return (
    <span data-count className="font-data tabular">
      {value}
    </span>
  );
}

export function FacetRow({
  facet,
  value,
  selected,
  onToggle,
  action,
}: {
  facet: FacetId;
  value: FacetValue;
  selected: boolean;
  onToggle: (valueId: string) => void;
  /** A control at the end of the row, outside the toggle (the Place card's "Fly to" button). */
  action?: ReactNode;
}) {
  const toggle = (
    <ToggleButton
      isSelected={selected}
      // A zero-count row is disabled unless it is selected: a selected row stays enabled so the filter can be undone.
      isDisabled={value.count === 0 && !selected}
      onChange={() => onToggle(value.id)}
      data-facet-row={`${facet}:${value.id}`}
      className={clsx(ROW, action === undefined ? ROW_RULE : 'min-w-0 flex-1')}
    >
      {value.mark}
      <span className="flex-1">{value.label}</span>
      <Count value={value.count} />
    </ToggleButton>
  );
  return (
    <>
      {action === undefined ? (
        toggle
      ) : (
        <div className={clsx(ROW_RULE, 'flex items-center')}>
          {toggle}
          {action}
        </div>
      )}
      {value.note !== undefined ? <p className="text-small text-muted px-2 pb-2">{value.note}</p> : null}
    </>
  );
}

/** The preset row of the Status card: same anatomy as a value row, with a computed count. */
export function PresetRow({
  facet,
  presetId,
  label,
  count,
  selected,
  onToggle,
}: {
  facet: FacetId;
  presetId: string;
  label: string;
  count: number;
  selected: boolean;
  onToggle: () => void;
}) {
  return (
    <ToggleButton
      isSelected={selected}
      isDisabled={count === 0 && !selected}
      onChange={onToggle}
      data-facet-row={`${facet}:${presetId}`}
      className={clsx(ROW, ROW_RULE)}
    >
      <span className="flex-1">{label}</span>
      <Count value={count} />
    </ToggleButton>
  );
}

function ModeToggle({ title, disabled, exclude, onModeChange }: { title: string; disabled: boolean; exclude: boolean; onModeChange: (exclude: boolean) => void }) {
  const group = (
    <ToggleGroup
      aria-label={`${title} filter mode`}
      selectionMode="single"
      disallowEmptySelection
      isDisabled={disabled}
      selectedKeys={[exclude ? 'exclude' : 'include']}
      onSelectionChange={(keys) => onModeChange(keys.has('exclude'))}
      className={clsx(disabled && 'pointer-events-none')}
    >
      <ToggleGroupItem id="include">Include</ToggleGroupItem>
      <ToggleGroupItem id="exclude">Exclude</ToggleGroupItem>
    </ToggleGroup>
  );
  if (!disabled) return group;
  return (
    <Tooltip content={MODE_HINT}>
      <Focusable>
        {/* A disabled control cannot take focus; this wrapper does, so keyboard users reach the reason. */}
        <span tabIndex={0} data-mode-disabled="" className="focus-visible:focus-ring inline-flex w-fit">
          {group}
          <span className="sr-only">{MODE_HINT}</span>
        </span>
      </Focusable>
    </Tooltip>
  );
}

export function FacetCard({
  id,
  title,
  chip,
  values,
  groups,
  preface,
  selected,
  exclude,
  onToggle,
  onModeChange,
  rowAction,
}: FacetCardProps) {
  const sections: readonly FacetGroup[] = groups ?? [{ title: '', values: values ?? [] }];
  return (
    <Disclosure id={id} data-facet={id} className="border-rule border-t first:border-t-0">
      {({ isExpanded }) => (
        <>
          <Heading level={3} className="m-0">
            <Button
              slot="trigger"
              className={clsx(
                'flex min-h-11 w-full items-center justify-between gap-3 px-2 text-start',
                'cursor-pointer hover-state:bg-panel-hover focus-state:focus-ring-inset',
              )}
            >
              <span className="type-eyebrow text-muted">{title}</span>
              <span className="text-small text-muted flex items-center gap-2">
                {!isExpanded && selected.length > 0 ? <span data-selected-count>{`${selected.length} selected`}</span> : null}
                <ChevronDown size={16} strokeWidth={1.5} aria-hidden="true" className={clsx(isExpanded && 'rotate-180')} />
              </span>
            </Button>
          </Heading>
          <DisclosurePanel>
            <div className="flex flex-col gap-3 pb-4">
              <div className="flex flex-col items-start gap-3 px-2">
                {chip}
                <ModeToggle title={title} disabled={selected.length === 0} exclude={exclude} onModeChange={onModeChange} />
              </div>
              <div className="flex flex-col">
                {preface}
                {sections.map((section) => (
                  <div key={section.title} role={section.title === '' ? undefined : 'group'} aria-label={section.title === '' ? undefined : section.title} className="flex flex-col">
                    {section.title === '' ? null : <p className="type-eyebrow text-muted px-2 pt-3 pb-2">{section.title}</p>}
                    {section.values.map((value) => (
                      <FacetRow
                        key={value.id}
                        facet={id}
                        value={value}
                        selected={selected.includes(value.id)}
                        onToggle={onToggle}
                        action={rowAction?.(value)}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </DisclosurePanel>
        </>
      )}
    </Disclosure>
  );
}
