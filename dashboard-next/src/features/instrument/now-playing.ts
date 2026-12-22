import { create } from 'zustand';

/**
 * RED skeleton (07-04, Task 2): the store's shape, with no behaviour yet. The GREEN commit fills it in.
 */

interface NowPlayingState {
  owner: string | null;
  claim: (token: string, pause: () => void) => void;
  release: (token: string) => void;
}

export const useNowPlaying = create<NowPlayingState>(() => ({
  owner: null,
  claim: () => undefined,
  release: () => undefined,
}));

export const nowPlaying = {
  claim: (token: string, pause: () => void) => useNowPlaying.getState().claim(token, pause),
  release: (token: string) => useNowPlaying.getState().release(token),
  owner: () => useNowPlaying.getState().owner,
};
