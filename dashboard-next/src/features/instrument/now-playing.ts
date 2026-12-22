import { create } from 'zustand';

/**
 * The one page-wide now-playing owner (07-04, UI-SPEC A-06; LISTEN-09). Several players can share a page, and
 * they share one output: a player that starts claims it, and the previous owner is asked to pause, so two
 * players never sound at once. (The deliberate neighbour crossfade inside one compare deck is one player with
 * two clips, so it holds one token.)
 *
 *  - `claim(token, pause)` makes `token` the owner and, when the owner changes, calls the previous owner's
 *    pause callback once. Claiming again with the owner's own token only refreshes its callback.
 *  - `release(token)` clears the owner when `token` holds it; it never pauses anyone.
 *
 * The callbacks live outside the store state (functions are not state); `owner` is the state, so a surface
 * can subscribe to who is playing.
 */

interface NowPlayingState {
  owner: string | null;
  claim: (token: string, pause: () => void) => void;
  release: (token: string) => void;
}

let ownerPause: (() => void) | null = null;

export const useNowPlaying = create<NowPlayingState>((set, get) => ({
  owner: null,
  claim: (token, pause) => {
    if (get().owner === token) {
      ownerPause = pause;
      return;
    }
    const previousPause = ownerPause;
    ownerPause = pause;
    // The new owner is recorded first, so the previous owner's own release (made while it pauses) is a no-op.
    set({ owner: token });
    previousPause?.();
  },
  release: (token) => {
    if (get().owner !== token) return;
    ownerPause = null;
    set({ owner: null });
  },
}));

/** The same store for code that is not a React component. */
export const nowPlaying = {
  claim: (token: string, pause: () => void) => useNowPlaying.getState().claim(token, pause),
  release: (token: string) => useNowPlaying.getState().release(token),
  owner: () => useNowPlaying.getState().owner,
};
