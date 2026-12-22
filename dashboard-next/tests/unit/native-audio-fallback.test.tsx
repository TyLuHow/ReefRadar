// @vitest-environment jsdom
/**
 * NativeAudioFallback (07-22, LISTEN-09): the plain audio element a browser with no Web Audio gets.
 * jsdom has no media playback, so the element's play, pause and currentTime are stubbed; what is proven is
 * what the component asks of them: no play of its own, one shared output, and a playhead that follows
 * currentTime about four times a second only while playing.
 */
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NATIVE_PLAYHEAD_INTERVAL_MS, NO_WEB_AUDIO_NOTE, NativeAudioFallback } from '@/features/instrument/NativeAudioFallback';
import { nowPlaying } from '@/features/instrument/now-playing';
import type { SpectrogramHandle } from '@/features/instrument/Spectrogram';

const PATH = '/audio/marrs/ind_H1_20220830_120000.wav';

let playSpy: ReturnType<typeof vi.spyOn>;
let pauseSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.useFakeTimers();
  playSpy = vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => Promise.resolve());
  pauseSpy = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  const owner = nowPlaying.owner();
  if (owner !== null) nowPlaying.release(owner);
});

function well() {
  const setPlayhead = vi.fn();
  const ref = createRef<SpectrogramHandle>() as { current: SpectrogramHandle | null };
  ref.current = { setPlayhead };
  return { ref, setPlayhead };
}

function audioOf(container: HTMLElement): HTMLAudioElement {
  const element = container.querySelector('audio');
  if (element === null) throw new Error('no audio element rendered');
  return element;
}

describe('NativeAudioFallback', () => {
  it('renders audio controls with preload none, the given src and the given label, and never plays by itself', () => {
    const { container } = render(<NativeAudioFallback urlPath={PATH} label="Play ind_H1" />);
    const element = audioOf(container);
    expect(element.controls).toBe(true);
    expect(element.getAttribute('preload')).toBe('none');
    expect(element.getAttribute('src')).toBe(PATH);
    expect(element.getAttribute('aria-label')).toBe('Play ind_H1');
    expect(element.autoplay).toBe(false);
    vi.advanceTimersByTime(5000);
    expect(playSpy).not.toHaveBeenCalled();
    expect(nowPlaying.owner()).toBeNull();
  });

  it.each(['/audio/../secrets.wav', 'https://example.com/audio/x.wav', '/audio/marrs/x.mp3', '/other/x.wav', ''])('renders no audio element for %j', (bad) => {
    const { container } = render(<NativeAudioFallback urlPath={bad} label="Play x" />);
    expect(container.querySelector('audio')).toBeNull();
  });

  it('claims now-playing on the play event and pauses itself when another player claims', () => {
    const { container } = render(<NativeAudioFallback urlPath={PATH} label="Play ind_H1" />);
    fireEvent.play(audioOf(container));
    expect(nowPlaying.owner()).not.toBeNull();
    expect(pauseSpy).not.toHaveBeenCalled();
    act(() => nowPlaying.claim('other-player', vi.fn()));
    expect(pauseSpy).toHaveBeenCalledTimes(1);
    nowPlaying.release('other-player');
  });

  it('releases the output when it pauses, ends or unmounts', () => {
    const { container, unmount } = render(<NativeAudioFallback urlPath={PATH} label="Play ind_H1" />);
    const element = audioOf(container);
    fireEvent.play(element);
    fireEvent.pause(element);
    expect(nowPlaying.owner()).toBeNull();
    fireEvent.play(element);
    expect(nowPlaying.owner()).not.toBeNull();
    unmount();
    expect(nowPlaying.owner()).toBeNull();
  });

  it('while playing, writes currentTime to every well about every 250 ms; paused, the interval stops', () => {
    const first = well();
    const second = well();
    const { container } = render(<NativeAudioFallback urlPath={PATH} label="Play ind_H1" wells={[first.ref, second.ref]} />);
    const element = audioOf(container);
    let time = 0;
    Object.defineProperty(element, 'currentTime', { get: () => time, configurable: true });

    fireEvent.play(element);
    first.setPlayhead.mockClear();
    second.setPlayhead.mockClear();

    time = 1.25;
    act(() => void vi.advanceTimersByTime(NATIVE_PLAYHEAD_INTERVAL_MS));
    time = 1.5;
    act(() => void vi.advanceTimersByTime(NATIVE_PLAYHEAD_INTERVAL_MS));
    expect(first.setPlayhead.mock.calls.map(([seconds]) => seconds)).toEqual([1.25, 1.5]);
    expect(second.setPlayhead.mock.calls.map(([seconds]) => seconds)).toEqual([1.25, 1.5]);

    time = 1.75;
    first.setPlayhead.mockClear();
    fireEvent.pause(element);
    act(() => void vi.advanceTimersByTime(NATIVE_PLAYHEAD_INTERVAL_MS * 8));
    // One write for the held position at the pause, then nothing.
    expect(first.setPlayhead.mock.calls.map(([seconds]) => seconds)).toEqual([1.75]);
  });

  it('exports the one explanatory line verbatim', () => {
    expect(NO_WEB_AUDIO_NOTE).toBe('This browser has no Web Audio, so bands and level matching are off. The recording plays unfiltered, at its original level.');
  });
});
