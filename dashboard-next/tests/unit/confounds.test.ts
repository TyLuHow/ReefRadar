/**
 * Confounds (07-24, LISTEN-07, UI-SPEC "Confounds block"). The facts are built from the committed audio
 * manifest and the committed contract sites file, so no coordinate, time or dataset is typed here except
 * where a test needs an input the real data does not hold (and then the expected text is derived from it).
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CLOSING_LINE,
  TIMEZONE_LINE,
  confoundLines,
  countryForSite,
  diffClips,
  formatDistance,
  haversineKm,
  type ClipFacts,
} from '@/features/instrument';
import { getExcerpt } from '@/lib/audio-manifest';

interface SiteRow {
  site_id: string;
  country: string;
  location_label: string;
  latitude: number;
  longitude: number;
  dataset_name: string;
}

const SITES = (
  JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'contracts', 'bucket', 'v1', 'sites.json'), 'utf8')) as {
    sites: SiteRow[];
  }
).sites;

const site = (siteId: string): SiteRow => {
  const found = SITES.find((row) => row.site_id === siteId);
  if (found === undefined) throw new Error(`no contract site ${siteId}`);
  return found;
};

const SLOTS = ['A', 'B', 'C'] as const;

/** Facts for excerpts, in slot order, from the manifest and the contract. */
function factsFor(excerptIds: string[]): ClipFacts[] {
  return excerptIds.map((excerptId, index) => {
    const excerpt = getExcerpt(excerptId);
    const row = site(excerpt.site_id);
    return {
      slot: SLOTS[index]!,
      excerptId,
      siteId: excerpt.site_id,
      country: row.country,
      placeLabel: row.location_label,
      lat: row.latitude,
      lon: row.longitude,
      recordedAt: excerpt.recorded_at_recorder_clock,
      datasetName: row.dataset_name,
    };
  });
}

const textOf = (facts: ClipFacts[]) => confoundLines(diffClips(facts)).map((line) => line.text);

describe('diffClips: the four ladder clips of one minute (one place group)', () => {
  const facts = factsFor(['ind_D1_20220907_120000', 'ind_N1_20220907_120000', 'ind_R1_20220907_120000', 'ind_H1_20220907_120000']);
  const result = diffClips(facts);

  it('says place, date, time of day and dataset are the same, with the computed largest distance', () => {
    expect(result.place.differs).toBe(false);
    expect(result.date.differs).toBe(false);
    expect(result.time.differs).toBe(false);
    expect(result.dataset.differs).toBe(false);
    expect(result.multiCountry).toBe(false);

    let largest = 0;
    for (const a of facts) for (const b of facts) largest = Math.max(largest, haversineKm({ lat: a.lat!, lon: a.lon! }, { lat: b.lat!, lon: b.lon! }));
    expect(result.place.distanceKm).toBeCloseTo(largest, 9);

    const lines = textOf(facts);
    expect(lines[0]).toBe(`Same place group: ${site('ind_D1').location_label}. Different sites, up to ${formatDistance(largest)} apart.`);
    expect(lines[1]).toBe(`Same date: ${getExcerpt('ind_D1_20220907_120000').recorded_at_recorder_clock.slice(0, 10)}.`);
    expect(lines[2]).toBe('Same time of day: 12:00 on the recorder clock.');
    expect(lines[3]).toBe('Same dataset: MARRS.');
  });

  it('prints no timezone line for one country, and always ends with the other-reasons sentence', () => {
    const lines = textOf(facts);
    expect(lines).not.toContain(TIMEZONE_LINE);
    expect(lines.at(-1)).toBe(CLOSING_LINE);
    expect(lines).toHaveLength(5);
  });

  it('the default trio shares one date and hour and differs only by site', () => {
    const trio = factsFor(['ind_H1_20220830_120000', 'ind_D1_20220830_120000', 'ind_R1_20220830_120000']);
    const lines = textOf(trio);
    expect(lines[0]).toMatch(/^Same place group: .*Different sites, up to .* apart\.$/);
    expect(lines[1]).toBe('Same date: 2022-08-30.');
    expect(lines[2]).toBe('Same time of day: 12:00 on the recorder clock.');
  });
});

describe('diffClips: same day, different hour', () => {
  const base = factsFor(['ind_H1_20220830_120000', 'ind_D1_20220830_120000', 'ind_R1_20220830_120000']);
  // The committed excerpts all sit at 12:00; the hours here are the inputs, and the expected text is read back from them.
  const facts: ClipFacts[] = [
    { ...base[0]!, recordedAt: '2022-08-30T06:15:00' },
    { ...base[1]!, recordedAt: '2022-08-30T12:00:00' },
    { ...base[2]!, recordedAt: '2022-08-30T18:45:00' },
  ];

  it('differs only in time of day and lists every slot HH:MM', () => {
    const result = diffClips(facts);
    expect(result.date.differs).toBe(false);
    expect(result.time.differs).toBe(true);
    expect(result.time.values).toEqual([
      { slot: 'A', value: '06:15' },
      { slot: 'B', value: '12:00' },
      { slot: 'C', value: '18:45' },
    ]);
    expect(textOf(facts)[2]).toBe('Time of day differs: A 06:15, B 12:00, C 18:45 (recorder clock).');
  });

  it('two clips recorded in the same minute report the same date and time of day', () => {
    const [a, b] = [
      { ...base[0]!, recordedAt: '2022-09-07T12:00:05' },
      { ...base[1]!, recordedAt: '2022-09-07T12:00:50' },
    ];
    const lines = textOf([a!, b!]);
    expect(lines[1]).toBe('Same date: 2022-09-07.');
    expect(lines[2]).toBe('Same time of day: 12:00 on the recorder clock.');
  });
});

describe('diffClips: two countries', () => {
  const facts = factsFor(['ind_H1_20220830_120000', 'aus_H1_20230208_120000']);

  it('names each slot country, sets multiCountry and prints the timezone line', () => {
    const result = diffClips(facts);
    expect(result.place.differs).toBe(true);
    expect(result.multiCountry).toBe(true);
    const lines = textOf(facts);
    expect(lines[0]).toBe(`Place differs: A ${site('ind_H1').country}, B ${site('aus_H1').country}.`);
    expect(lines[1]).toBe('Date differs: A 2022-08-30, B 2023-02-08.');
    expect(lines).toContain(TIMEZONE_LINE);
    expect(lines.indexOf(TIMEZONE_LINE)).toBeLessThan(lines.indexOf(CLOSING_LINE));
  });

  it('countryForSite names the country from the id prefix, before the contract has loaded', () => {
    for (const row of SITES) {
      // Every contract site's own country is what the prefix gives, so the offline fallback never disagrees with the data.
      expect(countryForSite(row.site_id)).toBe(row.country);
    }
  });
});

describe('diffClips: mixed datasets', () => {
  const base = factsFor(['ind_H1_20220830_120000', 'ind_D1_20220830_120000']);
  const facts: ClipFacts[] = [base[0]!, { ...base[1]!, datasetName: 'CoralSoundExplorer' }];

  it('says the dataset differs with both names in slot order', () => {
    expect(diffClips(facts).dataset.differs).toBe(true);
    expect(textOf(facts)[3]).toBe(`Dataset differs: A ${base[0]!.datasetName}, B CoralSoundExplorer.`);
  });

  it('an unknown dataset name is said, not guessed', () => {
    const lines = textOf([base[0]!, { ...base[1]!, datasetName: null }]);
    expect(lines[3]).toBe('Dataset not available.');
  });
});

describe('diffClips: a clip with no coordinates', () => {
  const base = factsFor(['ind_H1_20220830_120000', 'ind_D1_20220830_120000']);

  it("says 'Distance not available.' and never invents a distance", () => {
    const facts: ClipFacts[] = [base[0]!, { ...base[1]!, lat: null, lon: null }];
    const result = diffClips(facts);
    expect(result.place.distanceKm).toBeNull();
    expect(textOf(facts)[0]).toBe(`Same place group: ${base[0]!.placeLabel}. Distance not available.`);
  });

  it('the contract not loaded yet: the country comes from the id, the place group is the country, no distance', () => {
    const facts: ClipFacts[] = base.map((fact) => ({ ...fact, placeLabel: null, lat: null, lon: null, datasetName: null }));
    const lines = textOf(facts);
    expect(lines[0]).toBe(`Same place group: ${base[0]!.country}. Distance not available.`);
  });

  it('two excerpts of one site are the same site, not different sites', () => {
    const facts: ClipFacts[] = [base[0]!, { ...base[0]!, slot: 'B', excerptId: 'another_excerpt', recordedAt: '2022-09-07T12:00:00' }];
    expect(textOf(facts)[0]).toBe(`Same site: ${base[0]!.siteId}.`);
    expect(textOf(facts)[1]).toBe('Date differs: A 2022-08-30, B 2022-09-07.');
  });
});

describe('formatDistance', () => {
  it('prints metres rounded to 10 m under 2 km and one-decimal km from 2 km', () => {
    expect(formatDistance(1.0634)).toBe('1,060 m');
    expect(formatDistance(1.999)).toBe('2,000 m');
    expect(formatDistance(2.0)).toBe('2.0 km');
    expect(formatDistance(12.44)).toBe('12.4 km');
  });
});

describe('confoundLines: order and values', () => {
  it('lists Place, Date, Time of day, Dataset in that order, values in slot order, every value from the inputs', () => {
    const base = factsFor(['ind_H1_20220830_120000', 'aus_H1_20230208_120000', 'mex_R1_20230529_120000']);
    const facts: ClipFacts[] = [
      { ...base[0]!, recordedAt: '2019-03-04T05:06:07', datasetName: 'First' },
      { ...base[1]!, recordedAt: '2020-05-06T07:08:09', datasetName: 'Second' },
      { ...base[2]!, recordedAt: '2021-07-08T09:10:11', datasetName: 'Third' },
    ];
    const lines = confoundLines(diffClips(facts));
    expect(lines.map((line) => line.key)).toEqual(['place', 'date', 'time', 'dataset', 'timezone', 'closing']);
    expect(lines[0]!.text).toBe(`Place differs: A ${base[0]!.country}, B ${base[1]!.country}, C ${base[2]!.country}.`);
    expect(lines[1]!.text).toBe('Date differs: A 2019-03-04, B 2020-05-06, C 2021-07-08.');
    expect(lines[2]!.text).toBe('Time of day differs: A 05:06, B 07:08, C 09:10 (recorder clock).');
    expect(lines[3]!.text).toBe('Dataset differs: A First, B Second, C Third.');
  });
});
