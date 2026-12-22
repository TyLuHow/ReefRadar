/**
 * RegionNotes (07-03, LISTEN-04, threats T-07-07 and T-07-08). What the component prints for each region:
 * the attribution lead on every note, the basis in plain words, the not-peer-reviewed label on a preprint,
 * never a paper title, links only through the safe URL helpers, and the cannot-show line last.
 */
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BAND_TABLE } from '@/features/instrument/band-table';
import { formatBandRange } from '@/features/instrument/BandToggle';
import { BASIS_TEXT, RegionNotes, noteSentence, referenceLabel } from '@/features/instrument/RegionNotes';
import {
  CANNOT_SHOW_LINE,
  REGION_ATTRIBUTION_LEAD,
  REGION_REFERENCES,
  REGION_SOURCES,
  type RegionId,
  type RegionReference,
} from '@/features/instrument/region-sources';

const REGION_IDS: readonly RegionId[] = [
  'south_sulawesi',
  'great_barrier_reef',
  'mexican_caribbean',
  'florida_keys',
  'society_islands',
  'maldives',
  'kenya_coast',
];

describe('RegionNotes', () => {
  it('renders the heading, the places studied, and the lead sentence on every note, for every region', () => {
    for (const id of REGION_IDS) {
      const { unmount } = render(<RegionNotes regionId={id} />);
      const region = REGION_SOURCES[id]!;
      expect(screen.getByRole('heading', { name: 'Sound sources reported for reefs in this region' })).toBeInTheDocument();
      expect(screen.getByTestId('region-places')).toHaveTextContent(region.studiedPlaces);
      const notes = screen.getAllByTestId('region-note');
      expect(notes).toHaveLength(region.notes.length);
      for (const node of notes) expect(node).toHaveTextContent(REGION_ATTRIBUTION_LEAD);
      unmount();
    }
  });

  it('builds each sentence as the lead, what it is attributed to and the qualifying clause', () => {
    const [first] = REGION_SOURCES.south_sulawesi!.notes;
    expect(noteSentence(first!)).toBe(`${REGION_ATTRIBUTION_LEAD} ${first!.attributedTo}, ${first!.detail}.`);
    expect(noteSentence({ band: 'low', attributedTo: 'x', basis: 'general', cites: [] })).toBe(`${REGION_ATTRIBUTION_LEAD} x.`);
  });

  it('lists the bands Low then High, one sub-heading each', () => {
    render(<RegionNotes regionId="south_sulawesi" />);
    const headings = screen.getAllByRole('heading').map((node) => node.textContent);
    expect(headings).toEqual(['Sound sources reported for reefs in this region', ...BAND_TABLE.map((band) => `${band.label}, ${formatBandRange(band.lowHz, band.highHz)}`)]);
    // "Low, 50 to 800 Hz" and "High, 2 to 7 kHz": the frequencies name the band, with no closing parenthesis after Hz (07-10).
    expect(headings.slice(1)).toEqual(['Low, 50 to 800 Hz', 'High, 2 to 7 kHz']);
    for (const heading of headings) expect(heading).not.toMatch(/Hz\)/);
  });

  it('sets the heading level and puts the band headings one level lower', () => {
    const { rerender } = render(<RegionNotes regionId="maldives" />);
    expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('Sound sources reported for reefs in this region');
    expect(screen.getAllByRole('heading', { level: 4 }).map((node) => node.textContent)).toEqual(['Low, 50 to 800 Hz', 'High, 2 to 7 kHz']);
    rerender(<RegionNotes regionId="maldives" headingLevel={4} />);
    expect(screen.getByRole('heading', { level: 4 })).toHaveTextContent('Sound sources reported for reefs in this region');
    expect(screen.getAllByRole('heading', { level: 5 }).map((node) => node.textContent)).toEqual(['Low, 50 to 800 Hz', 'High, 2 to 7 kHz']);
  });

  it('says the basis of every note in plain words', () => {
    for (const id of REGION_IDS) {
      const { unmount } = render(<RegionNotes regionId={id} />);
      const nodes = screen.getAllByTestId('region-note');
      for (const note of REGION_SOURCES[id]!.notes) {
        // Notes render grouped by band, so look each one up by its text rather than by position.
        const node = nodes.find((candidate) => candidate.textContent?.includes(note.attributedTo));
        expect(node, `${id}: ${note.attributedTo}`).toBeDefined();
        expect(node).toHaveTextContent(BASIS_TEXT[note.basis]);
      }
      unmount();
    }
    expect(BASIS_TEXT.observed).toBe('Observed on video or with recorded animals.');
    expect(BASIS_TEXT.inferred).toBe('Inferred by the authors from the sound.');
    expect(BASIS_TEXT.general).toBe('General background cited by the authors.');
  });

  it('labels a preprint as not peer reviewed beside its citation', () => {
    render(<RegionNotes regionId="kenya_coast" />);
    expect(screen.getAllByText(/preprint, not peer reviewed/).length).toBeGreaterThan(0);
    expect(referenceLabel(REGION_REFERENCES.williams2025preprint!)).toBe('Williams et al. 2025, bioRxiv, preprint, not peer reviewed');
    expect(referenceLabel(REGION_REFERENCES.lamont2021!)).toBe('Lamont et al. 2021, Journal of Applied Ecology');
  });

  it('labels an agency article as not peer reviewed', () => {
    render(<RegionNotes regionId="florida_keys" />);
    expect(screen.getAllByText(/agency article, not peer reviewed/).length).toBeGreaterThan(0);
  });

  it('labels a conference abstract and a thesis as not peer reviewed when one is cited', () => {
    const kinds = new Set(Object.values(REGION_REFERENCES).map((reference) => reference.kind));
    const base = { id: 'x', authors: 'A.', year: 2000, venue: 'V', read: 'full' as const, peerReviewed: false };
    expect(referenceLabel({ ...base, kind: 'conference' })).toBe('A. 2000, V, conference abstract, not peer reviewed');
    expect(referenceLabel({ ...base, kind: 'thesis' })).toBe('A. 2000, V, not peer reviewed');
    expect(referenceLabel({ ...base, kind: undefined })).toBe('A. 2000, V, not peer reviewed');
    expect(kinds.has('preprint')).toBe(true);
  });

  it('links each DOI through doi.org with rel="noopener noreferrer", and prints no paper title', () => {
    render(<RegionNotes regionId="south_sulawesi" />);
    const links = screen.getAllByRole('link');
    expect(links.length).toBeGreaterThan(2);
    for (const link of links) {
      expect(link.getAttribute('href')).toMatch(/^https:\/\/(doi\.org\/|[a-z.]+\/)/);
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      expect(link).toHaveAttribute('target', '_blank');
    }
    const band = links.find((link) => link.getAttribute('href')?.endsWith('10.1111/1365-2664.14089'));
    expect(band).toHaveAttribute('href', 'https://doi.org/10.1111/1365-2664.14089');
    expect(band).toHaveTextContent('Lamont et al. 2021, Journal of Applied Ecology');
    for (const reference of Object.values(REGION_REFERENCES)) expect(Object.keys(reference)).not.toContain('title');
    expect(screen.queryByText(/restoration success is detectable/i)).toBeNull();
  });

  it('shows a reference without a safe https address as plain text, never a link (T-07-08)', () => {
    const bad: RegionReference = { id: 'badUrl', authors: 'Bad et al.', year: 2001, venue: 'Journal', url: 'javascript:alert(1)', read: 'full', peerReviewed: true };
    const original = REGION_SOURCES.south_sulawesi!.notes[0]!.cites;
    const mutable = REGION_REFERENCES as Record<string, RegionReference>;
    mutable.badUrl = bad;
    (REGION_SOURCES.south_sulawesi!.notes[0] as { cites: readonly string[] }).cites = ['badUrl'];
    try {
      render(<RegionNotes regionId="south_sulawesi" />);
      expect(screen.getByText('Bad et al. 2001, Journal')).toBeInTheDocument();
      expect(screen.getByText('Bad et al. 2001, Journal').closest('a')).toBeNull();
    } finally {
      delete mutable.badUrl;
      (REGION_SOURCES.south_sulawesi!.notes[0] as { cites: readonly string[] }).cites = original;
    }
  });

  it('ends with the cannot-show line, last in the section', () => {
    for (const id of REGION_IDS) {
      const { container, unmount } = render(<RegionNotes regionId={id} />);
      const section = container.querySelector('section')!;
      expect(section.lastElementChild).toHaveTextContent(CANNOT_SHOW_LINE);
      expect(within(section).getAllByText(CANNOT_SHOW_LINE)).toHaveLength(1);
      unmount();
    }
  });

  it('shows the site note when a region has one, and contains no "Hz)"', () => {
    for (const id of REGION_IDS) {
      const { container, unmount } = render(<RegionNotes regionId={id} />);
      const note = REGION_SOURCES[id]!.siteNote;
      if (note !== undefined) expect(screen.getByTestId('region-site-note')).toHaveTextContent(note);
      else expect(screen.queryByTestId('region-site-note')).toBeNull();
      expect(container.textContent ?? '').not.toContain('Hz)');
      unmount();
    }
  });
});
