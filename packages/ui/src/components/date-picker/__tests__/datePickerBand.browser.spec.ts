// @vitest-environment node
import { inflateSync } from 'node:zlib';
import { chromium, type Browser, type Page } from '@playwright/test';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { harness, sourcePath, type Harness } from './browserHarness';

/**
 * **A range is one band**, in one month as in two. A day button of a fixed size inside a cell the
 * panel had made wider left a gap between every pair of days, so the one-month band fell apart
 * into tiles while the two-month one, whose cells happened to be as wide as the buttons, held.
 * The range start's focus ring has to draw whole, over the band day beside it.
 */

const ENTRY = `
import { createApp, h, ref } from 'vue';
import DatePicker from ${sourcePath('../DatePicker.vue')};
const one = ref(['2026-12-20', '2026-12-24']);
const two = ref(['2026-12-28', '2027-01-04']);
const edge = ref(['2027-01-01', '2027-01-06']);
const picker = (id, value, months) =>
  h('div', { id, style: 'width: 22rem; margin-bottom: 1rem' },
    h(DatePicker, {
      mode: 'range',
      months,
      locale: 'en-GB',
      modelValue: value.value,
      'onUpdate:modelValue': (v) => (value.value = v),
      openOnFocus: false,
      ariaLabel: id,
    })
  );
createApp({
  render: () =>
    h('div', { style: 'padding: 2rem' }, [
      picker('one', one, 1),
      picker('two', two, 2),
      picker('edge', edge, 1),
    ]),
}).mount('#app');
`;

let browser: Browser;
let page: Harness;

const openPicker = async (p: Page, id: string): Promise<void> => {
  await p.click(`#${id} [data-part="calendarButton"]`);
  await p.waitForSelector('[data-part="day"]');
};

beforeAll(async () => {
  browser = await chromium.launch();
  page = await harness(browser, ENTRY, '#edge [data-part="calendarButton"]', async (p) => {
    await openPicker(p, 'one');
    await p.locator('[data-part="day"]').first().focus();
    await p.keyboard.press('ArrowRight');
  });
}, 120_000);

afterAll(async () => {
  await browser?.close();
}, 60_000);

/** Each band day's box, in date order, with its cell's. */
const band = (p: Page) =>
  p.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('[data-part="day"]')]
      .filter((b) => b.parentElement!.getAttribute('aria-selected') === 'true')
      .map((b) => {
        const r = b.getBoundingClientRect();
        const cell = b.parentElement!.getBoundingClientRect();
        return {
          date: b.dataset.date!,
          left: r.left,
          right: r.right,
          top: r.top,
          cell: cell.width,
        };
      })
  );

const expectOneBand = async (p: Page, days: number): Promise<void> => {
  const boxes = await band(p);
  expect(boxes).toHaveLength(days);
  for (const box of boxes) expect(box.right - box.left).toBeCloseTo(box.cell, 0);
  for (let i = 1; i < boxes.length; i++) {
    const [a, b] = [boxes[i - 1]!, boxes[i]!];
    if (a.top === b.top) expect(b.left - a.right, `${a.date} to ${b.date}`).toBeCloseTo(0, 0);
  }
};

/** One pixel of the page, as `[r, g, b]`. */
async function pixel(p: Page, x: number, y: number): Promise<number[]> {
  const png = await p.screenshot({ clip: { x, y, width: 1, height: 1 } });
  const chunks: Buffer[] = [];
  let colourType = 0;
  for (let at = 8; at < png.length;) {
    const length = png.readUInt32BE(at);
    const type = png.toString('ascii', at + 4, at + 8);
    const data = png.subarray(at + 8, at + 8 + length);
    if (type === 'IHDR') colourType = data[9]!;
    if (type === 'IDAT') chunks.push(data);
    at += length + 12;
  }
  // One pixel wide and one row high: every PNG filter leaves the bytes as they are.
  const row = inflateSync(Buffer.concat(chunks));
  expect([2, 6]).toContain(colourType);
  return [...row.subarray(1, 4)];
}

describe('The range band', { timeout: 30_000 }, () => {
  it('is one band across a week in a one-month panel', async () => {
    const p = await page.open();
    try {
      await openPicker(p, 'one');
      await expectOneBand(p, 5);
    } finally {
      await p.close();
    }
  });

  it('is one band in a two-month panel', async () => {
    const p = await page.open();
    try {
      await openPicker(p, 'two');
      await expectOneBand(p, 8);
    } finally {
      await p.close();
    }
  });

  it("draws the range start's focus ring whole, over the band day beside it", async () => {
    const p = await page.open();
    try {
      await openPicker(p, 'edge');
      const start = p.locator('[data-date="2027-01-01"]');
      await start.focus();
      await p.keyboard.press('ArrowRight');
      await p.keyboard.press('ArrowLeft');
      await expect.poll(() => start.evaluate((el) => el.matches(':focus-visible'))).toBe(true);
      const next = (await p.locator('[data-date="2027-01-02"]').boundingBox())!;
      const y = next.y + next.height / 2;
      const band = await pixel(p, next.x + next.width - 4, next.y + 4);
      const ringEdge = await pixel(p, next.x + 1, y);
      expect(ringEdge).not.toEqual(band);
    } finally {
      await p.close();
    }
  });
});
