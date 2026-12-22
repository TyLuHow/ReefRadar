import { test, expect, type Locator, type Page } from '@playwright/test';
import { expectNoUnhandledApiCalls } from './support/mock-api';
import { openExplore } from './support/explore';

/**
 * Three recordings in the explore compare dialog (07-09, LISTEN-05, A11Y-02): the Phase 4 CompareDeck with
 * all three clips audible from one playhead. Headless Chromium has no listener, so the specs assert what the
 * deck sends to the engine, through the rows' `data-mix-gain` (the same `mixGainsN` values the transport gets),
 * the deck's `data-listening`, the transport state and the readout. What the cut sounds like is checked by ear
 * (UI-SPEC manual review, "Audio output").
 */

test.afterEach(({ page }) => {
  expectNoUnhandledApiCalls(page);
});

const A = 'ind_H1';
const B = 'ind_D1';
const C = 'ind_R1';
const START = '00:00.0 / 00:30.0';

/** Open /explore with the three-site compare set, open its dialog and wait until all three wells are drawn. */
async function openThree(page: Page) {
  await openExplore(page, `?site=${A}&cmp=${A},${B},${C}`);
  const bench = page.getByRole('region', { name: 'Listening bench' });
  await bench.getByRole('button', { name: `Compare ${A}, ${B} and ${C}`, exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Compare recordings' });
  await expect(dialog.locator('[data-compare-row]')).toHaveCount(3);
  await expect(dialog.locator('[data-spectrogram][data-ready="true"]')).toHaveCount(3);
  const deck = dialog.locator('[data-compare-deck]');
  const transport = dialog.getByRole('group', { name: 'Playback', exact: true });
  await expect(transport).toHaveAttribute('data-transport-status', 'idle');
  return { dialog, deck, transport, readout: transport.getByTestId('transport-readout') };
}

const gainOf = (deck: Locator, slot: string) => deck.locator(`[data-compare-row][data-slot="${slot}"]`).getAttribute('data-mix-gain');
const seconds = async (readout: Locator) => {
  const text = (await readout.textContent()) ?? '';
  const [minutes, rest] = text.split(' / ')[0]!.split(':');
  return Number(minutes) * 60 + Number(rest);
};

test.describe('three clips in the compare dialog', () => {
  test('play all, then switching to C leaves only C audible, from the same moment', async ({ page }) => {
    const { dialog, deck, transport, readout } = await openThree(page);
    await expect(readout).toHaveText(START);

    // Nothing is playing by itself, and the control says what pressing it does to three clips.
    await expect(transport.getByRole('button', { name: 'Play all' })).toBeEnabled();
    await expect(dialog.getByRole('slider', { name: 'Mix between recordings' })).toBeVisible();
    await expect(dialog.getByRole('slider', { name: 'Mix between A and B' })).toHaveCount(0);

    await transport.getByRole('button', { name: 'Play all' }).click();
    await expect(transport).toHaveAttribute('data-transport-status', 'playing');
    await expect(transport.getByRole('button', { name: 'Pause all' })).toBeVisible();
    await expect(readout).not.toHaveText(START);
    const before = await seconds(readout);

    // The "Listening to" switch: one segment per clip, with the site id under the letter.
    const listening = dialog.getByRole('radiogroup', { name: 'Listening to' });
    await expect(listening.getByRole('radio')).toHaveCount(3);
    await listening.getByRole('radio', { name: new RegExp(`^C\\s*${C}$`) }).click();

    await expect(deck).toHaveAttribute('data-listening', 'C');
    expect(await gainOf(deck, 'C')).toBe('1.000');
    expect(await gainOf(deck, 'A')).toBe('0.000');
    expect(await gainOf(deck, 'B')).toBe('0.000');
    await expect(deck.locator('[data-compare-row][data-slot="C"] [data-listening-bar]')).toHaveCount(1);
    await expect(deck.locator('[data-live-region="listening"]')).toHaveText('Listening to C');

    // A cut, not a restart: still playing, and the playhead did not go back.
    await expect(transport).toHaveAttribute('data-transport-status', 'playing');
    await expect.poll(() => seconds(readout)).toBeGreaterThanOrEqual(before);
    expect(before).toBeGreaterThan(0);
  });

  test('moving the crossfader from C blends only B and C, and clears the listening mark', async ({ page }) => {
    const { dialog, deck } = await openThree(page);
    const listening = dialog.getByRole('radiogroup', { name: 'Listening to' });
    await listening.getByRole('radio', { name: new RegExp(`^C\\s*${C}$`) }).click();
    await expect(deck).toHaveAttribute('data-listening', 'C');

    const mix = dialog.getByRole('slider', { name: 'Mix between recordings' });
    await expect(mix).toHaveAttribute('aria-valuetext', 'C only');
    await mix.focus();
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');

    await expect(mix).toHaveAttribute('aria-valuetext', '20% B, 80% C');
    await expect(deck).not.toHaveAttribute('data-listening', /.+/);
    expect(await gainOf(deck, 'A')).toBe('0.000');
    expect(Number(await gainOf(deck, 'B'))).toBeGreaterThan(0);
    expect(Number(await gainOf(deck, 'C'))).toBeGreaterThan(0);
  });

  test('the keys 1, 2 and 3 choose A, B and C while focus is inside the deck, and never blend A with C', async ({ page }) => {
    const { dialog, deck, transport } = await openThree(page);
    await transport.getByRole('button', { name: 'Play all' }).click();
    await expect(transport).toHaveAttribute('data-transport-status', 'playing');

    await dialog.getByRole('slider', { name: 'Mix between recordings' }).focus();
    for (const [key, slot, others] of [
      ['1', 'A', ['B', 'C']],
      ['2', 'B', ['A', 'C']],
      ['3', 'C', ['A', 'B']],
    ] as const) {
      await page.keyboard.press(key);
      await expect(deck).toHaveAttribute('data-listening', slot);
      expect(await gainOf(deck, slot)).toBe('1.000');
      for (const other of others) expect(await gainOf(deck, other)).toBe('0.000');
    }

    // Every step of the slider keeps A and C apart.
    const mix = dialog.getByRole('slider', { name: 'Mix between recordings' });
    await mix.focus();
    await page.keyboard.press('Home');
    for (let step = 0; step < 20; step += 1) {
      const a = Number(await gainOf(deck, 'A'));
      const c = Number(await gainOf(deck, 'C'));
      expect(a === 0 || c === 0).toBe(true);
      await page.keyboard.press('ArrowRight');
    }
  });
});
