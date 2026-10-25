// @vitest-environment node
import * as fs from 'node:fs';
import * as path from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import type { ContractSite } from '@/features/contract';
import { clusterChipText, clusterLabel, axisTitle, methodLine, soundAnnouncement, trayHeading } from '@/features/explore/atlas-copy';
import {
  clusterFooter,
  clusterLines,
  datasetFilteredAnnouncement,
  datasetSitesLine,
  filtersHide,
  nearestSubtitle,
  overviewLines,
} from '@/features/explore/inspector-copy';
import {
  benchAttribution,
  clearedAnnouncement,
  clusterAnnouncement,
  countLine,
  filtersAnnouncement,
  peekLine,
  pluralSites,
  showSitesButton,
  showingLine,
} from '@/features/explore/workspace-copy';
import { getCitation } from '@/lib/citations';
import { BANNED, scanText } from './copy-claims.test';

/**
 * The explore copy gate (06-17, T-06-17-03; UI-SPEC "Copywriting Contract" and the integrity rule): every number the
 * workspace shows is computed from the contract or the audio manifest, never typed.
 *
 * - A syntax-tree scan of every .ts and .tsx file under src/features/explore and src/app/explore finds no string
 *   literal, template text or JSX text that holds a digit sequence followed by site(s), dataset(s), place(s),
 *   dimensions or a percent sign. Comments are not part of the syntax tree, so they are ignored by construction;
 *   interpolated template expressions are allowed, because the number then comes from a variable.
 * - Every exported copy helper that takes a count says "1 site" at one and "0 sites" and "2 sites" otherwise.
 * - The method line's percentage and dimension equal what the contract manifest records, for v1 and v2.
 * - The Bench attribution names the audio manifest's citation, its DOI and its licence.
 * - No explore source holds a diagnosis, a health score or a real-time claim, nor any copy-claims BANNED phrase.
 */

// tests/unit -> tests -> dashboard-next -> repo root
const DASHBOARD = path.join(__dirname, '..', '..');
const REPO = path.join(DASHBOARD, '..');
const EXPLORE_DIRS = [path.join(DASHBOARD, 'src', 'features', 'explore'), path.join(DASHBOARD, 'src', 'app', 'explore')];

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.tsx?$/.test(entry.name)) out.push(full);
  }
  return out;
}

const EXPLORE_FILES = EXPLORE_DIRS.flatMap((dir) => walk(dir));
const rel = (file: string) => path.relative(DASHBOARD, file).split(path.sep).join('/');

// ---- the typed-number scan -------------------------------------------------------------------------------

/** A digit sequence, then optionally a space, then a counted noun or a percent sign. Not part of an identifier or a version. */
const TYPED_COUNT = /(?<![A-Za-z0-9_.])\d+(?:[.,]\d+)?\s*(?:%|(?:sites?|datasets?|places?|dimensions?)(?![A-Za-z]))/i;

/**
 * CSS is not copy: a Tailwind arbitrary value (`max-w-[60%]`) and a bare CSS length (`'100%'`, `calc(100% - 8px)`,
 * `translate(-50%, -50%)`) are dimensions of a box, not claims about data. They are removed before the test, and only
 * in these three shapes, so a sentence such as "40% of variance" is still caught.
 */
function withoutCss(text: string): string {
  return text
    .replace(/\[[^\]\s]*\]/g, ' ')
    .replace(/(?:calc|translate[XY]?|scale|minmax|clamp)\([^)]*\)/g, ' ')
    .replace(/^\s*-?\d+(?:\.\d+)?%\s*$/, ' ');
}

interface Literal {
  text: string;
  line: number;
}

/** Every string literal, template text piece and JSX text of a source file; comments are not in the tree. */
function literalsOf(fileName: string, text: string): Literal[] {
  const source = ts.createSourceFile(
    fileName,
    text,
    ts.ScriptTarget.Latest,
    true,
    fileName.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const found: Literal[] = [];
  const visit = (node: ts.Node) => {
    if (
      ts.isStringLiteral(node) ||
      ts.isNoSubstitutionTemplateLiteral(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node)
    ) {
      found.push({ text: node.text, line: source.getLineAndCharacterOfPosition(node.getStart()).line + 1 });
    } else if (ts.isJsxText(node)) {
      found.push({ text: node.text, line: source.getLineAndCharacterOfPosition(node.getStart()).line + 1 });
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

function typedCounts(fileName: string, text: string): string[] {
  return literalsOf(fileName, text)
    .filter((literal) => TYPED_COUNT.test(withoutCss(literal.text)))
    .map((literal) => `${fileName}:${literal.line} "${literal.text.trim().slice(0, 80)}"`);
}

describe('the typed-number scanner', () => {
  it('flags a typed count, percentage or dimension in a string, a template text and JSX text', () => {
    expect(typedCounts('a.ts', "export const A = '54 sites';")).toHaveLength(1);
    expect(typedCounts('a.ts', 'export const A = `12 sites of ${n}`;')).toHaveLength(1);
    expect(typedCounts('a.tsx', 'export const A = () => <p>7 datasets</p>;')).toHaveLength(1);
    expect(typedCounts('a.ts', "export const A = '1280 dimensions';")).toHaveLength(1);
    expect(typedCounts('a.ts', "export const A = 'about 40% of variance';")).toHaveLength(1);
    expect(typedCounts('a.ts', "export const A = '1 place';")).toHaveLength(1);
  });

  it('allows an interpolated number, a comment, an identifier with a digit and a CSS length', () => {
    expect(typedCounts('a.ts', 'export const A = `${n} sites`;')).toEqual([]);
    expect(typedCounts('a.ts', "// 54 sites and 40% of variance\nexport const A = 'Sites';")).toEqual([]);
    expect(typedCounts('a.ts', '/* 12 places */ export const A = 1;')).toEqual([]);
    expect(typedCounts('a.ts', "export const A = 'ind_H1 site';")).toEqual([]);
    expect(typedCounts('a.ts', "export const A = { width: '100%' };")).toEqual([]);
    expect(typedCounts('a.tsx', 'export const A = () => <p className="max-w-[60%] px-3">Sites</p>;')).toEqual([]);
    expect(typedCounts('a.ts', "export const A = 'translate(-50%, -50%)';")).toEqual([]);
  });
});

describe('no number is typed in the explore copy', () => {
  it('scans the explore source (guards against an empty scan)', () => {
    expect(EXPLORE_FILES.length).toBeGreaterThan(30);
    expect(EXPLORE_FILES.some((file) => rel(file).startsWith('src/app/explore/'))).toBe(true);
  });

  it('src/features/explore and src/app/explore hold no typed count, percentage or dimension', () => {
    const hits = EXPLORE_FILES.flatMap((file) => typedCounts(rel(file), fs.readFileSync(file, 'utf8')));
    expect(hits, `\n${hits.join('\n')}\n`).toEqual([]);
  });
});

// ---- singular and plural -----------------------------------------------------------------------------------

const COUNTED_NOUNS = ['acoustic references?', 'other reference sites?', 'sites?', 'datasets?', 'places?', 'dimensions?', 'recordings?'];
const COUNTED = new RegExp(`(?<![\\w.])(\\d+) (${COUNTED_NOUNS.join('|')})(?![A-Za-z])`, 'g');

/** Every "{n} {noun}" in the text agrees in number: plural unless n is exactly one. */
function expectAgreement(text: string) {
  const matches = [...text.matchAll(COUNTED)];
  for (const match of matches) {
    const n = Number(match[1]);
    const plural = match[2]!.endsWith('s');
    expect(plural, `"${match[0]}" in "${text}"`).toBe(n !== 1);
  }
  return matches.length;
}

const COUNTS = [0, 1, 2] as const;

function site(role: ContractSite['reference_role'], dataset = 'MARRS'): ContractSite {
  return { reference_role: role, dataset_name: dataset, site_id: 'x', status: 'unknown' } as unknown as ContractSite;
}

describe('zero, one and many in every copy helper that takes a count', () => {
  it('pluralSites', () => {
    expect(pluralSites(0)).toBe('0 sites');
    expect(pluralSites(1)).toBe('1 site');
    expect(pluralSites(2)).toBe('2 sites');
  });

  it('the workspace helpers agree in number at 0, 1 and 2', () => {
    let checked = 0;
    for (const n of COUNTS) {
      for (const k of COUNTS) {
        checked += expectAgreement(countLine(k, n, true));
        checked += expectAgreement(showingLine(k, n));
        checked += expectAgreement(filtersAnnouncement(k, n));
        checked += expectAgreement(clusterFooter(k, n));
        checked += expectAgreement(soundAnnouncement(k, n));
      }
      checked += expectAgreement(countLine(n, n, false));
      checked += expectAgreement(clearedAnnouncement(n));
      checked += expectAgreement(clusterAnnouncement('Place', n));
      checked += expectAgreement(peekLine(n));
      checked += expectAgreement(showSitesButton(n));
      checked += expectAgreement(trayHeading(n));
      checked += expectAgreement(clusterChipText({ label: 'Place' }, n));
      checked += expectAgreement(filtersHide(n));
      checked += expectAgreement(datasetSitesLine(n));
      checked += expectAgreement(datasetFilteredAnnouncement('MARRS', n));
    }
    expect(checked).toBeGreaterThan(40);
  });

  it('the singular reads "1 site" and the plural "N sites" in the sentences a visitor reads', () => {
    expect(showSitesButton(1)).toBe('Show 1 site');
    expect(showingLine(1, 1)).toBe('Showing 1 of 1 site');
    expect(clearedAnnouncement(1)).toBe('Filters cleared. 1 site shown.');
    expect(trayHeading(1)).toBe('No acoustic position: 1 site');
    expect(trayHeading(0)).toBe('No acoustic position: 0 sites');
    expect(clusterChipText({ label: 'Place' }, 1)).toBe('Place · 1 site');
    expect(datasetSitesLine(1)).toBe('1 site in this contract');
    expect(filtersHide(2)).toBe('Filters hide 2 sites.');
  });

  it('a hexagon label counts its sites', () => {
    for (const n of COUNTS) {
      const sites = Array.from({ length: n }, () => site('acoustic_reference'));
      expectAgreement(clusterLabel({ label: 'Place', sites }, new Map()));
    }
    expect(clusterLabel({ label: 'Place', sites: [site('acoustic_reference')] }, new Map())).toMatch(/^Place, 1 site:/);
  });

  it('the Overview and Cluster lines agree in number', () => {
    let checked = 0;
    for (const n of COUNTS) {
      for (const line of overviewLines({ acoustic: n, locationOnly: n, recorded: n, datasets: n, places: n })) checked += expectAgreement(line);
      for (const line of overviewLines({ acoustic: 2, locationOnly: 2, recorded: 2, datasets: n, places: 2 - n })) checked += expectAgreement(line);
      const members = Array.from({ length: n }, () => site('acoustic_reference'));
      for (const line of clusterLines({ sites: members })) checked += expectAgreement(line);
    }
    expect(checked).toBeGreaterThan(10);
    expect(overviewLines({ acoustic: 1, locationOnly: 0, recorded: 1, datasets: 1, places: 1 })).toEqual([
      '1 acoustic reference · 0 location only',
      '1 with a recording',
      '1 dataset · 1 place',
    ]);
  });

  it('the nearest-sites subtitle agrees in number for the other sites and the dimensions', () => {
    let checked = 0;
    for (const others of COUNTS) {
      for (const dim of [1, 2, 1280]) checked += expectAgreement(nearestSubtitle(dim, others));
    }
    expect(checked).toBeGreaterThan(10);
    expect(nearestSubtitle(1280, 1)).toContain('Rank among 1 other reference site.');
  });

  it('the method line agrees in number for the dimensions', () => {
    for (const dim of [1, 2, 1280]) {
      const line = methodLine({ artifacts: { embeddings: { dim }, projection: { explained_variance_ratio: [0.2, 0.1] } } });
      expect(expectAgreement(line)).toBeGreaterThan(0);
    }
  });
});

// ---- the method line follows the manifest ---------------------------------------------------------------------

interface Manifest {
  artifacts: { embeddings: { dim: number }; projection: { explained_variance_ratio: number[] } };
}

describe('the method line is computed from the contract manifest', () => {
  for (const version of [1, 2]) {
    it(`contract v${version}: the percentage is the rounded sum of the two ratios and the dimension is the embeddings dim`, () => {
      const manifest = JSON.parse(fs.readFileSync(path.join(REPO, 'contracts', 'bucket', 'contract', `v${version}.json`), 'utf8')) as Manifest;
      const [first, second] = manifest.artifacts.projection.explained_variance_ratio as [number, number];
      const total = Math.round((first + second) * 100);
      const line = methodLine(manifest);
      expect(line).toContain(`${total}% of variance`);
      expect(line).toContain(`all ${manifest.artifacts.embeddings.dim} dimensions`);
      // The percentage is of the exact sum, never the sum of the rounded parts.
      expect(axisTitle(0, [first, second])).toBe(`Component 1 · ${Math.round(first * 100)}% of variance`);
      expect(axisTitle(1, [first, second])).toBe(`Component 2 · ${Math.round(second * 100)}%`);
    });
  }

  it('a changed manifest changes the line (nothing is remembered)', () => {
    const a = methodLine({ artifacts: { embeddings: { dim: 64 }, projection: { explained_variance_ratio: [0.5, 0.25] } } });
    expect(a).toContain('75% of variance');
    expect(a).toContain('all 64 dimensions');
  });
});

// ---- the Bench attribution ----------------------------------------------------------------------------------------

describe('the Bench attribution', () => {
  it('starts with "Audio: " and carries the audio manifest citation\'s DOI and licence', () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(DASHBOARD, 'src', 'data', 'audio-manifest.json'), 'utf8')) as {
      dataset: { citation_id: string };
    };
    const citation = getCitation(manifest.dataset.citation_id);
    const line = benchAttribution(manifest.dataset.citation_id);
    expect(line.startsWith('Audio: ')).toBe(true);
    expect(citation.doi).not.toBeNull();
    expect(line).toContain(citation.doi!);
    expect(line).toContain(citation.licence);
  });
});

// ---- phrases ---------------------------------------------------------------------------------------------------------

const EXPLORE_PHRASES = ['diagnos', 'health score', 'real-time', 'real time'];

describe('no unmeasured claim in the explore source', () => {
  it('holds no diagnosis, health score or real-time claim (comments included)', () => {
    const hits: string[] = [];
    for (const file of EXPLORE_FILES) {
      const lines = fs.readFileSync(file, 'utf8').toLowerCase().split(/\r?\n/);
      lines.forEach((line, index) => {
        for (const phrase of EXPLORE_PHRASES) if (line.includes(phrase)) hits.push(`${rel(file)}:${index + 1} "${phrase}"`);
      });
    }
    expect(hits).toEqual([]);
  });

  it('holds no copy-claims BANNED phrase', () => {
    expect(BANNED.length).toBeGreaterThan(20);
    const hits = EXPLORE_FILES.flatMap((file) => scanText(rel(file), fs.readFileSync(file, 'utf8')));
    expect(hits.map((hit) => `${hit.file}:${hit.line} "${hit.phrase}"`)).toEqual([]);
  });

  it('the phrase scan is live: a banned phrase in explore-like text is found', () => {
    expect(scanText('x.tsx', 'A reef health score').length).toBe(0);
    expect(EXPLORE_PHRASES.some((phrase) => 'a reef health score'.includes(phrase))).toBe(true);
    expect(scanText('x.tsx', 'Real-time processing of grouper booms').length).toBeGreaterThan(0);
  });
});
