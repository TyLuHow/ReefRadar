import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import fs from 'node:fs';
import path from 'node:path';

const setCrossfade = vi.fn();
const hookState = vi.hoisted(() => ({ selectedLocation: null as unknown }));

vi.mock('@/components/experience/useLocationAudio', () => ({
  useLocationAudio: () => ({
    isPlaying: false,
    currentTime: 0,
    duration: 0,
    analyserNode: null,
    loadState: 'idle',
    handlePlayPause: vi.fn(),
    crossfade: 0.3,
    setCrossfade,
    activeBands: new Set(['low', 'high']),
    toggleBand: vi.fn(),
    locations: [],
    selectedLocation: hookState.selectedLocation,
    setSelectedLocation: vi.fn(),
    leftTrack: 'healthy',
    rightTrack: 'degraded',
    setLeftTrack: vi.fn(),
    setRightTrack: vi.fn(),
    setTracks: vi.fn(),
  }),
}));

import { LocationCompare } from '@/components/experience/LocationCompare';

describe('LocationCompare crossfader', () => {
  beforeEach(() => {
    setCrossfade.mockClear();
    hookState.selectedLocation = null;
  });

  it('shows a static crossfader-slider at the hook value before any audio is loaded', () => {
    const { container } = render(<LocationCompare onGoLanding={() => {}} onGoDemo={() => {}} />);
    const slider = container.querySelector('input[type="range"]') as HTMLInputElement;
    expect(slider).not.toBeNull();
    expect(slider.classList.contains('crossfader-slider')).toBe(true);
    expect(slider.value).toBe('0.3');
    expect(slider.disabled).toBe(false);
  });

  it('moving the slider calls audio.setCrossfade exactly once and nothing else', () => {
    const { container } = render(<LocationCompare onGoLanding={() => {}} onGoDemo={() => {}} />);
    const slider = container.querySelector('input[type="range"]') as HTMLInputElement;
    fireEvent.change(slider, { target: { value: '0.7' } });
    expect(setCrossfade).toHaveBeenCalledTimes(1);
    expect(setCrossfade).toHaveBeenCalledWith(0.7);
    expect(screen.getByText('Crossfade')).toBeInTheDocument();
  });

  it('names the two cited bands by frequency and cites the studies (07-11)', () => {
    render(<LocationCompare onGoLanding={() => {}} onGoDemo={() => {}} />);
    expect(screen.getByRole('button', { name: 'Low, 50 to 800 Hz' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'High, 2 to 7 kHz' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('button', { name: /^Mid/ })).toBeNull();
    expect(screen.getByText('Playing the whole recording (both bands on).')).toBeInTheDocument();
    expect(screen.getByText('Bands from', { exact: false })).toHaveTextContent('Bands from Lamont et al. 2021 and Williams et al. 2022.');
  });

  it('shows one source line per playing clip under its description (07-11)', () => {
    hookState.selectedLocation = {
      id: 'ind',
      name: 'Indonesia',
      region: 'South Sulawesi',
      coordinates: { lat: 0, lon: 0 },
      available: ['healthy', 'degraded'],
      files: {},
      description: 'Two MARRS sites.',
      excerpts: {
        healthy: {
          excerpt_id: 'ind_H1_20220830_120000',
          site_id: 'ind_H1',
          recorded_at: '2022-08-30T12:00:00',
          time_of_day: '12:00',
          label_definition: 'Healthy as defined by MARRS.',
        },
        degraded: {
          excerpt_id: 'ind_D1_20220830_120000',
          site_id: 'ind_D1',
          recorded_at: '2022-08-30T12:00:00',
          time_of_day: '12:00',
          label_definition: 'Degraded as defined by MARRS.',
        },
      },
    };
    const { container } = render(<LocationCompare onGoLanding={() => {}} onGoDemo={() => {}} />);
    const lines = Array.from(container.querySelectorAll('[data-source-line]'));
    expect(lines).toHaveLength(2);
    expect(lines.map((line) => line.getAttribute('data-site'))).toEqual(['ind_H1', 'ind_D1']);
    for (const line of lines) {
      const text = line.textContent ?? '';
      expect(text).toContain('MARRS');
      expect(text).toContain('on the recorder clock (timezone unverified)');
      expect(text).toContain('10.5522/04/29958062');
      expect(text).toContain('CC BY 4.0');
    }
  });

  it('imports nothing from the client stores', () => {
    const file = path.resolve(__dirname, '../../src/components/experience/LocationCompare.tsx');
    const text = fs.readFileSync(file, 'utf8');
    expect(text).not.toMatch(/@\/stores/);
  });
});
