import type { BandId } from './band-table';

/**
 * Region sound sources (LISTEN-04, 07-03; owner request 2026-12-18, CONTEXT "Region sound sources").
 *
 * What published studies attribute reef sound to, by region and by band, with the papers that say so. The
 * wording is always attribution from the literature and never identification: every note is rendered after
 * `REGION_ATTRIBUTION_LEAD` and every rendering of notes ends with `CANNOT_SHOW_LINE`. The recording a person
 * hears cannot show which animal made a sound, and nothing here says it can.
 *
 * Sources: .planning/research/PHASE-7-SOUND-SOURCES.md. Only sources the reviewers opened are used, each tagged
 * by how much was read (`read`). A reference read as an abstract only supports a statement that is in its
 * abstract and never a frequency figure; a source seen only as a search snippet is never listed. Preprints,
 * agency articles, conference abstracts and theses are labelled as not peer reviewed wherever they are shown.
 *
 * Notes are keyed by a region id derived from the site-id prefix (`regionIdForSite`), never by a contract
 * display name: the contract's `region` and `location_label` strings may be renamed (two of them name places
 * the studies do not cover), and nothing in this file may depend on them. Each region names the places the
 * studies actually covered in `studiedPlaces`.
 *
 * Year convention: "Lamont et al. 2021" is the Crossref issued date (published online 2021-12-07) of the band
 * paper the literature review calls "Lamont et al. 2022" (its volume year). One convention is used throughout
 * the app; this is where it is stated.
 *
 * Banned phrases (copy-claims.test.ts) that this data legitimately needs are exempted by file-scoped ALLOW
 * entries in that test, one per phrase actually used here. Notes avoid the other banned phrases entirely.
 */

export type RegionId =
  | 'south_sulawesi'
  | 'great_barrier_reef'
  | 'mexican_caribbean'
  | 'florida_keys'
  | 'society_islands'
  | 'maldives'
  | 'kenya_coast';

/** The site-id prefixes, longest first so a longer prefix is never shadowed by a shorter one. */
const PREFIX_TO_REGION: readonly (readonly [string, RegionId])[] = [
  ['sanctsound_', 'florida_keys'],
  ['borabora_', 'society_islands'],
  ['irma_', 'florida_keys'],
  ['ind_', 'south_sulawesi'],
  ['aus_', 'great_barrier_reef'],
  ['mex_', 'mexican_caribbean'],
  ['mal_', 'maldives'],
  ['ken_', 'kenya_coast'],
];

/**
 * The one region of a site, from its id prefix. Works offline and does not change when a display name does.
 * An id with no known prefix throws: a new dataset must be given a region on purpose, never silently skipped.
 */
export function regionIdForSite(siteId: string): RegionId {
  for (const [prefix, region] of PREFIX_TO_REGION) {
    if (siteId.startsWith(prefix)) return region;
  }
  throw new Error(`No region for site "${siteId}"`);
}

/** The sentence every note opens with. */
export const REGION_ATTRIBUTION_LEAD = 'In published studies of reefs in this region, sound in this band has been attributed to';

/** The sentence every rendering of region notes ends with. */
export const CANNOT_SHOW_LINE = 'The recording itself cannot show which animal made a sound.';

/** Whether a source is an ordinary journal article or one of the kinds that carry a "not peer reviewed" label. */
export type RegionReferenceKind = 'preprint' | 'agency' | 'conference' | 'thesis';

/**
 * A paper a note cites. There is deliberately no title field: a reference is shown as authors, year and venue,
 * so no paper title is ever rendered.
 */
export interface RegionReference {
  id: string;
  authors: string;
  year: number;
  venue: string;
  doi?: string;
  url?: string;
  /** How much of the source the reviewers read: the full text, or the abstract (or the official record) only. */
  read: 'full' | 'abstract';
  peerReviewed: boolean;
  kind?: RegionReferenceKind;
}

/** How the source of a sound was established: seen, inferred by the authors from the sound, or general background. */
export type RegionBasis = 'observed' | 'inferred' | 'general';

export interface RegionBandNote {
  band: BandId;
  /** What the studies attribute the sound to, written to follow `REGION_ATTRIBUTION_LEAD`. */
  attributedTo: string;
  /** A clause that qualifies the attribution; the note's sentence is `${lead} ${attributedTo}, ${detail}.` */
  detail?: string;
  basis: RegionBasis;
  /** Ids of `REGION_REFERENCES`; every attribution and every frequency figure cites at least one. */
  cites: readonly string[];
}

export interface RegionSources {
  regionId: RegionId;
  /** The places the studies actually covered, which may differ from the place the app's site label names. */
  studiedPlaces: string;
  /** A caution about how the studies relate to these sites. */
  siteNote?: string;
  notes: readonly RegionBandNote[];
}

/**
 * Every paper the notes cite. `read` is the reviewers' reading depth; `peerReviewed` and `kind` drive the
 * label shown beside the citation. Authors are written as the first author and "et al.".
 */
export const REGION_REFERENCES: Readonly<Record<string, RegionReference>> = {
  lamont2021: {
    id: 'lamont2021',
    authors: 'Lamont et al.',
    year: 2021,
    venue: 'Journal of Applied Ecology',
    doi: '10.1111/1365-2664.14089',
    read: 'full',
    peerReviewed: true,
  },
  williams2022: {
    id: 'williams2022',
    authors: 'Williams et al.',
    year: 2022,
    venue: 'Ecological Indicators',
    doi: '10.1016/j.ecolind.2022.108986',
    read: 'full',
    peerReviewed: true,
  },
  williams2025plos: {
    id: 'williams2025plos',
    authors: 'Williams et al.',
    year: 2025,
    venue: 'PLOS Computational Biology',
    doi: '10.1371/journal.pcbi.1013029',
    read: 'full',
    peerReviewed: true,
  },
  williams2025preprint: {
    id: 'williams2025preprint',
    authors: 'Williams et al.',
    year: 2025,
    venue: 'bioRxiv',
    doi: '10.1101/2025.09.24.678197',
    read: 'full',
    peerReviewed: false,
    kind: 'preprint',
  },
};

export const REGION_SOURCES: Readonly<Partial<Record<RegionId, RegionSources>>> = {
  south_sulawesi: {
    regionId: 'south_sulawesi',
    studiedPlaces: 'Badi and Bontosua islands, Spermonde Archipelago, South Sulawesi, Indonesia',
    notes: [
      {
        band: 'low',
        attributedTo: 'unidentified fish, with pulse-train and tonal sounds whose peak frequencies lie between 150 and 800 Hz',
        detail: 'and the authors say they cannot confidently ascribe any of these sounds to an individual species',
        basis: 'inferred',
        cites: ['lamont2021', 'williams2022'],
      },
      {
        band: 'low',
        attributedTo:
          'families of fish that studies on other reefs link to similar sounds (triggerfish, damselfish, butterflyfish and soldierfish)',
        detail: 'named by the authors as background from elsewhere and not identified at these sites',
        basis: 'general',
        cites: ['lamont2021'],
      },
      {
        band: 'high',
        attributedTo: 'snapping shrimp (Alpheidae)',
        detail:
          'whose snaps are broadband and reach both bands, and the authors describe the range from 2 to 7 kHz as one where invertebrate sound, mainly snapping shrimp, dominates',
        basis: 'inferred',
        cites: ['lamont2021', 'williams2022', 'williams2025plos'],
      },
      {
        band: 'high',
        attributedTo: 'a scraping sound that the authors describe as consistent with parrotfish grazing',
        detail: 'which is broadband and so reaches both bands',
        basis: 'inferred',
        cites: ['lamont2021', 'williams2025preprint'],
      },
    ],
  },
};
