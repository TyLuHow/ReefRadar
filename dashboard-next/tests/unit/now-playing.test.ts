import { afterEach, describe, expect, it, vi } from 'vitest';
import { nowPlaying, useNowPlaying } from '@/features/instrument/now-playing';

/**
 * The one page-wide now-playing owner (07-04, UI-SPEC A-06): a player that starts claims the output, and the
 * previous owner is asked to pause. Never two players sounding at once.
 */

afterEach(() => {
  useNowPlaying.getState().release('a');
  useNowPlaying.getState().release('b');
});

describe('now-playing store', () => {
  it('starts with no owner', () => {
    expect(useNowPlaying.getState().owner).toBeNull();
  });

  it("claiming b after a pauses a once and makes b the owner", () => {
    const pauseA = vi.fn();
    const pauseB = vi.fn();
    useNowPlaying.getState().claim('a', pauseA);
    expect(useNowPlaying.getState().owner).toBe('a');
    expect(pauseA).not.toHaveBeenCalled();
    useNowPlaying.getState().claim('b', pauseB);
    expect(pauseA).toHaveBeenCalledTimes(1);
    expect(pauseB).not.toHaveBeenCalled();
    expect(useNowPlaying.getState().owner).toBe('b');
  });

  it('releasing the owner clears it, and never pauses anyone', () => {
    const pauseA = vi.fn();
    useNowPlaying.getState().claim('a', pauseA);
    useNowPlaying.getState().release('a');
    expect(useNowPlaying.getState().owner).toBeNull();
    expect(pauseA).not.toHaveBeenCalled();
  });

  it('releasing a token that is not the owner changes nothing', () => {
    useNowPlaying.getState().claim('a', vi.fn());
    useNowPlaying.getState().release('b');
    expect(useNowPlaying.getState().owner).toBe('a');
  });

  it('claiming twice with the same token calls nothing', () => {
    const pauseA = vi.fn();
    useNowPlaying.getState().claim('a', pauseA);
    useNowPlaying.getState().claim('a', pauseA);
    expect(pauseA).not.toHaveBeenCalled();
    expect(useNowPlaying.getState().owner).toBe('a');
  });

  it('a previous owner that was released is not paused by the next claim', () => {
    const pauseA = vi.fn();
    useNowPlaying.getState().claim('a', pauseA);
    useNowPlaying.getState().release('a');
    useNowPlaying.getState().claim('b', vi.fn());
    expect(pauseA).not.toHaveBeenCalled();
  });

  it('the non-hook accessor drives the same store', () => {
    const pauseA = vi.fn();
    nowPlaying.claim('a', pauseA);
    expect(nowPlaying.owner()).toBe('a');
    nowPlaying.claim('b', vi.fn());
    expect(pauseA).toHaveBeenCalledTimes(1);
    expect(useNowPlaying.getState().owner).toBe('b');
    nowPlaying.release('b');
    expect(nowPlaying.owner()).toBeNull();
  });
});
