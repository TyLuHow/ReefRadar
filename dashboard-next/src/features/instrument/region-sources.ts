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
  chapuis2025: {
    id: 'chapuis2025',
    authors: 'Chapuis et al.',
    year: 2025,
    venue: 'Frontiers in Remote Sensing',
    doi: '10.3389/frsen.2025.1522641',
    read: 'full',
    peerReviewed: true,
  },
  panicker2023: {
    id: 'panicker2023',
    authors: 'Panicker and Stafford',
    year: 2023,
    venue: 'Progress in Oceanography',
    doi: '10.1016/j.pocean.2023.103033',
    read: 'abstract',
    peerReviewed: true,
  },
  panicker2022: {
    id: 'panicker2022',
    authors: 'Panicker',
    year: 2022,
    venue: 'Doctoral thesis, University of Washington',
    read: 'full',
    peerReviewed: false,
    kind: 'thesis',
  },
  mcwilliam2017: {
    id: 'mcwilliam2017',
    authors: 'McWilliam et al.',
    year: 2017,
    venue: 'Scientific Reports',
    doi: '10.1038/s41598-017-15838-z',
    read: 'full',
    peerReviewed: true,
  },
  simpson2004: {
    id: 'simpson2004',
    authors: 'Simpson et al.',
    year: 2004,
    venue: 'Marine Ecology Progress Series',
    doi: '10.3354/meps276263',
    read: 'full',
    peerReviewed: true,
  },
  gordon2018: {
    id: 'gordon2018',
    authors: 'Gordon et al.',
    year: 2018,
    venue: 'Proceedings of the National Academy of Sciences',
    doi: '10.1073/pnas.1719291115',
    read: 'full',
    peerReviewed: true,
  },
  mccauleyCato1998: {
    id: 'mccauleyCato1998',
    authors: 'McCauley and Cato',
    year: 1998,
    venue: 'Journal of the Acoustical Society of America',
    doi: '10.1121/1.421614',
    read: 'abstract',
    peerReviewed: false,
    kind: 'conference',
  },
  smith2012: {
    id: 'smith2012',
    authors: 'Smith et al.',
    year: 2012,
    venue: 'Marine Ecology Progress Series',
    doi: '10.3354/meps09462',
    read: 'full',
    peerReviewed: true,
  },
  mednis1991: {
    id: 'mednis1991',
    authors: 'Mednis',
    year: 1991,
    venue: 'Memoirs of the Queensland Museum',
    url: 'https://archive.org/details/biostor-245696',
    read: 'full',
    peerReviewed: true,
  },
  lillisMooney2018: {
    id: 'lillisMooney2018',
    authors: 'Lillis and Mooney',
    year: 2018,
    venue: 'Coral Reefs',
    doi: '10.1007/s00338-018-1684-z',
    read: 'full',
    peerReviewed: true,
  },
  salgadoCruz2025: {
    id: 'salgadoCruz2025',
    authors: 'Salgado Cruz et al.',
    year: 2025,
    venue: 'Journal of Fish Biology',
    doi: '10.1111/jfb.70005',
    read: 'abstract',
    peerReviewed: true,
  },
  schaerer2012: {
    id: 'schaerer2012',
    authors: 'Schärer et al.',
    year: 2012,
    venue: 'Endangered Species Research',
    doi: '10.3354/esr00457',
    read: 'abstract',
    peerReviewed: true,
  },
  simmons2021: {
    id: 'simmons2021',
    authors: 'Simmons et al.',
    year: 2021,
    venue: 'PLOS ONE',
    doi: '10.1371/journal.pone.0244599',
    read: 'full',
    peerReviewed: true,
  },
  staaterman2014: {
    id: 'staaterman2014',
    authors: 'Staaterman et al.',
    year: 2014,
    venue: 'Marine Ecology Progress Series',
    doi: '10.3354/meps10911',
    read: 'full',
    peerReviewed: true,
  },
  butler2016: {
    id: 'butler2016',
    authors: 'Butler et al.',
    year: 2016,
    venue: 'Journal of Experimental Marine Biology and Ecology',
    doi: '10.1016/j.jembe.2016.03.006',
    read: 'full',
    peerReviewed: true,
  },
  locascio2016: {
    id: 'locascio2016',
    authors: 'Locascio and Burton',
    year: 2016,
    venue: 'Fishery Bulletin',
    doi: '10.7755/FB.114.1.9',
    read: 'full',
    peerReviewed: true,
  },
  hatch2021: {
    id: 'hatch2021',
    authors: 'Hatch',
    year: 2021,
    venue: 'NOAA Office of National Marine Sanctuaries',
    url: 'https://sanctuaries.noaa.gov/news/jun21/monitoring-reefs-florida-keys.html',
    read: 'full',
    peerReviewed: false,
    kind: 'agency',
  },
  minier2023: {
    id: 'minier2023',
    authors: 'Minier et al.',
    year: 2023,
    venue: 'Marine Biology',
    doi: '10.1007/s00227-023-04206-3',
    read: 'full',
    peerReviewed: true,
  },
  minier2025: {
    id: 'minier2025',
    authors: 'Minier et al.',
    year: 2025,
    venue: 'PLOS Computational Biology',
    doi: '10.1371/journal.pcbi.1012050',
    read: 'full',
    peerReviewed: true,
  },
};

export const REGION_SOURCES: Readonly<Record<RegionId, RegionSources>> = {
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
  great_barrier_reef: {
    regionId: 'great_barrier_reef',
    studiedPlaces: 'Lizard Island and Feather Reef, Great Barrier Reef, Australia',
    siteNote:
      'The preprint that describes the MARRS recordings does not name the reef. Its acknowledgements point to Moore Reef, off Cairns, so that placement is inferred, and no study read covers Moore Reef itself.',
    notes: [
      {
        band: 'low',
        attributedTo: 'fish choruses in the evening and at night, with peak frequencies of roughly 100 to 750 Hz in individual studies',
        detail: 'with sources that the authors suggest but did not confirm, such as squirrelfish or soldierfish, bigeyes and batfish',
        basis: 'inferred',
        cites: ['mcwilliam2017', 'simpson2004', 'mccauleyCato1998'],
      },
      {
        band: 'low',
        attributedTo: 'humpback whale song (Megaptera novaeangliae), which in published studies reaches both bands',
        detail:
          'with energy mostly between 100 and 4,000 Hz in song recorded off eastern Australia, and the whales are reported in Great Barrier Reef waters from June to September',
        basis: 'observed',
        cites: ['smith2012', 'mednis1991'],
      },
      {
        band: 'high',
        attributedTo: 'snapping shrimp (Alpheidae)',
        detail: 'whose snaps are broadband and make a crackle across the high band, assigned by the authors from the character of the sound',
        basis: 'inferred',
        cites: ['simpson2004', 'gordon2018', 'williams2025preprint'],
      },
      {
        band: 'high',
        attributedTo:
          'humpback whale song (Megaptera novaeangliae), whose energy in song recorded off eastern Australia lies mostly between 100 and 4,000 Hz and so overlaps the lower part of this band',
        detail: 'and the whales are reported in Great Barrier Reef waters from June to September',
        basis: 'observed',
        cites: ['smith2012', 'mednis1991'],
      },
    ],
  },
  mexican_caribbean: {
    regionId: 'mexican_caribbean',
    studiedPlaces: 'Xcalak reefs, Parque Nacional Arrecifes de Xcalak, Quintana Roo, Mexico',
    siteNote:
      'The study of these recordings is a preprint, which is not peer reviewed. The Nassau grouper sounds were reported at a spawning site in the same national park, not on the shallow reefs. Peer-reviewed support for snapping shrimp comes from reefs in the US Virgin Islands, a different place.',
    notes: [
      {
        band: 'low',
        attributedTo: 'unidentified fish pulses and knocks, with frequencies from about 100 to 900 Hz',
        detail: 'which the authors of a preprint count as putative fish sounds and do not assign to any group of animals',
        basis: 'inferred',
        cites: ['williams2025preprint', 'chapuis2025'],
      },
      {
        band: 'low',
        attributedTo: 'Nassau grouper (Epinephelus striatus), whose courtship-related sound was reported at a spawning site in the same national park',
        detail: 'about 30 m deep, on a deep site and not on the shallow reefs',
        basis: 'inferred',
        cites: ['salgadoCruz2025', 'schaerer2012'],
      },
      {
        band: 'high',
        attributedTo: 'snapping shrimp (Alpheidae)',
        detail:
          'whose snaps are broadband and were counted as a sound type at Xcalak in a preprint, with peer-reviewed support from the US Virgin Islands, a different place',
        basis: 'inferred',
        cites: ['williams2025preprint', 'lillisMooney2018'],
      },
      {
        band: 'high',
        attributedTo: 'a scraping sound that the authors of a preprint describe as indicative of parrotfish grazing',
        detail: 'which is broadband and so reaches both bands',
        basis: 'inferred',
        cites: ['williams2025preprint'],
      },
    ],
  },
  florida_keys: {
    regionId: 'florida_keys',
    studiedPlaces:
      "Eastern Sambo and Western Dry Rocks in the lower Florida Keys, with species-level fish calls from Riley's Hump, Tortugas South Ecological Reserve",
    siteNote:
      "The species-level calls come from Riley's Hump, a site about 30 m deep and about 100 km west of Key West, not from the reefs of these sites. Some sources describe near-shore habitats of the Keys and Florida Bay, and the NOAA item is a web article, which is not peer reviewed.",
    notes: [
      {
        band: 'low',
        attributedTo: 'groupers, squirrelfish and damselfish',
        detail: 'which the authors assigned to a range from 50 to 300 Hz from earlier literature, without identifying any animal at these reefs',
        basis: 'general',
        cites: ['simmons2021'],
      },
      {
        band: 'low',
        attributedTo:
          'black grouper (Mycteroperca bonaci), longspine squirrelfish (Holocentrus rufus) and bicolor damselfish (Stegastes partitus), whose calls were recorded at about 60 to 120 Hz, 300 to 400 Hz and 500 to 800 Hz',
        detail: "with video or hand-held animals at Riley's Hump, a different place",
        basis: 'observed',
        cites: ['locascio2016'],
      },
      {
        band: 'high',
        attributedTo: 'snapping shrimp (Alpheidae)',
        detail:
          'whose snaps are broadband; the studies do not agree on one frequency range for them, and the authors assigned the shrimp from earlier literature and the character of the sound',
        basis: 'general',
        cites: ['simmons2021', 'staaterman2014', 'butler2016', 'hatch2021'],
      },
    ],
  },
  society_islands: {
    regionId: 'society_islands',
    studiedPlaces: 'Bora-Bora lagoon: a fringing reef, a barrier reef and a channel reef, the same three places as these sites',
    siteNote:
      'The studies measured these three places in 2021 and 2022. None of them identifies a species, and they disagree about the time of day when fish sound is loudest, so no single rule is given.',
    notes: [
      {
        band: 'low',
        attributedTo: 'fish, with peak frequencies measured at these three sites of about 170 to 350 Hz',
        detail: 'in a band that the authors cite as known to be dominated by fish sounds',
        basis: 'general',
        cites: ['minier2023', 'minier2025'],
      },
      {
        band: 'low',
        attributedTo: 'motorboat traffic at the channel site',
        detail: 'where the authors report that boat traffic strongly affects the sound while boats are running',
        basis: 'observed',
        cites: ['minier2025'],
      },
      {
        band: 'high',
        attributedTo: 'impulsive sounds that the authors attribute mainly to snapping shrimp',
        detail: 'which dominate the soundscape at night at all three sites',
        basis: 'inferred',
        cites: ['minier2025'],
      },
      {
        band: 'high',
        attributedTo: 'invertebrates in general, in a band from 2 to 10 kHz that the authors cite as dominated by invertebrate sound',
        detail: 'with peak frequencies measured at these three sites of about 3.7 to 6.3 kHz',
        basis: 'general',
        cites: ['minier2023'],
      },
    ],
  },
  maldives: {
    regionId: 'maldives',
    studiedPlaces: 'Fulhadhoo, Goidhoo Atoll, Maldives, and Kavaratti Atoll, Lakshadweep, India',
    siteNote:
      'By their coordinates these sites lie near Fulhadhoo, Goidhoo Atoll. The studies cited were made at Fulhadhoo and at Kavaratti Atoll in the Lakshadweep islands of India, on the same ridge of atolls far to the north, so part of what is reported describes a nearby place and not these exact sites.',
    notes: [
      {
        band: 'low',
        attributedTo: 'unidentified fish sounds (knocks, pops, croaks, rumbles, raspberries and grunts), with frequencies from about 50 to 1,000 Hz',
        detail: 'which the authors of a preprint count as putative fish sounds and do not assign to any group of animals; their upper edges reach just above this band',
        basis: 'inferred',
        cites: ['williams2025preprint', 'chapuis2025'],
      },
      {
        band: 'low',
        attributedTo: 'a fish chorus after sunset at Kavaratti, loudest at about 150 to 200 Hz',
        detail: 'which the authors inferred from similar choruses on the Great Barrier Reef, with the families they list being background from other studies',
        basis: 'inferred',
        cites: ['panicker2022', 'panicker2023'],
      },
      {
        band: 'high',
        attributedTo: 'snapping shrimp (Alpheidae)',
        detail:
          'whose snaps are broadband; the authors of a preprint counted them at their Maldives sites, with a higher false-positive rate for their snap detector there than in other places',
        basis: 'inferred',
        cites: ['williams2025preprint'],
      },
      {
        band: 'high',
        attributedTo: 'a night chorus of snapping shrimp at Kavaratti, loudest from dusk to dawn, in a band that starts at 2 kHz',
        detail: 'named from the character of the sound and the earlier literature, and louder at new moon and in lower wind',
        basis: 'inferred',
        cites: ['panicker2022', 'panicker2023'],
      },
    ],
  },
  kenya_coast: {
    regionId: 'kenya_coast',
    studiedPlaces: 'Lamu archipelago, Kenya',
    siteNote:
      'By their coordinates these sites lie in the Lamu archipelago, on the northern Kenyan coast. The only reef sound study of this coast that was read is a preprint, which is not peer reviewed, and it did not find the scraping sound it links to parrotfish grazing in the Kenyan recordings it analysed.',
    notes: [
      {
        band: 'low',
        attributedTo: 'unidentified fish, with few fish sounds detected: croaks and growls with frequencies from about 50 to 1,000 Hz',
        detail: 'which the authors of a preprint count as putative fish sounds, far fewer than the snaps they counted',
        basis: 'inferred',
        cites: ['williams2025preprint'],
      },
      {
        band: 'high',
        attributedTo: 'snapping shrimp (Alpheidae), which dominate the nearest studied Kenyan reefs',
        detail: 'with snaps that are broadband and far more numerous than any fish sound the authors of a preprint counted',
        basis: 'inferred',
        cites: ['williams2025preprint'],
      },
    ],
  },
};
