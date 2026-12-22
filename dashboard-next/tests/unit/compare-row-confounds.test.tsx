/**
 * CompareRow's confound markers and per-row source line (07-24, LISTEN-07, LISTEN-02). The differing part of
 * the recorded line is set in semibold (weight, never colour alone) and a row's `footer` sits under its well.
 * An error-state row is used so no canvas is needed; the identity block and the footer are the same.
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CompareRow, SourceLine, excerptIdentity, recordedLine } from '@/features/instrument';
import { getExcerpt } from '@/lib/audio-manifest';

const H1 = getExcerpt('ind_H1_20220830_120000');

describe('CompareRow differing fields', () => {
  it('keeps the whole recorded sentence unchanged when nothing differs', () => {
    const { container } = render(<CompareRow slot="A" state="error" identity={excerptIdentity(H1)} />);
    const line = container.querySelector('[data-recorded-line]');
    expect(line?.textContent).toBe(recordedLine(H1.recorded_at_recorder_clock));
    expect(container.querySelector('[data-recorded-line] .font-semibold')).toBeNull();
  });

  it('sets the date part in semibold when the date differs, and only the date', () => {
    const { container } = render(<CompareRow slot="A" state="error" identity={excerptIdentity(H1)} differs={{ date: true }} />);
    const line = container.querySelector('[data-recorded-line]')!;
    expect(line.textContent).toBe(recordedLine(H1.recorded_at_recorder_clock));
    const strong = [...line.querySelectorAll('.font-semibold')];
    expect(strong.map((node) => node.textContent)).toEqual([H1.recorded_at_recorder_clock.slice(0, 10)]);
  });

  it('sets the time part in semibold when the time of day differs', () => {
    const { container } = render(<CompareRow slot="B" state="error" identity={excerptIdentity(H1)} differs={{ time: true }} />);
    const strong = [...container.querySelectorAll('[data-recorded-line] .font-semibold')];
    expect(strong.map((node) => node.textContent)).toEqual([H1.recorded_at_recorder_clock.slice(11, 16)]);
  });

  it('sets the site id in semibold when the place differs', () => {
    const { container } = render(<CompareRow slot="A" state="error" identity={excerptIdentity(H1)} differs={{ place: true }} />);
    expect(container.querySelector('[data-site-id]')?.className).toContain('font-semibold');
  });
});

describe('CompareRow footer', () => {
  it("renders the row's own source line under its well", () => {
    const { container } = render(<CompareRow slot="A" state="error" identity={excerptIdentity(H1)} footer={<SourceLine excerpt={H1} />} />);
    const footer = container.querySelector('[data-row-footer]');
    expect(footer).not.toBeNull();
    expect(footer?.querySelector('[data-source-line]')?.getAttribute('data-site')).toBe(H1.site_id);
    // The source line follows the well, inside the same column.
    const well = footer!.querySelector('[data-compare-well-state="error"]')!;
    const line = footer!.querySelector('[data-source-line]')!;
    expect(well.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('rows without a footer render no footer wrapper', () => {
    const { container } = render(<CompareRow slot="A" state="error" identity={excerptIdentity(H1)} />);
    expect(container.querySelector('[data-row-footer]')).toBeNull();
    expect(screen.getAllByText(/Retry/).length).toBeGreaterThan(0);
  });
});
