import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { useState } from 'react';
import { LegacyBandToggles } from '@/components/audio/LegacyBandToggles';
import { BAND_TABLE, type BandId } from '@/features/instrument';

/**
 * LegacyBandToggles (LISTEN-04, 07-11): the legacy pill buttons, named by frequency from the one cited band table.
 */

const ALL = (): Set<BandId> => new Set(BAND_TABLE.map((band) => band.id));

function Harness({ initial, onToggle }: { initial: Set<BandId>; onToggle: (id: BandId) => void }) {
  const [selected, setSelected] = useState(initial);
  return (
    <LegacyBandToggles
      selected={selected}
      onToggle={(id) => {
        onToggle(id);
        setSelected((prev) => {
          const next = new Set(prev);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          return next;
        });
      }}
    />
  );
}

describe('LegacyBandToggles: the buttons', () => {
  it('renders two buttons in BAND_TABLE order with the cited labels, pressed when selected', () => {
    render(<LegacyBandToggles selected={new Set<BandId>(['high'])} onToggle={() => {}} />);
    const buttons = screen.getAllByRole('button');
    expect(buttons.map((button) => button.textContent)).toEqual(['Low, 50 to 800 Hz', 'High, 2 to 7 kHz']);
    expect(buttons.map((button) => button.getAttribute('aria-pressed'))).toEqual(['false', 'true']);
  });

  it('names no species, behaviour or guild and prints no closing parenthesis after a unit', () => {
    const { container } = render(<LegacyBandToggles selected={ALL()} onToggle={() => {}} />);
    const text = (container.textContent ?? '').toLowerCase();
    for (const word of ['fish', 'shrimp', 'grazing', 'parrotfish', 'chorus', 'mid']) {
      expect(text).not.toContain(word);
    }
    expect(text).not.toContain('hz)');
  });

  it('calls onToggle for a band that is not the last one', () => {
    const onToggle = vi.fn();
    render(<LegacyBandToggles selected={ALL()} onToggle={onToggle} />);
    fireEvent.click(screen.getByRole('button', { name: 'Low, 50 to 800 Hz' }));
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(onToggle).toHaveBeenCalledWith('low');
  });

  it('refuses the last band: no onToggle, still pressed, and "At least one band stays on." is announced', () => {
    const onToggle = vi.fn();
    render(<Harness initial={ALL()} onToggle={onToggle} />);
    fireEvent.click(screen.getByRole('button', { name: 'Low, 50 to 800 Hz' }));
    expect(onToggle).toHaveBeenCalledTimes(1);
    const high = screen.getByRole('button', { name: 'High, 2 to 7 kHz' });
    expect(high).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(high);
    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(high).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('status')).toHaveTextContent('At least one band stays on.');
  });
});

describe('LegacyBandToggles: the playing line', () => {
  it('says the whole recording plays when both bands are on', () => {
    render(<LegacyBandToggles selected={ALL()} onToggle={() => {}} />);
    expect(screen.getByText('Playing the whole recording (both bands on).')).toBeInTheDocument();
  });

  it('names the band alone when only Low is on', () => {
    render(<LegacyBandToggles selected={new Set<BandId>(['low'])} onToggle={() => {}} />);
    expect(screen.getByText('Playing Low, 50 to 800 Hz only.')).toBeInTheDocument();
  });

  it('names the band alone when only High is on', () => {
    render(<LegacyBandToggles selected={new Set<BandId>(['high'])} onToggle={() => {}} />);
    expect(screen.getByText('Playing High, 2 to 7 kHz only.')).toBeInTheDocument();
  });
});

describe('LegacyBandToggles: the citation line', () => {
  it('reads "Bands from Lamont et al. 2021 and Williams et al. 2022." with each study linked to its DOI', () => {
    const { container } = render(<LegacyBandToggles selected={ALL()} onToggle={() => {}} />);
    const line = container.querySelector('[data-legacy-band-citation]') as HTMLElement;
    expect(line).toHaveTextContent('Bands from Lamont et al. 2021 and Williams et al. 2022.');
    const links = within(line).getAllByRole('link');
    expect(links).toHaveLength(2);
    expect(links[0].getAttribute('href')).toMatch(/10\.1111\/1365-2664\.14089$/);
    expect(links[1].getAttribute('href')).toMatch(/10\.1016\/j\.ecolind\.2022\.108986$/);
    for (const link of links) {
      expect(link.getAttribute('href')).toMatch(/^https:\/\/doi\.org\//);
      expect(link.getAttribute('rel')).toBe('noopener noreferrer');
    }
  });

  it('uses no instrument class on the legacy lines', () => {
    const { container } = render(<LegacyBandToggles selected={ALL()} onToggle={() => {}} />);
    const classes = Array.from(container.querySelectorAll('[class]'))
      .map((element) => element.getAttribute('class'))
      .join(' ');
    expect(classes).not.toMatch(/\b(text-accent|bg-ground|text-muted|text-body|text-ink|bg-well)\b/);
  });
});
