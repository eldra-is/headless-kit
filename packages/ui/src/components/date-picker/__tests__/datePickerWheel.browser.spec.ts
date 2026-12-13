// @vitest-environment node
import { chromium, type Browser, type Page } from '@playwright/test';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { harness, sourcePath, type Harness } from './browserHarness';

/**
 * **What is painted while a wheel scrolls the page.** Chromium scrolls on the compositor; the
 * `scroll` event comes after a frame has been painted with the page moved. A `fixed` panel, moved
 * only from that event, was painted a wheel step behind its control on every other frame, then
 * snapped back: the bounce. Reading rects from script cannot see it, since script only ever sees
 * the state after its own update, so this reads the frames Chromium actually painted (a CDP
 * screencast): the control's bottom edge drawn in red, the panel's top edge in blue, and the gap
 * between them in a column of pixels, frame by frame.
 */

const ENTRY = `
import { createApp, h, ref } from 'vue';
import DatePicker from ${sourcePath('../DatePicker.vue')};
import Select from ${sourcePath('../../select/Select.vue')};
const a = ref('2026-12-18');
const b = ref('2026-12-18');
const fruit = ref('');
createApp({
  render: () =>
    h('div', { style: 'padding: 20rem 2rem 300rem; width: 30rem' }, [
      h('div', { id: 'page-picker' }, h(DatePicker, { modelValue: a.value, 'onUpdate:modelValue': (v) => (a.value = v), locale: 'en-GB', ariaLabel: 'Date', openOnFocus: false })),
      h('div', { id: 'page-select', style: 'margin-top: 3rem' }, h(Select, { modelValue: fruit.value, 'onUpdate:modelValue': (v) => (fruit.value = v), ariaLabel: 'Fruit', options: [{ value: 'a', label: 'Apple' }, { value: 'b', label: 'Banana' }] })),
      h('div', { id: 'box', style: 'margin-top: 3rem; height: 32rem; overflow: auto; border: 1px solid #ccc' },
        h('div', { style: 'padding: 14rem 1rem 200rem' },
          h('div', { id: 'box-picker' }, h(DatePicker, { modelValue: b.value, 'onUpdate:modelValue': (v) => (b.value = v), locale: 'en-GB', ariaLabel: 'Boxed date', openOnFocus: false })))),
    ]),
}).mount('#app');
`;

let browser: Browser;
let page: Harness;

beforeAll(async () => {
  browser = await chromium.launch();
  page = await harness(browser, ENTRY, '#box-picker input', async (p) => {
    await p.click('#page-picker [data-part="calendarButton"]');
    await p.waitForSelector('[role="dialog"]');
    await p.keyboard.press('Escape');
    await p.click('#page-select [data-part="trigger"]');
    await p.waitForSelector('[role="listbox"]');
  });
}, 120_000);

afterAll(async () => {
  await browser?.close();
}, 60_000);

/**
 * Opens the popup, marks the two edges, wheels `steps` times over `wheelAt` and returns, for each
 * painted frame where both edges show, the panel's top minus the control's bottom.
 */
async function paintedGaps(
  p: Page,
  open: string,
  control: string,
  panel: string,
  wheelAt: { x: number; y: number },
  steps = 10
): Promise<number[]> {
  const scrolled = await p.evaluate(() => scrollY);
  await p.click(open);
  expect(await p.evaluate(() => scrollY), 'opening does not scroll the page').toBe(scrolled);
  await p.waitForSelector(panel);
  const column = await p.evaluate(
    ([controlSel, panelSel]) => {
      const style = document.createElement('style');
      style.textContent = `${controlSel} { box-shadow: 0 3px 0 0 rgb(255, 0, 0) !important; }
        ${panelSel} { border-top: 3px solid rgb(0, 0, 255) !important; animation: none !important; box-shadow: none !important; }`;
      document.head.append(style);
      const c = document.querySelector(controlSel!)!.getBoundingClientRect();
      const q = document.querySelector(panelSel!)!.getBoundingClientRect();
      return Math.round(Math.max(c.left, q.left) + 40);
    },
    [control, panel]
  );
  await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const cdp = await p.context().newCDPSession(p);
  const frames: string[] = [];
  cdp.on('Page.screencastFrame', ({ data, sessionId }) => {
    frames.push(data);
    void cdp.send('Page.screencastFrameAck', { sessionId });
  });
  await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 });
  await p.waitForTimeout(200);
  await p.mouse.move(wheelAt.x, wheelAt.y);
  for (let i = 0; i < steps; i++) {
    await p.mouse.wheel(0, 25);
    await p.waitForTimeout(16);
  }
  await p.waitForTimeout(500);
  await cdp.send('Page.stopScreencast');
  await cdp.detach();
  return p.evaluate(
    async ([shots, x]) => {
      const gaps: number[] = [];
      for (const shot of shots as string[]) {
        const img = new Image();
        img.src = `data:image/png;base64,${shot}`;
        await img.decode();
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const g = canvas.getContext('2d')!;
        g.drawImage(img, 0, 0);
        const px = g.getImageData(x as number, 0, 1, img.height).data;
        let red = -1;
        let blue = -1;
        for (let y = 0; y < img.height; y++) {
          const [r, gr, b] = [px[y * 4]!, px[y * 4 + 1]!, px[y * 4 + 2]!];
          if (red < 0 && r > 220 && gr < 50 && b < 50) red = y;
          if (blue < 0 && b > 220 && r < 50 && gr < 50) blue = y;
        }
        if (red >= 0 && blue >= 0) gaps.push(blue - red);
      }
      return gaps;
    },
    [frames, column] as const
  );
}

const spread = (gaps: number[]) => Math.max(...gaps) - Math.min(...gaps);

describe('Painted frames while the wheel scrolls', { timeout: 60_000 }, () => {
  it('the date picker panel stays on its field in every frame the page scrolls', async () => {
    const p = await page.open();
    await p.setViewportSize({ width: 1280, height: 1000 });
    try {
      const gaps = await paintedGaps(
        p,
        '#page-picker [data-part="calendarButton"]',
        '#page-picker [data-part="field"]',
        '[role="dialog"][data-part="panel"]',
        { x: 900, y: 300 }
      );
      expect(gaps.length).toBeGreaterThan(4);
      expect(spread(gaps), gaps.join(',')).toBeLessThanOrEqual(1);
    } finally {
      await p.close();
    }
  });

  it("Select's panel stays on its trigger in every frame the page scrolls", async () => {
    const p = await page.open();
    await p.setViewportSize({ width: 1280, height: 1000 });
    try {
      await p.evaluate(() => window.scrollTo(0, 150));
      const gaps = await paintedGaps(
        p,
        '#page-select [data-part="trigger"]',
        '#page-select [data-part="trigger"]',
        '[role="listbox"]',
        { x: 900, y: 300 }
      );
      expect(gaps.length).toBeGreaterThan(4);
      expect(spread(gaps), gaps.join(',')).toBeLessThanOrEqual(1);
    } finally {
      await p.close();
    }
  });

  // An `overflow` box scrolls on the compositor too, and a panel teleported out of it (so the box
  // cannot clip it) can only follow from the scroll event: at most one wheel step behind, for a
  // frame, then exactly on its field. `autoUpdate`'s `animationFrame` polling measured no better.
  it('a panel whose field scrolls inside an overflow box is at most a step behind, then on it', async () => {
    const p = await page.open();
    await p.setViewportSize({ width: 1280, height: 1000 });
    try {
      await p.evaluate(() => document.getElementById('box')!.scrollIntoView({ block: 'start' }));
      const box = (await p.locator('#box').boundingBox())!;
      const gaps = await paintedGaps(
        p,
        '#box-picker [data-part="calendarButton"]',
        '#box-picker [data-part="field"]',
        '[role="dialog"][data-part="panel"]',
        { x: box.x + box.width - 20, y: box.y + 20 },
        6
      );
      expect(gaps.length).toBeGreaterThan(3);
      expect(spread(gaps), gaps.join(',')).toBeLessThanOrEqual(25);
      expect(gaps.at(-1), gaps.join(',')).toBe(gaps[0]);
    } finally {
      await p.close();
    }
  });
});
