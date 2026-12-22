/**
 * BandControls (07-10, LISTEN-04): the band toggle over the one band table with its playing line, citation line,
 * region notes disclosure, gap sentence and one-band level note. Every number is read from the table or the
 * citation records, never typed here.
 */
import { useState } from 'react';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BAND_TABLE, BandControls, formatBandRange, type BandId, type RegionId } from '@/features/instrument';
import { getCitation } from '@/lib/citations';

const ALL = new Set<BandId>(BAND_TABLE.map((band) => band.id));
const [LOW, HIGH] = BAND_TABLE;

function Harness({
  initial = ALL,
  regionIds = ['south_sulawesi'],
  levelMatched,
  onChange,
}: {
  initial?: ReadonlySet<BandId>;
  regionIds?: readonly RegionId[];
  levelMatched?: boolean;
  onChange?: (next: Set<BandId>) => void;
}) {
  const [selected, setSelected] = useState<ReadonlySet<BandId>>(initial);
  return (
    <BandControls
      selected={selected}
      nyquistHz={8000}
      regionIds={regionIds}
      levelMatched={levelMatched}
      onChange={(next) => {
        setSelected(next);
        onChange?.(next);
      }}
    />
  );
}

afterEach(() => {
  vi.useRealTimers();
});

describe('BandControls: the playing line', () => {
  it('reads the whole recording when both bands are on', () => {
    render(<Harness />);
    expect(screen.getByTestId('band-playing-line')).toHaveTextContent('Playing the whole recording (both bands on).');
  });

  it('names the one band from the table when only Low is on', () => {
    render(<Harness initial={new Set<BandId>(['low'])} />);
    expect(screen.getByTestId('band-playing-line')).toHaveTextContent(`Playing ${LOW!.label}, ${formatBandRange(LOW!.lowHz, LOW!.highHz)} only.`);
    expect(screen.getByTestId('band-playing-line')).toHaveTextContent('Playing Low, 50 to 800 Hz only.');
  });

  it('names the one band from the table when only High is on', () => {
    render(<Harness initial={new Set<BandId>(['high'])} />);
    expect(screen.getByTestId('band-playing-line')).toHaveTextContent('Playing High, 2 to 7 kHz only.');
  });

  it('is a polite live region and the group is described by it, and the default Phase 4 help line is gone', () => {
    render(<Harness />);
    const line = screen.getByTestId('band-playing-line');
    expect(line).toHaveAttribute('aria-live', 'polite');
    const group = screen.getByRole('toolbar', { name: 'Frequency bands to play' });
    expect(group.getAttribute('aria-describedby')).toBeTruthy();
    expect(document.getElementById(group.getAttribute('aria-describedby')!)).toContainElement(line);
    expect(screen.queryByText('Playing the selected bands. At least one band stays on.')).not.toBeInTheDocument();
  });

  it('follows a press: turning Low off leaves High alone', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: 'Low, 50 to 800 Hz' }));
    expect([...onChange.mock.calls[0]![0]]).toEqual(['high']);
    expect(screen.getByTestId('band-playing-line')).toHaveTextContent('Playing High, 2 to 7 kHz only.');
  });
});

describe('BandControls: the citation line', () => {
  it('reads "Bands from A and B." with each name linked to its DOI', () => {
    render(<Harness />);
    const line = screen.getByTestId('band-citation');
    expect(line).toHaveTextContent('Bands from Lamont et al. 2021 and Williams et al. 2022.');
    const links = within(line).getAllByRole('link');
    expect(links).toHaveLength(2);
    for (const id of ['lamont2021', 'williams2022']) {
      const link = links.find((node) => node.getAttribute('data-citation-id') === id)!;
      expect(link).toHaveAttribute('href', `https://doi.org/${getCitation(id).doi}`);
      expect(link).toHaveTextContent(getCitation(id).short);
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    }
  });
});

describe('BandControls: the notes disclosure', () => {
  it('is a native details named for what published studies report, closed by default', () => {
    render(<Harness />);
    const details = screen.getByTestId('band-notes') as HTMLDetailsElement;
    expect(details.tagName).toBe('DETAILS');
    expect(details.open).toBe(false);
    expect(within(details).getByText('What published studies report in each band').tagName).toBe('SUMMARY');
  });

  it('holds the gap sentence, computed from the table', () => {
    render(<Harness />);
    const gap = formatBandRange(LOW!.highHz, HIGH!.lowHz);
    expect(screen.getByTestId('band-gap')).toHaveTextContent(`Both bands on plays everything, including ${gap}, which neither band covers.`);
    expect(screen.getByTestId('band-gap')).toHaveTextContent('including 800 Hz to 2 kHz,');
  });

  it('lists one RegionNotes block per distinct region id, in order, with the cannot-show line in each', () => {
    render(<Harness regionIds={['south_sulawesi', 'maldives', 'south_sulawesi']} />);
    const blocks = screen.getAllByTestId('region-notes');
    expect(blocks.map((node) => node.getAttribute('data-region-id'))).toEqual(['south_sulawesi', 'maldives']);
    expect(screen.getAllByTestId('region-cannot-show')).toHaveLength(2);
  });

  it('wraps its sentences: nothing in the lines or the disclosure is truncated', () => {
    const { container } = render(<Harness initial={new Set<BandId>(['low'])} levelMatched />);
    const truncating = container.querySelectorAll('.truncate, .line-clamp-1, .line-clamp-2, .line-clamp-3, .text-ellipsis, .whitespace-nowrap');
    expect(truncating).toHaveLength(0);
  });
});

describe('BandControls: the band level note', () => {
  const NOTE = 'Level matching was measured on the whole recording. One band alone sounds quieter than the whole.';

  it('appears on a level-matched surface with one band selected', () => {
    render(<Harness initial={new Set<BandId>(['high'])} levelMatched />);
    expect(screen.getByTestId('band-level-note')).toHaveTextContent(NOTE);
  });

  it('is absent with both bands on, and absent on a surface that is not level matched', () => {
    const { unmount } = render(<Harness levelMatched />);
    expect(screen.queryByTestId('band-level-note')).not.toBeInTheDocument();
    unmount();
    render(<Harness initial={new Set<BandId>(['high'])} />);
    expect(screen.queryByTestId('band-level-note')).not.toBeInTheDocument();
  });
});

describe('BandControls: at least one band stays on', () => {
  it('refuses to turn off the last band: it stays pressed, nothing is reported, and the live region says so', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness initial={new Set<BandId>(['high'])} onChange={onChange} />);
    const high = screen.getByRole('button', { name: 'High, 2 to 7 kHz' });
    await user.click(high);
    expect(high).toHaveAttribute('aria-pressed', 'true');
    expect(onChange).not.toHaveBeenCalled();
    const live = document.querySelector('[data-live-region="band-refusal"]')!;
    expect(live).toHaveAttribute('aria-live', 'polite');
    expect(live).toHaveTextContent('At least one band stays on.');
    expect(screen.getByTestId('band-playing-line')).toHaveTextContent('Playing High, 2 to 7 kHz only.');
  });

  it('says it for the keyboard too (Space on the only pressed segment)', async () => {
    const user = userEvent.setup();
    render(<Harness initial={new Set<BandId>(['low'])} />);
    screen.getByRole('button', { name: 'Low, 50 to 800 Hz' }).focus();
    await user.keyboard(' ');
    expect(document.querySelector('[data-live-region="band-refusal"]')).toHaveTextContent('At least one band stays on.');
    expect(screen.getByRole('button', { name: 'Low, 50 to 800 Hz' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('does not say it when a press turns a band off with the other still on, or presses the unpressed one', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole('button', { name: 'Low, 50 to 800 Hz' }));
    expect(document.querySelector('[data-live-region="band-refusal"]')).toHaveTextContent('');
    await user.click(screen.getByRole('button', { name: 'Low, 50 to 800 Hz' }));
    expect(document.querySelector('[data-live-region="band-refusal"]')).toHaveTextContent('');
  });

  it('clears the announcement after a few seconds so the next refusal is announced again', () => {
    vi.useFakeTimers();
    render(<Harness initial={new Set<BandId>(['high'])} />);
    const high = screen.getByRole('button', { name: 'High, 2 to 7 kHz' });
    act(() => {
      high.click();
    });
    expect(document.querySelector('[data-live-region="band-refusal"]')).toHaveTextContent('At least one band stays on.');
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(document.querySelector('[data-live-region="band-refusal"]')).toHaveTextContent('');
  });
});
