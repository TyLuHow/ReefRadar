// @vitest-environment node
/**
 * The one-table guard (LISTEN-04, 07-05, T-07-01): `BAND_TABLE` is the only place a band edge is defined, each
 * band is named by frequency only and cites the two published studies it rests on, and no band reaches the
 * 8 kHz limit of the reference clips. This fails if the table's edges, order or citation ids change, if a band
 * id, label or range reads as a species, behaviour or guild claim, or if a Phase 7 file other than
 * band-table.ts defines a band edge of its own.
 *
 * The edge scan covers src/features/{listen,explore,instrument,fixtures}, src/components/gallery and src/app.
 * 07-26 widens it to every product playback surface, legacy ones included, once 07-11 and 07-25 have moved
 * them onto the table.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { BAND_TABLE } from '@/features/instrument/band-table';
import { formatBandRange } from '@/features/instrument/BandToggle';
import { getCitation } from '@/lib/citations';
import { BANNED, scanText } from './copy-claims.test';

const DASHBOARD_ROOT = path.resolve(__dirname, '../..');
const REPO_ROOT = path.resolve(DASHBOARD_ROOT, '..');
const SRC_ROOT = path.join(DASHBOARD_ROOT, 'src');

/** The clips' limit: a band must lie wholly below it. */
const CLIP_LIMIT_HZ = 8000;
/** Words that would turn a frequency name into a species, behaviour or guild claim. */
const EXTRA_BANNED = ['fish', 'shrimp', 'grazing', 'invertebrate', 'chorus'];

describe('BAND_TABLE', () => {
  it('has exactly two bands, low then high, with the published edges and labels', () => {
    expect(BAND_TABLE.map((band) => [band.id, band.label, band.lowHz, band.highHz])).toEqual([
      ['low', 'Low', 50, 800],
      ['high', 'High', 2000, 7000],
    ]);
  });

  it('cites the two band papers on both bands', () => {
    for (const band of BAND_TABLE) expect(band.citationIds).toEqual(['lamont2021', 'williams2022']);
  });

  it('resolves every cited id to a record with its DOI and a CC BY 4.0 licence', () => {
    const doiById: Record<string, string> = {
      lamont2021: '10.1111/1365-2664.14089',
      williams2022: '10.1016/j.ecolind.2022.108986',
    };
    for (const band of BAND_TABLE) {
      for (const id of band.citationIds) {
        const record = getCitation(id);
        expect(record.doi).toBe(doiById[id]);
        expect(record.licence).toBe('CC BY 4.0');
        expect(record.url).toBe(`https://doi.org/${doiById[id]}`);
      }
    }
  });

  it('cites Lamont et al. as 2021 (the Crossref issued date) and Williams et al. as 2022', () => {
    expect(getCitation('lamont2021').short).toBe('Lamont et al. 2021');
    expect(getCitation('lamont2021').year).toBe(2021);
    expect(getCitation('lamont2021').publisher).toBe('Journal of Applied Ecology');
    expect(getCitation('williams2022').short).toBe('Williams et al. 2022');
    expect(getCitation('williams2022').year).toBe(2022);
    expect(getCitation('williams2022').publisher).toBe('Ecological Indicators');
  });

  it('gives the MARRS record its short name for source lines', () => {
    expect(getCitation('marrs').short_name).toBe('MARRS');
  });

  it('renders both papers into docs/CITATIONS.md', () => {
    const rendered = fs.readFileSync(path.join(REPO_ROOT, 'docs', 'CITATIONS.md'), 'utf8');
    expect(rendered).toContain('10.1111/1365-2664.14089');
    expect(rendered).toContain('10.1016/j.ecolind.2022.108986');
  });

  it('names each band by frequency only: no banned phrase and no species, behaviour or guild word', () => {
    for (const band of BAND_TABLE) {
      const text = [band.id, band.label, formatBandRange(band.lowHz, band.highHz)].join(' | ');
      expect(scanText(`band ${band.id}`, text), text).toEqual([]);
      const lower = text.toLowerCase();
      for (const word of EXTRA_BANNED) expect(lower, `${text} contains "${word}"`).not.toContain(word);
    }
    // The scanner is live: a phrase from the BANNED list is caught in the same call.
    expect(BANNED.length).toBeGreaterThan(0);
    expect(scanText('control', BANNED[0].phrase)).not.toEqual([]);
  });

  it('keeps every band below the 8 kHz limit of the reference clips', () => {
    for (const band of BAND_TABLE) {
      expect(band.highHz).toBeLessThan(CLIP_LIMIT_HZ);
      expect(band.lowHz).toBeLessThan(band.highHz);
    }
  });
});

/** A `lowHz:` or `highHz:` key whose value starts with a digit or a parenthesised sum: an edge being defined. */
const EDGE_DEFINITION = /\b(?:lowHz|highHz)\s*:\s*[(\d]/;

/** Product files that define an analysis band of their own on purpose, each with the reason. */
const EDGE_ALLOW: readonly { file: string; reason: string }[] = [
  {
    file: 'src/features/fixtures/sections/StripPlotSection.tsx',
    reason: 'the fixtures page draws a strip plot over three analysis bands (0 to 1, 1 to 4, 4 to 8 kHz); they are chart bins, never played',
  },
  {
    file: 'src/features/fixtures/sections/BandToggleSection.tsx',
    reason: 'the fixtures page shows the BandToggle on equal thirds of the Nyquist range; they are demonstration bands, never played',
  },
  {
    file: 'src/features/fixtures/sections/SpectrogramSection.tsx',
    reason: 'the fixtures page overlays three equal-third demonstration bands on a spectrogram; they are never played',
  },
  {
    file: 'src/features/fixtures/sections/CompositionInspector.tsx',
    reason: 'the fixtures composition inspector shows equal-third demonstration bands on the Nyquist range; they are never played',
  },
];

const SCANNED_DIRS = [
  'src/features/listen',
  'src/features/explore',
  'src/features/instrument',
  'src/features/fixtures',
  'src/components/gallery',
  'src/app',
];

function sourceFiles(relativeDir: string): string[] {
  const root = path.join(DASHBOARD_ROOT, relativeDir);
  if (!fs.existsSync(root)) return [];
  const found: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(ts|tsx)$/.test(entry.name)) found.push(path.relative(DASHBOARD_ROOT, full).split(path.sep).join('/'));
    }
  };
  walk(root);
  return found;
}

function edgeDefiningFiles(): string[] {
  const hits: string[] = [];
  for (const dir of SCANNED_DIRS) {
    for (const file of sourceFiles(dir)) {
      if (file === 'src/features/instrument/band-table.ts') continue;
      const text = fs.readFileSync(path.join(DASHBOARD_ROOT, file), 'utf8');
      if (text.split(/\r?\n/).some((line) => EDGE_DEFINITION.test(line))) hits.push(file);
    }
  }
  return hits.sort();
}

describe('one table for band edges', () => {
  it('scans real files', () => {
    const scanned = SCANNED_DIRS.flatMap(sourceFiles);
    expect(scanned.length).toBeGreaterThan(20);
    expect(scanned).toContain('src/features/instrument/audio-engine.ts');
  });

  it('recognises an edge definition (the scan cannot pass by finding nothing)', () => {
    expect(EDGE_DEFINITION.test('const band = { lowHz: 50, highHz: 800 };')).toBe(true);
    expect(EDGE_DEFINITION.test('  lowHz: (NYQUIST_HZ * index) / 3,')).toBe(true);
    expect(EDGE_DEFINITION.test('  lowHz: number;')).toBe(false);
    expect(EDGE_DEFINITION.test('engine.setBand({ lowHz: bandLowHz, highHz: bandHighHz })')).toBe(false);
  });

  it('finds no file other than band-table.ts defining a band edge, beyond the named analysis bands', () => {
    const allowed = EDGE_ALLOW.map((entry) => entry.file).sort();
    expect(edgeDefiningFiles()).toEqual(allowed);
  });

  it('gives every allow-list entry a real reason', () => {
    for (const entry of EDGE_ALLOW) expect(entry.reason.length).toBeGreaterThan(20);
  });
});

describe('the listen surface uses the table, not the legacy band labels', () => {
  it('imports neither components/spectrogram/FrequencyBands nor components/audio/FrequencyBandLabels', () => {
    const files = sourceFiles('src/features/listen');
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const text = fs.readFileSync(path.join(DASHBOARD_ROOT, file), 'utf8');
      const imports = text.split(/\r?\n/).filter((line) => /\bfrom\s+['"]/.test(line) || /\bimport\s*\(/.test(line));
      for (const line of imports) {
        expect(line, `${file}: ${line}`).not.toMatch(/FrequencyBands|FrequencyBandLabels|components\/spectrogram/);
      }
    }
  });
});

describe('the offline probe is an E2E-only hook (T-07-13)', () => {
  const probeModule = 'features/instrument/band-filter-probe';

  it('is attached to window only behind the NEXT_PUBLIC_E2E_HOOKS flag', () => {
    const page = fs.readFileSync(path.join(SRC_ROOT, 'features', 'listen', 'ListenPage.tsx'), 'utf8');
    const flag = page.indexOf("process.env.NEXT_PUBLIC_E2E_HOOKS !== '1'");
    const assignment = page.indexOf('__reefBandFilterProbe =');
    expect(flag).toBeGreaterThan(-1);
    expect(assignment).toBeGreaterThan(flag);
    // The flag line returns before anything is attached.
    expect(page.slice(flag, assignment)).toContain('return;');
  });

  it('is never imported statically, so a build without the flag does not bundle it', () => {
    for (const dir of ['src']) {
      for (const file of sourceFiles(dir)) {
        const text = fs.readFileSync(path.join(DASHBOARD_ROOT, file), 'utf8');
        const staticImport = text.split(/\r?\n/).filter((line) => /^\s*(import|export)\b[^(]*\bfrom\s+['"]/.test(line) && line.includes('band-filter-probe'));
        expect(staticImport, `${file} imports the probe statically`).toEqual([]);
      }
    }
    expect(fs.existsSync(path.join(SRC_ROOT, `${probeModule}.ts`))).toBe(true);
  });
});
