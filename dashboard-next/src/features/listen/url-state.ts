'use client';

import {
  createLoader,
  createParser,
  createSerializer,
  parseAsStringLiteral,
  useQueryStates,
  type inferParserType,
} from 'nuqs';
import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { excerptForSite } from '@/features/explore/recordings';
import type { BandId } from '@/features/instrument';
import { allExcerpts, ladderCandidateExcerpts, type AudioExcerpt } from '@/lib/audio-manifest';
import { noRecordingWithId } from './copy';

/**
 * The /listen URL state (07-23; LISTEN-04, LISTEN-05, LISTEN-06; UI-SPEC "URL state"). Every view state of
 * the Listening Bench lives in the address and nowhere else, so a copied link reopens the same clip, the same
 * comparison, the same listened clip, the same ladder rung and the same bands. The parameter names and
 * values are a one-way public contract (CONTEXT "Front door").
 *
 * Only manifest excerpt ids and fixed enum values are ever written (T-07-20, T-07-22): no free text, no site
 * data. A value that cannot be read is dropped by its parser, and `sanitizeListenUrl` cleans the address with
 * one replace and names the first id it dropped.
 *
 * History (Back must undo what a person did):
 * - push: `clip`, `cmp`;
 * - replace: `listen`, `rung`, `bands`.
 * nuqs promotes a whole throttled batch to a push as soon as one key in it asks for one, so every setter
 * here writes one key (or one push key and nothing else), and a push key and a replace key are never written
 * in one call. The one deliberate exception is the cleanup, which rewrites several keys in a single call with
 * history replace (it must not leave an entry behind).
 *
 * `cv` (the contract pin) belongs to features/contract. It is not in `listenParsers`, so nothing here reads,
 * writes or removes it (T-07-22).
 */

const PUSH = { history: 'push' } as const;
const REPLACE = { history: 'replace' } as const;

/** The featured default (UI-SPEC "Default clip"): the least-disturbed reference site's committed excerpt. */
export const FEATURED_EXCERPT_ID = 'ind_H1_20220830_120000';

/** The default comparison trio, written as excerpt ids (UI-SPEC "URL state"). */
export const DEFAULT_CMP: readonly string[] = [
  'ind_H1_20220830_120000',
  'ind_D1_20220830_120000',
  'ind_R1_20220830_120000',
];

/** The compare deck holds two or three clips. */
export const CMP_MIN = 2;
export const CMP_MAX = 3;

export const LISTEN_SLOTS = ['a', 'b', 'c'] as const;
/** The ladder's four rungs, in order (the status vocabulary; `unknown` is not a rung). */
export const LADDER_RUNGS = ['degraded', 'restored_early', 'restored_mid', 'healthy'] as const;
/** The band ids of the one band table (a test asserts it equals `BAND_TABLE`). */
export const BAND_KEYS = ['low', 'high'] as const satisfies readonly BandId[];

export type ListenSlot = (typeof LISTEN_SLOTS)[number];
export type LadderRung = (typeof LADDER_RUNGS)[number];

// ---- ids ----------------------------------------------------------------------

let chooserList: readonly AudioExcerpt[] | undefined;
let chooserIds: ReadonlySet<string> | undefined;

/**
 * Every committed excerpt a person can choose: the nine reference excerpts in manifest order, then the
 * same-minute ladder clips (flagged `surface: "ladder"`, they repeat a reference site id and are marked in
 * the list). The ids are the ones `clip` and `cmp` accept.
 */
export function chooserExcerpts(): readonly AudioExcerpt[] {
  chooserList ??= [...allExcerpts(), ...ladderCandidateExcerpts().filter((excerpt) => excerpt.surface === 'ladder')];
  return chooserList;
}

function knownIds(): ReadonlySet<string> {
  chooserIds ??= new Set(chooserExcerpts().map((excerpt) => excerpt.excerpt_id));
  return chooserIds;
}

export interface ParsedClip {
  /** The excerpt id. */
  id: string;
  /** True when the URL text was a bare site id and is rewritten to the excerpt id. */
  rewritten: boolean;
}

/**
 * An excerpt id as itself, a bare site id as that site's first reference excerpt (`rewritten`), and anything
 * else (unknown, empty, a site without a recording) as null.
 */
export function parseClip(raw: string): ParsedClip | null {
  if (knownIds().has(raw)) return { id: raw, rewritten: false };
  const first = excerptForSite(raw);
  return first === undefined ? null : { id: first.excerpt_id, rewritten: true };
}

export interface ParsedCmp {
  /** The valid, distinct excerpt ids in slot order, at most three. */
  ids: string[];
  /** The URL texts that were dropped: unknown, recording-less or repeated ids (an empty text is kept as ''). */
  dropped: string[];
  /** True when at least one id was a bare site id rewritten to its excerpt id. */
  rewritten: boolean;
}

/** `cmp` text to slot order: unknown and repeated ids are dropped and reported, bare site ids resolve, more than three are cut. */
export function parseCmp(raw: string): ParsedCmp {
  const ids: string[] = [];
  const dropped: string[] = [];
  let rewritten = false;
  for (const part of raw.split(',')) {
    const clip = parseClip(part);
    if (clip === null || ids.includes(clip.id)) {
      dropped.push(part);
      continue;
    }
    if (clip.rewritten) rewritten = true;
    if (ids.length < CMP_MAX) ids.push(clip.id);
  }
  return { ids, dropped, rewritten };
}

// ---- parsers ------------------------------------------------------------------

const parseAsClip = createParser<string>({
  parse: (query) => parseClip(query)?.id ?? null,
  serialize: (value) => value,
});

const parseAsCmp = createParser<string[]>({
  // Fewer than two valid ids is no comparison: null falls back to the default trio.
  parse: (query) => {
    const { ids } = parseCmp(query);
    return ids.length >= CMP_MIN ? ids : null;
  },
  serialize: (value) => value.join(','),
  eq: (a, b) => a.length === b.length && a.every((id, index) => id === b[index]),
});

export const LISTEN_DEFAULTS = {
  clip: FEATURED_EXCERPT_ID,
  cmp: DEFAULT_CMP as string[],
  listen: 'a' as ListenSlot,
  rung: 'degraded' as LadderRung,
  /** Absent means both bands: the whole recording. */
  bands: null,
} as const;

export const listenParsers = {
  clip: parseAsClip.withDefault(LISTEN_DEFAULTS.clip).withOptions(PUSH),
  cmp: parseAsCmp.withDefault(LISTEN_DEFAULTS.cmp).withOptions(PUSH),
  listen: parseAsStringLiteral(LISTEN_SLOTS).withDefault(LISTEN_DEFAULTS.listen).withOptions(REPLACE),
  rung: parseAsStringLiteral(LADDER_RUNGS).withDefault(LISTEN_DEFAULTS.rung).withOptions(REPLACE),
  bands: parseAsStringLiteral(BAND_KEYS).withOptions(REPLACE),
};

export type ListenState = inferParserType<typeof listenParsers>;
/** A set of changes to the address: a key set to null falls back to its default. */
export type ListenPatch = { [K in keyof ListenState]?: ListenState[K] | null };

const LISTEN_KEYS = Object.keys(listenParsers) as (keyof ListenState)[];
const loadListen = createLoader(listenParsers);
const serializeListen = createSerializer(listenParsers);

// ---- cleanup ------------------------------------------------------------------

export interface ListenCleanup {
  /** The changes that make the address valid and canonical, or null when it already is (no replace is issued). */
  patch: ListenPatch | null;
  /** Polite notice for the first id that was dropped, or null. */
  notice: string | null;
}

/**
 * Validate the address as it is (`raw`) and say what to rewrite. The parsers silently drop what they cannot
 * read, so the parsed state alone cannot say the address is dirty; any `/listen` key whose text is not the
 * canonical form of the parsed state goes into the patch (a bare site id, a default written out, an unknown
 * value). Keys outside `listenParsers` (`cv`) are never compared. The notice names the first dropped id
 * through `noRecordingWithId`, which truncates it; the caller renders it as text.
 */
export function sanitizeListenUrl(raw: URLSearchParams): ListenCleanup {
  const state = loadListen(raw);
  const canonical = new URLSearchParams(serializeListen(state));

  const patch: ListenPatch = {};
  for (const key of LISTEN_KEYS) {
    if (raw.has(key) && raw.get(key) !== canonical.get(key)) (patch as Record<string, unknown>)[key] = state[key];
  }

  let droppedId: string | undefined;
  const rawClip = raw.get('clip');
  if (rawClip !== null && rawClip !== '' && parseClip(rawClip) === null) droppedId = rawClip;
  if (droppedId === undefined) {
    const rawCmp = raw.get('cmp');
    if (rawCmp !== null) droppedId = parseCmp(rawCmp).dropped.find((id) => id !== '');
  }

  return {
    patch: Object.keys(patch).length === 0 ? null : patch,
    notice: droppedId === undefined ? null : noRecordingWithId(droppedId),
  };
}

// ---- hook ---------------------------------------------------------------------

// The notice outlives the cleanup that finds it (the address no longer carries the id afterwards), so it sits
// in a tiny external store rather than in component state; the first mount of the hook sets it, always.
let currentNotice: string | null = null;
const noticeListeners = new Set<() => void>();

function setListenNotice(next: string | null) {
  if (currentNotice === next) return;
  currentNotice = next;
  for (const listener of noticeListeners) listener();
}

function subscribeNotice(listener: () => void) {
  noticeListeners.add(listener);
  return () => {
    noticeListeners.delete(listener);
  };
}

export interface ListenUrl {
  clip: string;
  cmp: string[];
  listen: ListenSlot;
  rung: LadderRung;
  /** One band, or null for both (the whole recording). */
  bands: BandId | null;
  /** The notice for a dropped id, or null. It is set once, when the address is cleaned. */
  notice: string | null;
  /** Choose the featured clip: one history entry. */
  setClip: (id: string) => void;
  /** Set the comparison set: one history entry. */
  setCmp: (ids: readonly string[]) => void;
  setListen: (slot: ListenSlot) => void;
  setRung: (rung: LadderRung) => void;
  /** One band, or null for both; replaces the history entry. */
  setBands: (band: BandId | null) => void;
}

/**
 * The /listen address as state. On first mount it cleans the address once with a single replace (a bare site
 * id becomes its excerpt id; an unknown, repeated or recording-less id is dropped) and keeps the notice.
 */
export function useListenUrl(): ListenUrl {
  const [state, setState] = useQueryStates(listenParsers);
  const notice = useSyncExternalStore(subscribeNotice, () => currentNotice, () => null);
  const cleaned = useRef(false);

  useEffect(() => {
    if (cleaned.current) return;
    cleaned.current = true;
    const result = sanitizeListenUrl(new URLSearchParams(window.location.search));
    if (result.patch !== null) void setState(result.patch, REPLACE);
    setListenNotice(result.notice);
  }, [setState]);

  const writers = useMemo(
    () => ({
      // A write that changes nothing issues no update, so choosing the clip already shown adds no history entry.
      setClip: (id: string) => {
        void setState((current) => (current.clip === id ? {} : { clip: id }), PUSH);
      },
      setCmp: (ids: readonly string[]) => {
        void setState((current) => (current.cmp.length === ids.length && current.cmp.every((id, i) => id === ids[i]) ? {} : { cmp: [...ids] }), PUSH);
      },
      setListen: (slot: ListenSlot) => {
        void setState({ listen: slot }, REPLACE);
      },
      setRung: (rung: LadderRung) => {
        void setState({ rung }, REPLACE);
      },
      setBands: (band: BandId | null) => {
        void setState({ bands: band }, REPLACE);
      },
    }),
    [setState],
  );

  return { clip: state.clip, cmp: state.cmp, listen: state.listen, rung: state.rung, bands: state.bands, notice, ...writers };
}
