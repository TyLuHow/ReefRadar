import type { Page } from '@playwright/test';

/**
 * Helpers for the Web Audio behaviour of the listening surfaces (07-04, LISTEN-01 and LISTEN-09).
 *
 * Headless Chromium has no listener, so specs assert what the browser did with the AudioContext (how many
 * were made, and what state they are in), never what was heard.
 */

declare global {
  interface Window {
    __audioContexts?: AudioContext[];
  }
}

/**
 * Records every AudioContext the page constructs in `window.__audioContexts`, by subclassing the real
 * constructor. Must run before the page's scripts: call it before `page.goto`.
 */
export async function installAudioContextRecorder(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const Original = window.AudioContext;
    if (!Original) return;
    window.__audioContexts = [];
    class RecordingAudioContext extends Original {
      constructor(...args: ConstructorParameters<typeof AudioContext>) {
        super(...args);
        window.__audioContexts?.push(this);
      }
    }
    window.AudioContext = RecordingAudioContext;
  });
}

/** How many AudioContexts the page has constructed so far. */
export async function audioContextCount(page: Page): Promise<number> {
  return page.evaluate(() => window.__audioContexts?.length ?? 0);
}

/** The state of the `index`th AudioContext the page constructed, or "none" when there is no such context. */
export async function audioContextState(page: Page, index = 0): Promise<AudioContextState | 'none'> {
  return page.evaluate((at) => window.__audioContexts?.[at]?.state ?? 'none', index);
}

/**
 * Holds every request whose URL matches `urlPattern` for `ms` milliseconds before letting it through, so a
 * spec can press Play while a recording is still on its way.
 */
export async function delayClip(page: Page, urlPattern: RegExp, ms: number): Promise<void> {
  await page.route(urlPattern, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, ms));
    await route.continue();
  });
}

/**
 * Removes Web Audio from the page (AudioContext and webkitAudioContext are undefined), to see the surface
 * as a browser without it would. Call before `page.goto`.
 */
export async function removeWebAudio(page: Page): Promise<void> {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'AudioContext', { value: undefined, configurable: true, writable: true });
    Object.defineProperty(window, 'webkitAudioContext', { value: undefined, configurable: true, writable: true });
  });
}
