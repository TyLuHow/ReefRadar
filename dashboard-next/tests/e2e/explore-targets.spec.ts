import { test, expect, type Page } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { expectNoUnhandledApiCalls, mockApi } from './support/mock-api';
import { openExplore, stubOsmTiles } from './support/explore';

/**
 * Touch targets on /explore under coarse-pointer emulation (06-17, ATLAS-08; UI-SPEC "Touch targets" and "Phase 4 open
 * questions resolved here", item 3).
 *
 * Every button, link, row, option, switch, slider and radio on the page has a hit area of at least 44 x 44 px. Two classes
 * are exempt, and nothing else is:
 *  - a map mark (E-1): a 24 px button whose 44 px hit area is a circle, so no neighbour's hit area reaches its centre at the
 *    minimum spacing. The exemption is capped at the contract site count, read from contracts/bucket/v1/sites.json at test
 *    time, and a mark under its 24 px floor still fails (WCAG 2.5.8);
 *  - a link inside a sentence of the attribution row's prose (and the map's own attribution line, which MapLibre draws as
 *    text with the link inside, required by the OSM licence). The exemption is scoped to a paragraph inside the
 *    "Dataset attribution" section, the map attribution or a paragraph marked data-inline-links, never to a link on its own
 *    line: the DOI and licence links of the Inspector and the Overview are checked at full size.
 * Every exempt element is recorded and counted, so a new exempt control fails the sweep instead of passing it.
 *
 * The pass is meaningful: a positive control proves the emulation is a coarse pointer, and a second proves the sweep
 * finds an undersized link when one is injected.
 */

test.afterEach(({ page }) => {
  expectNoUnhandledApiCalls(page);
});

const MIN = 44;
const INTERACTIVE =
  'button, a[href], input:not([type="hidden"]), select, textarea, [role="slider"], [role="option"], [role="row"], [role="switch"], [role="radio"], [role="checkbox"], [role="tab"], [role="menuitem"], [role="columnheader"][tabindex]';

// tests/e2e -> tests -> dashboard-next -> repo root
const SITE_COUNT = (
  JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'contracts', 'bucket', 'v1', 'sites.json'), 'utf8')) as {
    sites: { site_id: string }[];
  }
).sites.length;
const RECORDED_SITE = (
  JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'data', 'audio-manifest.json'), 'utf8')) as {
    excerpts: { site_id: string }[];
  }
).excerpts[0]!.site_id;

interface Offender {
  selector: string;
  width: number;
  height: number;
  reason: string;
}

interface Sweep {
  checked: number;
  offenders: Offender[];
  exempt: string[];
}

/** Measure every interactive element of the page, in the page (scroll, probe and measure in one evaluate). */
async function sweep(page: Page): Promise<Sweep> {
  return page.evaluate(
    ({ interactive, min }) => {
      const describe = (el: Element) => {
        const id = el.id ? `#${el.id}` : '';
        const label = el.getAttribute('aria-label') ?? el.textContent?.trim().slice(0, 30) ?? '';
        return `${el.tagName.toLowerCase()}${id}[${el.getAttribute('role') ?? ''}] "${label}"`;
      };
      const visible = (el: Element) => {
        const r = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
      };
      /** The skip links are visually hidden until focused; they are measured focused, by the test below. */
      const visuallyHidden = (el: Element) => {
        const r = el.getBoundingClientRect();
        return r.width <= 1 && r.height <= 1;
      };
      const hits = (el: Element, x: number, y: number) => {
        const top = document.elementFromPoint(x, y);
        return top !== null && (top === el || el.contains(top));
      };

      const offenders: Offender[] = [];
      const exempt: string[] = [];
      let checked = 0;
      const seen = new Set<Element>();
      for (const el of Array.from(document.body.querySelectorAll<HTMLElement>(interactive))) {
        if (seen.has(el)) continue;
        seen.add(el);
        if (!visible(el) || visuallyHidden(el)) continue;
        checked += 1;
        el.scrollIntoView({ block: 'center', inline: 'center' });
        const r = el.getBoundingClientRect();
        if (r.width >= min && r.height >= min) continue;

        // E-1: a map mark keeps the WCAG 2.5.8 floor (24 px) and is recorded.
        if (el.hasAttribute('data-mark') && el.closest('[data-mark-layer]') !== null) {
          exempt.push(`mark: ${describe(el)}`);
          if (r.width < 24 - 0.5 || r.height < 24 - 0.5) {
            offenders.push({ selector: describe(el), width: Math.round(r.width), height: Math.round(r.height), reason: 'map mark under its 24 px floor' });
          }
          continue;
        }

        // A link inside a sentence: the attribution row's prose, the Bench's attribution sentence, the map's own attribution
        // line, or a paragraph marked data-inline-links. A link on its own line is never exempt.
        const parent = el.parentElement;
        if (el instanceof HTMLAnchorElement && parent !== null) {
          const inProse =
            (parent.tagName === 'P' &&
              (parent.closest('section[aria-label="Dataset attribution"]') !== null ||
                parent.closest('[data-inline-links]') !== null ||
                parent.closest('[data-testid="bench-attribution"]') !== null)) ||
            parent.classList.contains('maplibregl-ctrl-attrib-inner');
          const own = Array.from(parent.childNodes)
            .filter((node) => node.nodeType === Node.TEXT_NODE)
            .map((node) => node.textContent ?? '')
            .join('')
            .trim();
          if (inProse && own.length >= 3) {
            exempt.push(`inline-link: ${describe(el)}`);
            continue;
          }
        }

        // Painted box is smaller: it must reach 44 px through a probed expansion.
        let left = r.left;
        let top = r.top;
        let right = r.right;
        let bottom = r.bottom;
        for (const pseudo of ['::before', '::after']) {
          const cs = getComputedStyle(el, pseudo);
          if (cs.content === 'none' || cs.position !== 'absolute') continue;
          const pl = parseFloat(cs.left);
          const pt = parseFloat(cs.top);
          const pw = parseFloat(cs.width);
          const ph = parseFloat(cs.height);
          if ([pl, pt, pw, ph].some(Number.isNaN)) continue;
          const l = r.left + el.clientLeft + pl;
          const t = r.top + el.clientTop + pt;
          left = Math.min(left, l);
          top = Math.min(top, t);
          right = Math.max(right, l + pw);
          bottom = Math.max(bottom, t + ph);
        }
        const width = right - left;
        const height = bottom - top;
        const cx = (left + right) / 2;
        const cy = (top + bottom) / 2;
        const reachable = (
          [
            [left + 1, cy],
            [right - 1, cy],
            [cx, top + 1],
            [cx, bottom - 1],
          ] as Array<[number, number]>
        ).every(([x, y]) => hits(el, x, y));
        if (width < min - 0.5 || height < min - 0.5) {
          offenders.push({ selector: describe(el), width: Math.round(width), height: Math.round(height), reason: 'hit area under 44 px' });
        } else if (!reachable) {
          offenders.push({ selector: describe(el), width: Math.round(width), height: Math.round(height), reason: 'expansion is covered: elementFromPoint returns another element' });
        }
      }
      return { checked, offenders, exempt };
    },
    { interactive: INTERACTIVE, min: MIN },
  );
}

async function openState(page: Page, query: string): Promise<void> {
  if (query.includes('view=table')) {
    await mockApi(page);
    await stubOsmTiles(page);
    await page.goto(`/explore/${query}`, { waitUntil: 'load' });
    await expect(page.getByRole('region', { name: 'Site table' })).toBeVisible();
    await expect(page.locator('[data-site-row]').first()).toBeVisible();
  } else {
    await openExplore(page, query);
  }
  await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0);
}

const STATES = [
  { name: 'default', query: '' },
  { name: 'table', query: '?view=table' },
  { name: 'site selected', query: `?site=${RECORDED_SITE}` },
  { name: 'sound lens', query: '?lens=sound' },
] as const;

test.describe('touch targets on /explore under coarse-pointer emulation', () => {
  for (const size of [
    { width: 1440, height: 900 },
    { width: 768, height: 1024 },
  ]) {
    test.describe(`at ${size.width}`, () => {
      test.use({ hasTouch: true, isMobile: true, viewport: size });

      test('the emulation really is a coarse pointer', async ({ page }) => {
        await openState(page, '');
        expect(await page.evaluate(() => window.matchMedia('(pointer: coarse)').matches)).toBe(true);
      });

      for (const state of STATES) {
        test(`${state.name}: every control has a 44 x 44 px hit area`, async ({ page }) => {
          test.setTimeout(90_000);
          await openState(page, state.query);
          const { checked, offenders, exempt } = await sweep(page);
          expect(offenders.map((o) => `${o.selector}: ${o.width} x ${o.height} (${o.reason})`)).toEqual([]);
          expect(checked).toBeGreaterThan(0);
          test.info().annotations.push({ type: 'sweep', description: `${checked} controls checked; exempt: ${exempt.length}` });
          for (const entry of exempt.filter((item) => !item.startsWith('mark:'))) {
            test.info().annotations.push({ type: 'exempt', description: entry });
          }
          // E-1: at most one mark per contract site.
          const marks = exempt.filter((entry) => entry.startsWith('mark:'));
          expect(marks.length, `mark exemptions: ${marks.length} against ${SITE_COUNT} contract sites`).toBeLessThanOrEqual(SITE_COUNT);
        });
      }

      test('the DOI and licence links of the Inspector are 44 px (own-line links are never exempt)', async ({ page }) => {
        await openState(page, `?site=${RECORDED_SITE}`);
        const inspector = page.getByRole('complementary', { name: 'Inspector' });
        const sheet = page.getByRole('region', { name: 'Inspector' });
        const root = (await inspector.count()) > 0 ? inspector : sheet;
        const links = root.locator('a[href]');
        await expect(links.first()).toBeVisible();
        const sizes = await links.evaluateAll((anchors) =>
          anchors
            .filter((anchor) => anchor.getBoundingClientRect().width > 0)
            .map((anchor) => {
              const r = anchor.getBoundingClientRect();
              return { name: (anchor.textContent ?? '').trim().slice(0, 40), height: r.height, inSentence: anchor.parentElement?.tagName === 'P' };
            }),
        );
        expect(sizes.length).toBeGreaterThan(0);
        for (const link of sizes.filter((entry) => !entry.inSentence)) {
          expect(link.height, `${link.name} is ${link.height} px high`).toBeGreaterThanOrEqual(MIN - 0.5);
        }
      });
    });
  }

  test.describe('the skip links', () => {
    test.use({ hasTouch: true, isMobile: true, viewport: { width: 768, height: 1024 } });

    test('are 44 px high when focused', async ({ page }) => {
      await openState(page, '');
      for (const name of ['Skip to Atlas', 'Skip to Inspector']) {
        const link = page.getByRole('link', { name });
        await link.focus();
        const box = await link.boundingBox();
        expect(box, name).not.toBeNull();
        expect(box!.height, `${name} height`).toBeGreaterThanOrEqual(MIN - 0.5);
      }
    });
  });

  test.describe('the sweep is live', () => {
    test.use({ hasTouch: true, isMobile: true, viewport: { width: 768, height: 1024 } });

    test('an undersized link on its own line is reported, so a clean sweep above means something', async ({ page }) => {
      await openState(page, '');
      await page.evaluate(() => {
        const link = document.createElement('a');
        link.href = '#injected';
        link.textContent = 'x';
        link.style.cssText = 'display:block;width:20px;height:12px;font-size:10px';
        document.body.appendChild(link);
      });
      const { offenders } = await sweep(page);
      expect(offenders.length).toBeGreaterThan(0);
    });
  });
});
