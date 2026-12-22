// @vitest-environment jsdom
import { act as rtlAct, render, renderHook, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createLoader, createSerializer } from 'nuqs';
import { withNuqsTestingAdapter, type UrlUpdateEvent } from 'nuqs/adapters/testing';
import { createElement } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { BAND_TABLE } from '@/features/instrument';
import { RecordingChooser } from '@/features/listen/RecordingChooser';
import {
  BAND_KEYS,
  DEFAULT_CMP,
  FEATURED_EXCERPT_ID,
  LISTEN_DEFAULTS,
  chooserExcerpts,
  listenParsers,
  parseClip,
  parseCmp,
  sanitizeListenUrl,
  useListenUrl,
} from '@/features/listen/url-state';
import { noRecordingWithId, playbackStopped } from '@/features/listen/copy';
import { echoValue } from '@/features/explore/ids';
import { allExcerpts } from '@/lib/audio-manifest';

/**
 * The /listen address (07-23, LISTEN-04, LISTEN-05, LISTEN-06): every key's parser, push versus replace, the
 * cleanup, and the Choose a recording list. Ids are read from the audio manifest, never typed here.
 */

const REFERENCE = allExcerpts();
const FIRST = REFERENCE[0]!;
const SECOND = REFERENCE.find((excerpt) => excerpt.site_id !== FIRST.site_id)!;
const THIRD = REFERENCE.find((excerpt) => excerpt.site_id !== FIRST.site_id && excerpt.site_id !== SECOND.site_id)!;
/** A site that has a reference excerpt and a ladder clip: a bare site id for it must pick the reference excerpt. */
const LADDER = chooserExcerpts().filter((excerpt) => excerpt.surface === 'ladder');
const LADDER_CLIP = LADDER[0]!;
const parse = createLoader(listenParsers);
const serialize = createSerializer(listenParsers);

async function act(callback: () => void | Promise<void>) {
  await rtlAct(async () => {
    await callback();
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
}

function adapter(searchParams = '', updates: UrlUpdateEvent[] = []) {
  return withNuqsTestingAdapter({ searchParams, hasMemory: true, onUrlUpdate: (event) => updates.push(event) });
}

describe('parseClip', () => {
  it('accepts a reference excerpt id as itself', () => {
    expect(parseClip(FIRST.excerpt_id)).toEqual({ id: FIRST.excerpt_id, rewritten: false });
  });

  it('maps a bare site id to that site first reference excerpt id and flags the rewrite', () => {
    const first = REFERENCE.filter((excerpt) => excerpt.site_id === FIRST.site_id)
      .map((excerpt) => excerpt.excerpt_id)
      .sort()[0]!;
    expect(parseClip(FIRST.site_id)).toEqual({ id: first, rewritten: true });
    // A site that also has a ladder clip still resolves to a reference excerpt, never the ladder one.
    const ladderSite = parseClip(LADDER_CLIP.site_id)!;
    expect(REFERENCE.some((excerpt) => excerpt.excerpt_id === ladderSite.id)).toBe(true);
  });

  it('returns null for anything else: unknown, empty, markup, a prototype name', () => {
    for (const raw of ['nope', '', ' ', '<b>x</b>', '__proto__', 'constructor', `${FIRST.excerpt_id}x`]) {
      expect(parseClip(raw)).toBeNull();
    }
  });
});

describe('parseCmp', () => {
  it('keeps two or three ids in slot order, resolving site ids to excerpt ids', () => {
    const ids = [FIRST.excerpt_id, SECOND.site_id, THIRD.excerpt_id];
    const result = parseCmp(ids.join(','));
    expect(result.ids).toEqual([FIRST.excerpt_id, parseClip(SECOND.site_id)!.id, THIRD.excerpt_id]);
    expect(result.dropped).toEqual([]);
    expect(result.rewritten).toBe(true);
  });

  it('drops unknown and repeated ids and reports them', () => {
    const result = parseCmp(`${FIRST.excerpt_id},nope,${FIRST.excerpt_id},${SECOND.excerpt_id}`);
    expect(result.ids).toEqual([FIRST.excerpt_id, SECOND.excerpt_id]);
    expect(result.dropped).toEqual(['nope', FIRST.excerpt_id]);
  });

  it('cuts a fourth id', () => {
    const four = REFERENCE.slice(0, 4).map((excerpt) => excerpt.excerpt_id);
    expect(parseCmp(four.join(',')).ids).toEqual(four.slice(0, 3));
  });

  it('falls back to the default trio when fewer than two ids remain', () => {
    expect(parse(`?cmp=${FIRST.excerpt_id}`).cmp).toEqual(DEFAULT_CMP);
    expect(parse(`?cmp=${FIRST.excerpt_id},nope`).cmp).toEqual(DEFAULT_CMP);
    expect(parse('?cmp=nope').cmp).toEqual(DEFAULT_CMP);
  });
});

describe('the keys', () => {
  it('accepts listen a, b, c (default a), rung degraded to healthy (default degraded) and bands low or high (absent: both)', () => {
    expect(parse('').listen).toBe('a');
    for (const slot of ['a', 'b', 'c'] as const) expect(parse(`?listen=${slot}`).listen).toBe(slot);
    expect(parse('?listen=d').listen).toBe('a');
    expect(parse('').rung).toBe('degraded');
    for (const rung of ['degraded', 'restored_early', 'restored_mid', 'healthy'] as const) expect(parse(`?rung=${rung}`).rung).toBe(rung);
    expect(parse('?rung=unknown').rung).toBe('degraded');
    expect(parse('').bands).toBeNull();
    expect(parse('?bands=low').bands).toBe('low');
    expect(parse('?bands=high').bands).toBe('high');
    expect(parse('?bands=both').bands).toBeNull();
  });

  it('names exactly the bands of the one band table', () => {
    expect([...BAND_KEYS]).toEqual(BAND_TABLE.map((band) => band.id));
  });

  it('omits every default when serialising and round-trips every key', () => {
    expect(serialize(LISTEN_DEFAULTS)).toBe('');
    expect(FEATURED_EXCERPT_ID).toBe(LISTEN_DEFAULTS.clip);
    const state = { clip: LADDER_CLIP.excerpt_id, cmp: [FIRST.excerpt_id, SECOND.excerpt_id], listen: 'c' as const, rung: 'healthy' as const, bands: 'high' as const };
    const query = serialize(state);
    const params = new URLSearchParams(query);
    expect(params.get('clip')).toBe(LADDER_CLIP.excerpt_id);
    expect(params.get('cmp')).toBe(`${FIRST.excerpt_id},${SECOND.excerpt_id}`);
    expect(params.has('cv')).toBe(false);
    expect(parse(query)).toEqual(state);
  });
});

describe('history: push for clip and cmp, replace for listen, rung and bands', () => {
  async function run(write: (url: ReturnType<typeof useListenUrl>) => void) {
    const updates: UrlUpdateEvent[] = [];
    const { result } = renderHook(() => useListenUrl(), { wrapper: adapter('?cv=3', updates) });
    await act(async () => {
      write(result.current);
    });
    return { updates, result };
  }

  it('clip and cmp push one entry each', async () => {
    const clip = await run((url) => url.setClip(SECOND.excerpt_id));
    expect(clip.updates).toHaveLength(1);
    expect(clip.updates[0]!.options.history).toBe('push');
    expect(clip.updates[0]!.searchParams.get('clip')).toBe(SECOND.excerpt_id);
    const cmp = await run((url) => url.setCmp([FIRST.excerpt_id, SECOND.excerpt_id]));
    expect(cmp.updates).toHaveLength(1);
    expect(cmp.updates[0]!.options.history).toBe('push');
  });

  it('listen, rung and bands replace, one key per call, and never push', async () => {
    const listen = await run((url) => url.setListen('b'));
    const rung = await run((url) => url.setRung('healthy'));
    const bands = await run((url) => url.setBands('low'));
    for (const { updates } of [listen, rung, bands]) {
      expect(updates).toHaveLength(1);
      expect(updates[0]!.options.history).toBe('replace');
    }
    expect(bands.updates[0]!.searchParams.get('bands')).toBe('low');
    // Back to both bands removes the key.
    const both = await run((url) => url.setBands(null));
    expect(both.updates.every((update) => !update.searchParams.has('bands'))).toBe(true);
  });

  it('choosing the clip already shown adds no history entry', async () => {
    const { updates } = await run((url) => url.setClip(FEATURED_EXCERPT_ID));
    expect(updates).toHaveLength(0);
  });

  it('never reads or writes cv', async () => {
    const { updates, result } = await run((url) => url.setClip(SECOND.excerpt_id));
    expect(result.current).not.toHaveProperty('cv');
    // cv is carried untouched by nuqs, never named by the parsers.
    expect(Object.keys(listenParsers)).not.toContain('cv');
    for (const update of updates) expect(update.searchParams.get('cv')).toBe('3');
  });
});

describe('sanitizeListenUrl', () => {
  it('has nothing to do for a clean or empty address, and never looks at cv', () => {
    expect(sanitizeListenUrl(new URLSearchParams(''))).toEqual({ patch: null, notice: null });
    const clean = new URLSearchParams(`clip=${SECOND.excerpt_id}&bands=high&rung=healthy&cv=9`);
    expect(sanitizeListenUrl(clean)).toEqual({ patch: null, notice: null });
  });

  it('rewrites a bare site id with a patch and no notice', () => {
    const result = sanitizeListenUrl(new URLSearchParams(`clip=${SECOND.site_id}&cmp=${FIRST.site_id},${THIRD.site_id}`));
    expect(result.notice).toBeNull();
    expect(result.patch).toEqual({ clip: parseClip(SECOND.site_id)!.id, cmp: [parseClip(FIRST.site_id)!.id, parseClip(THIRD.site_id)!.id] });
  });

  it('drops an unknown clip, names it, and truncates a long one to 40 characters', () => {
    expect(sanitizeListenUrl(new URLSearchParams('clip=nope'))).toEqual({
      patch: { clip: LISTEN_DEFAULTS.clip },
      notice: noRecordingWithId('nope'),
    });
    expect(noRecordingWithId('nope')).toBe('No recording with the id “nope”.');
    const long = 'x'.repeat(60);
    expect(sanitizeListenUrl(new URLSearchParams(`clip=${long}`)).notice).toBe(`No recording with the id “${echoValue(long)}”.`);
    expect(echoValue(long)).toHaveLength(43);
  });

  it('drops an unknown or repeated cmp id with the same notice and falls back to the trio when under two remain', () => {
    const result = sanitizeListenUrl(new URLSearchParams(`cmp=${FIRST.excerpt_id},nope`));
    expect(result.notice).toBe(noRecordingWithId('nope'));
    expect(result.patch).toEqual({ cmp: DEFAULT_CMP });
    const repeated = sanitizeListenUrl(new URLSearchParams(`cmp=${FIRST.excerpt_id},${SECOND.excerpt_id},${FIRST.excerpt_id}`));
    expect(repeated.notice).toBe(noRecordingWithId(FIRST.excerpt_id));
  });

  it('cleans an unreadable enum value with no notice', () => {
    const result = sanitizeListenUrl(new URLSearchParams('bands=sideways&listen=z'));
    expect(result.notice).toBeNull();
    expect(result.patch).toEqual({ bands: null, listen: 'a' });
  });
});

describe('the notice is text', () => {
  it('renders markup in an id as characters, not as elements', () => {
    const notice = sanitizeListenUrl(new URLSearchParams('clip=<img src=x onerror=alert(1)>')).notice!;
    const { container } = render(createElement('p', null, notice));
    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).toBe(notice);
  });
});

describe('RecordingChooser (Choose a recording)', () => {
  it('is a labelled listbox with one option per committed excerpt: reference first, ladder clips marked', () => {
    render(createElement(RecordingChooser, { selectedId: FIRST.excerpt_id, onChoose: () => undefined }));
    const list = screen.getByRole('listbox', { name: 'Choose a recording' });
    const options = within(list).getAllByRole('option');
    expect(options).toHaveLength(chooserExcerpts().length);
    expect(chooserExcerpts().length).toBe(REFERENCE.length + LADDER.length);
    // Each option names its site id, place and recorded date.
    const first = options[0]!;
    expect(first).toHaveTextContent(FIRST.site_id);
    expect(first).toHaveTextContent(FIRST.recorded_at_recorder_clock.slice(0, 10));
    // Only the ladder clips carry the mark.
    expect(within(list).getAllByText('Ladder clip')).toHaveLength(LADDER.length);
  });

  it('marks the shown clip as selected', () => {
    render(createElement(RecordingChooser, { selectedId: SECOND.excerpt_id, onChoose: () => undefined }));
    const selected = screen.getAllByRole('option').filter((option) => option.getAttribute('aria-selected') === 'true');
    expect(selected).toHaveLength(1);
    expect(selected[0]).toHaveTextContent(SECOND.site_id);
  });

  it('reports the chosen excerpt id once, and nothing when the shown clip is chosen again', async () => {
    const onChoose = vi.fn();
    render(createElement(RecordingChooser, { selectedId: FIRST.excerpt_id, onChoose }));
    const user = userEvent.setup();
    const options = screen.getAllByRole('option');
    await user.click(options[1]!);
    expect(onChoose).toHaveBeenCalledTimes(1);
    expect(onChoose).toHaveBeenCalledWith(chooserExcerpts()[1]!.excerpt_id);
    onChoose.mockClear();
    await user.click(options[0]!);
    expect(onChoose).not.toHaveBeenCalled();
  });

  it('uses the contract place label when given and the country from the site id otherwise', () => {
    render(
      createElement(RecordingChooser, {
        selectedId: FIRST.excerpt_id,
        onChoose: () => undefined,
        placeOf: (siteId: string) => (siteId === FIRST.site_id ? 'Chosen Place Label' : undefined),
      }),
    );
    const options = screen.getAllByRole('option');
    expect(options[0]).toHaveTextContent('Chosen Place Label');
    const other = options.find((option) => option.textContent?.includes(SECOND.site_id) && !option.textContent.includes('Chosen'))!;
    expect(other.textContent).toMatch(/·/);
  });

  it('says what was stopped in one fixed sentence', () => {
    expect(playbackStopped(SECOND.excerpt_id)).toBe(`Playback stopped. Clip changed to ${SECOND.excerpt_id}.`);
  });
});
