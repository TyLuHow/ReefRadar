import { fireEvent, render, screen } from '@testing-library/react';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import {
  ReefDayPicture,
  clockX,
  dayHeight,
  dayLayout,
  frequencyY,
  hourAsExcerpt,
  hourAt,
  hourLabel,
  hourWidth,
  hourX,
  isReefDayManifest,
  crackleRange,
  daylightHours,
  minuteX,
  rowAt,
  rowY,
  type ReefDayManifest,
} from '@/features/reef-day';
import { rangeSentence } from '@/features/reef-day/ReefDay';

const PUBLIC = path.resolve(__dirname, '../../public');
const manifest = JSON.parse(fs.readFileSync(path.join(PUBLIC, 'reef-day/20220908/manifest.json'), 'utf8')) as ReefDayManifest;
const sha = (file: string) => crypto.createHash('sha256').update(fs.readFileSync(path.join(PUBLIC, file))).digest('hex');

describe('the reef-day record', () => {
  it('is four reefs with 24 hours each, and every served file is the one the manifest names', () => {
    expect(isReefDayManifest(manifest)).toBe(true);
    expect(manifest.sites.map((s) => [s.site_id, s.status])).toEqual([
      ['ind_D1', 'degraded'],
      ['ind_N1', 'restored_early'],
      ['ind_R1', 'restored_mid'],
      ['ind_H1', 'healthy'],
    ]);
    for (const site of manifest.sites) {
      expect(site.hours.map((h) => h.hour)).toEqual(Array.from({ length: 24 }, (_, i) => i));
      expect(sha(site.image)).toBe(site.image_sha256);
      for (const hour of site.hours) expect(sha(hour.url_path)).toBe(hour.excerpt_sha256);
    }
  });

  it('refuses a record in another form', () => {
    expect(isReefDayManifest(null)).toBe(false);
    expect(isReefDayManifest({ ...manifest, schema: 'reef-day/2' })).toBe(false);
    expect(isReefDayManifest({ ...manifest, sites: [] })).toBe(false);
    expect(isReefDayManifest({ ...manifest, sites: [{ ...manifest.sites[0], hours: manifest.sites[0].hours.slice(1) }] })).toBe(false);
  });

  it('backs the headline and the intro: at every site the high band peaks at 06:00 and bottoms out at 14:00', () => {
    const range = crackleRange(manifest);
    expect(range.map((r) => [r.strongest, r.weakest])).toEqual(Array(4).fill([6, 14]));
    expect(rangeSentence(range)).toBe('At every site the sound from 2 to 7 kHz was strongest in the 06:00 minute and weakest at 14:00, by 8 to 14 dB.');
    expect(rangeSentence([{ ...range[0], strongest: 5 }, ...range.slice(1)])).not.toContain('every site');
  });

  it('puts the 18:00 minute in daylight: it ends before the 18:02 sunset', () => {
    expect(daylightHours(manifest.sun)).toEqual([6, 18]);
  });

  it('gives an hour the source facts of its own file', () => {
    const site = manifest.sites[3];
    const excerpt = hourAsExcerpt(manifest, site, site.hours[19]);
    expect(excerpt).toMatchObject({ site_id: 'ind_H1', recorded_at_recorder_clock: '2022-09-08T19:00:00', url_path: '/audio/reef-day/20220908/ind_H1_19.wav', gain_db: 0, duration_s: 10 });
  });
});

describe('the layout', () => {
  const layout = dayLayout(1440, 4);

  it('fills the width with 24 equal columns and fits the four strips', () => {
    expect(hourX(layout, 23) + hourWidth(layout)).toBeCloseTo(1440);
    expect(rowY(layout, 3) + layout.rowHeight + layout.notes).toBe(dayHeight(layout));
  });

  it.each([320, 390, 768, 1440, 2560])('finds the same hour and reef again from the middle of each cell at %i px', (width) => {
    const l = dayLayout(width, 4);
    for (let h = 0; h < 24; h++) expect(hourAt(l, hourX(l, h) + hourWidth(l) / 2)).toBe(h);
    for (let r = 0; r < 4; r++) expect(rowAt(l, rowY(l, r) + l.rowHeight / 2)).toBe(r);
  });

  it('clamps outside the picture, and the ruler is no reef', () => {
    expect(hourAt(layout, -20)).toBe(0);
    expect(hourAt(layout, 9999)).toBe(23);
    expect(rowAt(layout, 3)).toBeNull();
    expect(rowAt(layout, 9999)).toBe(3);
  });

  it('places clock times, seconds and frequencies', () => {
    expect(clockX(layout, '06:30')).toBeCloseTo(hourX(layout, 6) + hourWidth(layout) / 2);
    expect(clockX(layout, 'soon')).toBeNaN();
    expect(minuteX(layout, 6, 30)).toBeCloseTo(hourX(layout, 6) + hourWidth(layout) / 2);
    expect(frequencyY(layout, 1, 8000, 50, 8000)).toBeCloseTo(rowY(layout, 1));
    expect(frequencyY(layout, 1, 50, 50, 8000)).toBeCloseTo(rowY(layout, 1) + layout.rowHeight);
    // mel(1000) = 1000: a published anchor of the scale.
    expect(frequencyY(layout, 0, 1000, 50, 8000)).toBeCloseTo(rowY(layout, 0) + ((2840.02 - 999.99) / (2840.02 - 77.75)) * layout.rowHeight, 1);
    expect(hourLabel(5)).toBe('05:00');
  });
});

describe('the picture as a control', () => {
  beforeAll(() => {
    vi.stubGlobal('ResizeObserver', class {
      observe() {}
      disconnect() {}
    });
  });

  function setup(row = 3, hour = 19) {
    const onMove = vi.fn();
    const onSettle = vi.fn();
    const onActivate = vi.fn();
    render(<ReefDayPicture manifest={manifest} row={row} hour={hour} playing={false} second={25} heard={{ from: 25, to: 35 }} onMove={onMove} onSettle={onSettle} onActivate={onActivate} />);
    return { slider: screen.getByRole('slider'), onMove, onSettle, onActivate };
  }

  it('says the hour and the reef in words', () => {
    const { slider } = setup();
    expect(slider).toHaveAttribute('aria-valuenow', '19');
    expect(slider).toHaveAttribute('aria-valuetext', '19:00, Healthy site, ind_H1');
  });

  it('moves by keyboard, stops at the ends, and Enter plays', () => {
    const { slider, onMove, onSettle, onActivate } = setup(3, 23);
    fireEvent.keyDown(slider, { key: 'ArrowLeft' });
    fireEvent.keyDown(slider, { key: 'ArrowRight' });
    fireEvent.keyDown(slider, { key: 'ArrowUp' });
    fireEvent.keyDown(slider, { key: 'ArrowDown' });
    fireEvent.keyDown(slider, { key: 'Home' });
    expect(onMove.mock.calls).toEqual([
      [3, 22],
      [3, 23],
      [2, 23],
      [3, 23],
      [3, 0],
    ]);
    fireEvent.keyDown(slider, { key: 'Enter' });
    expect(onActivate).toHaveBeenCalledTimes(1);
    expect(onSettle).not.toHaveBeenCalled();
  });

  it('leaves browser shortcuts alone', () => {
    const { slider, onMove } = setup();
    fireEvent.keyDown(slider, { key: 'ArrowLeft', altKey: true });
    fireEvent.keyDown(slider, { key: 'a' });
    expect(onMove).not.toHaveBeenCalled();
  });
});
