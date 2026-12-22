// @vitest-environment node
/**
 * Region sound sources (07-03, LISTEN-04, threat T-07-07). The mapping from a site to its region, the
 * citations behind every note, the reading depth each attribution rests on and the wording rules.
 *
 * The notes are published scientific claims. These guards keep them as attribution from the literature:
 * every named animal group and frequency figure cites a reference that resolves, a frequency figure always
 * rests on a source read in full, a preprint is never presented as peer reviewed, and no note says what a
 * recording contains.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { BAND_TABLE } from '@/features/instrument/band-table';
import {
  CANNOT_SHOW_LINE,
  REGION_ATTRIBUTION_LEAD,
  REGION_REFERENCES,
  REGION_SOURCES,
  regionIdForSite,
  type RegionBandNote,
  type RegionId,
} from '@/features/instrument/region-sources';
import { safeHttpsUrl } from '@/features/instrument/safe-url';

const REPO_ROOT = path.resolve(__dirname, '..', '..', '..');
const DASHBOARD_ROOT = path.resolve(__dirname, '..', '..');

const REGION_IDS: readonly RegionId[] = [
  'south_sulawesi',
  'great_barrier_reef',
  'mexican_caribbean',
  'florida_keys',
  'society_islands',
  'maldives',
  'kenya_coast',
];

function contractSiteIds(): string[] {
  const root = path.join(REPO_ROOT, 'contracts', 'bucket');
  const ids: string[] = [];
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory() || !/^v\d+$/.test(entry.name)) continue;
    const file = path.join(root, entry.name, 'sites.json');
    if (!fs.existsSync(file)) continue;
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8')) as { sites: { site_id: string }[] };
    for (const site of parsed.sites) ids.push(site.site_id);
  }
  return ids;
}

function manifestSiteIds(): string[] {
  const parsed = JSON.parse(fs.readFileSync(path.join(DASHBOARD_ROOT, 'src', 'data', 'audio-manifest.json'), 'utf8')) as {
    excerpts: { site_id: string }[];
  };
  return parsed.excerpts.map((excerpt) => excerpt.site_id);
}

/** Every string a note carries: what it is attributed to and the clause that qualifies it. */
function noteText(note: RegionBandNote): string {
  return `${note.attributedTo} ${note.detail ?? ''}`;
}

/** Every string a region shows, notes included. */
function regionText(regionId: RegionId): string {
  const region = REGION_SOURCES[regionId]!;
  return [region.studiedPlaces, region.siteNote ?? '', ...region.notes.map(noteText)].join('\n');
}

const allNotes = REGION_IDS.flatMap((id) => (REGION_SOURCES[id]?.notes ?? []).map((note) => ({ regionId: id, note })));

/** A figure followed by Hz or kHz, as in "150 and 800 Hz" or "2 to 7 kHz". */
const FREQUENCY_FIGURE = /\d\s*k?Hz\b/i;

describe('region mapping (stable id from the site-id prefix)', () => {
  it('maps every site in every contract version and every audio excerpt to a region id', () => {
    const ids = [...contractSiteIds(), ...manifestSiteIds()];
    expect(ids.length).toBeGreaterThan(50);
    for (const id of ids) {
      expect(REGION_IDS, `${id} maps outside the seven region ids`).toContain(regionIdForSite(id));
    }
  });

  it('maps the prefixes the plan names', () => {
    expect(regionIdForSite('ind_H1')).toBe('south_sulawesi');
    expect(regionIdForSite('aus_D1')).toBe('great_barrier_reef');
    expect(regionIdForSite('mex_R1')).toBe('mexican_caribbean');
    expect(regionIdForSite('irma_eastern_sambo')).toBe('florida_keys');
    expect(regionIdForSite('sanctsound_fk01')).toBe('florida_keys');
    expect(regionIdForSite('borabora_boat_traffic')).toBe('society_islands');
    expect(regionIdForSite('mal_H1')).toBe('maldives');
    expect(regionIdForSite('ken_H1')).toBe('kenya_coast');
  });

  it('throws for an unknown prefix instead of skipping the site', () => {
    expect(() => regionIdForSite('xyz_H1')).toThrow('No region for site "xyz_H1"');
    expect(() => regionIdForSite('')).toThrow('No region for site ""');
  });

  it('does not depend on a contract display name', () => {
    expect(regionIdForSite('ken_H1')).toBe('kenya_coast');
    expect(regionIdForSite('mal_H1')).toBe('maldives');
    for (const id of REGION_IDS) expect(REGION_SOURCES[id]?.regionId).toBe(id);
  });
});

describe('region notes cover every region and band', () => {
  it('has an entry for all seven regions with at least one note in each band', () => {
    for (const id of REGION_IDS) {
      const region = REGION_SOURCES[id];
      expect(region, `${id} has no entry`).toBeDefined();
      for (const band of BAND_TABLE) {
        const count = region!.notes.filter((note) => note.band === band.id).length;
        expect(count, `${id} has no ${band.label} note`).toBeGreaterThan(0);
      }
    }
  });
});

describe('references', () => {
  const references = Object.values(REGION_REFERENCES);

  it('has unique ids that equal their record keys', () => {
    expect(new Set(references.map((reference) => reference.id)).size).toBe(references.length);
    for (const [key, reference] of Object.entries(REGION_REFERENCES)) expect(reference.id).toBe(key);
  });

  it('gives every DOI a valid shape and every URL an absolute https form', () => {
    for (const reference of references) {
      if (reference.doi !== undefined) expect(reference.doi, reference.id).toMatch(/^10\.\d{4,9}\/\S+$/);
      if (reference.url !== undefined) expect(safeHttpsUrl(reference.url), `${reference.id} url`).toBeDefined();
    }
  });

  it('has no paper title, so none is ever rendered, and never a snippet-only reading depth', () => {
    for (const reference of references) {
      expect(Object.keys(reference), reference.id).not.toContain('title');
      expect(['full', 'abstract'], reference.id).toContain(reference.read);
    }
  });

  it('labels every source that is not peer reviewed with a kind, and never labels a peer-reviewed one', () => {
    for (const reference of references) {
      if (reference.peerReviewed) expect(reference.kind, `${reference.id} is peer reviewed`).toBeUndefined();
      else expect(reference.kind, `${reference.id} is not peer reviewed`).toBeDefined();
    }
  });

  it('treats a bioRxiv record as a preprint that is not peer reviewed', () => {
    for (const reference of references) {
      if (reference.doi?.startsWith('10.1101/') || reference.venue.toLowerCase().includes('biorxiv')) {
        expect(reference.kind, reference.id).toBe('preprint');
        expect(reference.peerReviewed, reference.id).toBe(false);
      }
    }
  });

  it('is cited by at least one note (no orphan reference)', () => {
    const cited = new Set(allNotes.flatMap(({ note }) => note.cites));
    for (const reference of references) expect(cited.has(reference.id), `${reference.id} is never cited`).toBe(true);
  });
});

describe('citations on every note', () => {
  it('cites at least one reference per note, and every cite resolves', () => {
    for (const { regionId, note } of allNotes) {
      expect(note.cites.length, `${regionId}/${note.band}: ${note.attributedTo}`).toBeGreaterThan(0);
      for (const id of note.cites) expect(REGION_REFERENCES[id], `${regionId}: unknown cite "${id}"`).toBeDefined();
      expect(new Set(note.cites).size, `${regionId}: repeated cite`).toBe(note.cites.length);
    }
  });

  it('cites a source read in full for any note with a frequency figure (an abstract never supports one)', () => {
    let withFigure = 0;
    for (const { regionId, note } of allNotes) {
      if (!FREQUENCY_FIGURE.test(noteText(note))) continue;
      withFigure += 1;
      const depths = note.cites.map((id) => REGION_REFERENCES[id]?.read);
      expect(depths, `${regionId}/${note.band}: ${note.attributedTo}`).toContain('full');
    }
    expect(withFigure).toBeGreaterThan(5);
  });

  it('cites a preprint whenever a note says its source is a preprint', () => {
    for (const { regionId, note } of allNotes) {
      if (!/preprint/i.test(noteText(note))) continue;
      const kinds = note.cites.map((id) => REGION_REFERENCES[id]?.kind);
      expect(kinds, `${regionId}: ${note.attributedTo}`).toContain('preprint');
    }
  });

  it('opens with the attribution lead once it is rendered and never claims identification', () => {
    expect(REGION_ATTRIBUTION_LEAD).toBe('In published studies of reefs in this region, sound in this band has been attributed to');
    expect(CANNOT_SHOW_LINE).toBe('The recording itself cannot show which animal made a sound.');
    for (const { regionId, note } of allNotes) {
      expect(noteText(note), `${regionId}: ${note.attributedTo}`).not.toMatch(
        /\b(this|the|your) recording (contains|shows|has|is of)\b|\bidentif(?:ies|ied as) in (?:this|the) recording\b|\byou (?:hear|are hearing)\b/i,
      );
    }
  });
});

describe('wording rules', () => {
  it('has no "Hz)" and none of the banned condition phrases in any region text', () => {
    for (const id of REGION_IDS) {
      const text = regionText(id).toLowerCase();
      for (const banned of ['hz)', 'overfish', 'coral cover', 'bleach', 'recovery in sound']) {
        expect(text, `${id} contains "${banned}"`).not.toContain(banned);
      }
    }
  });

  it('never depends on the display names that may be renamed', () => {
    for (const id of REGION_IDS) {
      const text = regionText(id);
      expect(text, id).not.toMatch(/mombasa/i);
      expect(text, id).not.toMatch(/north mal[eé]/i);
      expect(text, id).not.toMatch(/mombasa coast|north male atoll/i);
    }
  });

  it('keeps whales out of the Kenya notes (no readable peer-reviewed source)', () => {
    expect(regionText('kenya_coast')).not.toMatch(/whale/i);
  });

  it('names no snapper for the Florida Keys (no evidence that snappers make sound)', () => {
    expect(regionText('florida_keys')).not.toMatch(/snapper|lutjan/i);
  });

  it('states no single day or night rule for Society Islands fish', () => {
    const fish = REGION_SOURCES.society_islands!.notes.filter((note) => note.band === 'low' && /\bfish\b/i.test(note.attributedTo));
    expect(fish.length).toBeGreaterThan(0);
    for (const note of fish) {
      expect(noteText(note)).not.toMatch(/\b(by day|at night|nocturnal|diurnal|daytime|night-?time|at dusk|at dawn|during the day)\b/i);
    }
  });

  it('puts no frequency figure on the Florida Keys snapping-shrimp note (the studies disagree)', () => {
    const shrimp = REGION_SOURCES.florida_keys!.notes.filter((note) => note.band === 'high' && /snapping shrimp/i.test(note.attributedTo));
    expect(shrimp.length).toBeGreaterThan(0);
    for (const note of shrimp) expect(noteText(note)).not.toMatch(FREQUENCY_FIGURE);
  });
});

describe('the places actually studied', () => {
  const places = (id: RegionId) => REGION_SOURCES[id]!.studiedPlaces;

  it('names Lamu for the Kenya sites, and the notes come from a preprint labelled as such', () => {
    expect(places('kenya_coast')).toContain('Lamu');
    const cited = REGION_SOURCES.kenya_coast!.notes.flatMap((note) => note.cites);
    expect(cited.map((id) => REGION_REFERENCES[id]?.kind)).toContain('preprint');
  });

  it('names Fulhadhoo and Kavaratti for the Maldives sites', () => {
    expect(places('maldives')).toContain('Fulhadhoo');
    expect(places('maldives')).toContain('Kavaratti');
  });

  it('names Badi and Bontosua for South Sulawesi', () => {
    expect(places('south_sulawesi')).toContain('Badi');
    expect(places('south_sulawesi')).toContain('Bontosua');
  });

  it('names Lizard Island for the Great Barrier Reef and states Moore Reef as inferred', () => {
    expect(places('great_barrier_reef')).toContain('Lizard Island');
    expect(REGION_SOURCES.great_barrier_reef!.siteNote ?? '').toMatch(/Moore Reef[^.]*inferred|inferred[^.]*Moore Reef/);
  });

  it('names Xcalak for the Mexican Caribbean and names the US Virgin Islands as a different place', () => {
    expect(places('mexican_caribbean')).toContain('Xcalak');
    expect(REGION_SOURCES.mexican_caribbean!.siteNote ?? '').toMatch(/US Virgin Islands[^.]*different place|different place[^.]*US Virgin Islands/);
  });

  it('names the Bora-Bora lagoon sites for the Society Islands', () => {
    expect(places('society_islands')).toContain('Bora-Bora lagoon');
  });

  it('places the Florida Keys species-level calls at Riley\'s Hump, a different place', () => {
    const text = regionText('florida_keys');
    expect(text).toContain("Riley's Hump");
    expect(REGION_SOURCES.florida_keys!.siteNote ?? '').toMatch(/Riley's Hump/);
  });
});
