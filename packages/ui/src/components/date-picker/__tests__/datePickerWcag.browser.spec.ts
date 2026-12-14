// @vitest-environment node
import { createRequire } from 'node:module';
import { chromium, type Browser, type Page } from '@playwright/test';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { harness, sourcePath, type Harness } from './browserHarness';

/**
 * The WCAG 2.2 AA criteria only a laid-out page can answer: every pointer target at least 24 by 24
 * CSS pixels (2.5.8), the field in focus never covered by its own panel (2.4.11), and text and
 * state indicators in contrast (1.4.3, axe-core's `color-contrast` in the browser, where it can
 * read colours; 1.4.11 for today's outline and a picked day's fill, measured here).
 */

const require = createRequire(createRequire(import.meta.url).resolve('vitest-axe'));
const AXE = require.resolve('axe-core/axe.min.js');

const ENTRY = `
import { createApp, h, ref } from 'vue';
import DatePicker from ${sourcePath('../DatePicker.vue')};
const timed = ref('2026-12-13T09:45');
const range = ref(['2026-12-10', '2026-12-16']);
createApp({
  render: () =>
    h('div', { style: 'padding: 2rem; display: grid; gap: 2rem; width: 30rem' }, [
      h('div', { id: 'timed' }, h(DatePicker, {
        modelValue: timed.value, 'onUpdate:modelValue': (v) => (timed.value = v),
        time: true, clearable: true, locale: 'en-GB', ariaLabel: 'timed', min: '2026-12-05',
      })),
      h('div', { id: 'range' }, h(DatePicker, {
        mode: 'range', modelValue: range.value, 'onUpdate:modelValue': (v) => (range.value = v),
        locale: 'en-GB', ariaLabel: 'range', size: 'sm', clearable: true,
      })),
    ]),
}).mount('#app');
`;

let browser: Browser;
let page: Harness;

beforeAll(async () => {
  browser = await chromium.launch();
  page = await harness(browser, ENTRY, '#range input', async (p) => {
    await p.click('#timed [data-part="calendarButton"]');
    await p.waitForSelector('[data-part="timeToggle"]');
    await p.click('[data-part="timeToggle"]');
    await p.click('[data-time-number="hour"]');
    await p.keyboard.press('Escape');
    await p.keyboard.press('Escape');
    await p.click('#range [data-part="calendarButton"]');
  });
}, 120_000);

afterAll(async () => {
  await browser?.close();
}, 60_000);

async function withPage(run: (p: Page) => Promise<void>): Promise<void> {
  const p = await page.open();
  try {
    await run(p);
  } finally {
    await p.close();
  }
}

/** Every button under `selector`, with its rendered size. */
const targets = (p: Page, selector: string) =>
  p.evaluate((sel) => {
    return [...document.querySelectorAll<HTMLElement>(sel)].map((el) => {
      const r = el.getBoundingClientRect();
      return {
        what:
          el.dataset.part ??
          el.dataset.timeNumber ??
          el.getAttribute('aria-label') ??
          el.textContent?.trim(),
        width: r.width,
        height: r.height,
      };
    });
  }, selector);

const small = (list: { width: number; height: number }[]) =>
  list.filter((t) => t.width < 24 || t.height < 24);

/** WCAG relative-luminance contrast between two computed colours. */
const contrast = (p: Page, a: string, b: string) =>
  p.evaluate(
    ([fg, bg]) => {
      const canvas = document.createElement('canvas').getContext('2d')!;
      const rgb = (colour: string) => {
        canvas.fillStyle = '#000';
        canvas.fillStyle = colour;
        canvas.fillRect(0, 0, 1, 1);
        const [r, g, b] = canvas.getImageData(0, 0, 1, 1).data;
        return [r!, g!, b!].map((v) => {
          const c = v / 255;
          return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
        });
      };
      const lum = (c: number[]) => 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
      const [l1, l2] = [lum(rgb(fg!)), lum(rgb(bg!))].sort((x, y) => y - x);
      return (l1! + 0.05) / (l2! + 0.05);
    },
    [a, b]
  );

describe('WCAG 2.2 AA in the browser', { timeout: 30_000 }, () => {
  it('2.5.8: every target in the field, the calendar and the action row is 24px or more', () =>
    withPage(async (p) => {
      expect(small(await targets(p, '#timed button, #range button'))).toEqual([]);
      await p.click('#timed [data-part="calendarButton"]');
      await p.waitForSelector('[data-part="actions"]');
      const calendar = await targets(p, '[data-part="panel"] button');
      expect(calendar.length).toBeGreaterThan(30);
      expect(small(calendar)).toEqual([]);
      await p.click('[data-part="timeToggle"]');
      const time = await targets(p, '[data-part="time"] button');
      expect(time).toHaveLength(6);
      expect(small(time)).toEqual([]);
      await p.click('[data-time-number="hour"]');
      expect(small(await targets(p, '[role="option"]'))).toEqual([]);
    }));

  it('2.4.11: a panel opened by focus never covers the field in focus, even with no room', () =>
    withPage(async (p) => {
      await p.setViewportSize({ width: 1280, height: 380 });
      for (const id of ['timed', 'range']) {
        await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
        await p.evaluate(
          (sel) => document.querySelector(sel)!.scrollIntoView({ block: 'center' }),
          `#${id}`
        );
        await p.click(`#${id} input`);
        await p.waitForSelector('[data-part="panel"]');
        const overlap = await p.evaluate(() => {
          const a = document.activeElement!.getBoundingClientRect();
          const b = document.querySelector('[data-part="panel"]')!.getBoundingClientRect();
          return (
            Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)) *
            Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left))
          );
        });
        expect(overlap, id).toBe(0);
        await p.keyboard.press('Escape');
      }
    }));

  it('1.4.3 and 1.4.11: text, today, picked days and the band are in contrast', () =>
    withPage(async (p) => {
      await p.click('#range [data-part="calendarButton"]');
      await p.waitForSelector('[data-part="day"]');
      await p.addScriptTag({ path: AXE });
      const result = await p.evaluate(async () => {
        const axe = (
          window as never as {
            axe: {
              run: (
                c: Element,
                o: object
              ) => Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }>;
            };
          }
        ).axe;
        return axe.run(document.querySelector('[data-part="panel"]')!, {
          runOnly: [
            'color-contrast',
            'aria-allowed-attr',
            'aria-required-children',
            'button-name',
            'aria-valid-attr-value',
          ],
        });
      });
      expect(
        result.violations.map(
          (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`
        )
      ).toEqual([]);

      const colours = await p.evaluate(() => {
        const panel = getComputedStyle(document.querySelector('[data-part="panel"]')!);
        const today = document.querySelector<HTMLElement>('[aria-current="date"]');
        const picked = getComputedStyle(document.querySelector('[data-date="2026-12-10"]')!);
        return {
          background: panel.backgroundColor,
          todayBorder: today ? getComputedStyle(today).borderTopColor : null,
          picked: picked.backgroundColor,
        };
      });
      expect(await contrast(p, colours.picked, colours.background)).toBeGreaterThanOrEqual(3);
      if (colours.todayBorder)
        expect(await contrast(p, colours.todayBorder, colours.background)).toBeGreaterThanOrEqual(
          3
        );
    }));
});
