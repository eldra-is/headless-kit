// @vitest-environment node
import { chromium, type Browser, type Page } from '@playwright/test';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { harness, sourcePath, type Harness } from './browserHarness';

/**
 * **A panel follows its control as the page scrolls, frame by frame.** Two things made it lag and
 * jump: `keepInView` held a panel at the viewport's edge once its field had scrolled past it, then
 * let it go; and nothing stopped a transition from animating the position written on every
 * scroll. Position never transitions on a popover panel: only the entrance animates.
 */

const ENTRY = `
import { createApp, h, ref } from 'vue';
import DatePicker from ${sourcePath('../DatePicker.vue')};
import Select from ${sourcePath('../../select/Select.vue')};
const value = ref('2026-12-18');
const fruit = ref('');
createApp({
  render: () =>
    h('div', { style: 'padding: 6rem 2rem 200rem; width: 30rem; display: grid; gap: 2rem' }, [
      h(DatePicker, { modelValue: value.value, 'onUpdate:modelValue': (v) => (value.value = v), locale: 'en-GB', ariaLabel: 'Date', openOnFocus: false }),
      h(Select, { modelValue: fruit.value, 'onUpdate:modelValue': (v) => (fruit.value = v), ariaLabel: 'Fruit', options: [{ value: 'a', label: 'Apple' }, { value: 'b', label: 'Banana' }] }),
    ]),
}).mount('#app');
`;

const PICKER_PANEL = '[role="dialog"][data-part="panel"]';
const POSITION = /\b(all|top|left|right|bottom|inset|transform|translate|scale|rotate)\b/;

let browser: Browser;
let page: Harness;

beforeAll(async () => {
  browser = await chromium.launch();
  page = await harness(browser, ENTRY, '[data-part="trigger"]', async (p) => {
    await p.click('[data-part="calendarButton"]');
    await p.waitForSelector(PICKER_PANEL);
    await p.keyboard.press('Escape');
    await p.click('[data-part="trigger"]');
    await p.waitForSelector('[role="listbox"]');
  });
}, 120_000);

afterAll(async () => {
  await browser?.close();
}, 60_000);

async function withPage(run: (p: Page) => Promise<void>): Promise<void> {
  const p = await page.open();
  try {
    await p.setViewportSize({ width: 1000, height: 560 });
    await run(p);
  } finally {
    await p.close();
  }
}

/** Scrolls the page in steps; after each frame, how far the panel's top is from the control's bottom. */
const gapsWhileScrolling = (p: Page, panel: string, control: string) =>
  p.evaluate(
    async ([panelSel, controlSel]) => {
      const gaps: number[] = [];
      for (let i = 0; i < 16; i++) {
        window.scrollBy(0, 20);
        await new Promise((r) => requestAnimationFrame(() => r(null)));
        const panelEl =
          document.querySelector(panelSel!)!.closest('[data-part="panel"]') ??
          document.querySelector(panelSel!)!;
        gaps.push(
          Math.round(
            panelEl.getBoundingClientRect().top -
              document.querySelector(controlSel!)!.getBoundingClientRect().bottom
          )
        );
      }
      return gaps;
    },
    [panel, control]
  );

describe('A popover panel while the page scrolls', { timeout: 30_000 }, () => {
  it('the date picker panel transitions no position and follows its field every frame, off screen too', () =>
    withPage(async (p) => {
      await p.click('[data-part="calendarButton"]');
      await p.waitForSelector(PICKER_PANEL);
      const transition = await p.evaluate(
        (sel) => getComputedStyle(document.querySelector(sel)!).transitionProperty,
        PICKER_PANEL
      );
      expect(transition).not.toMatch(POSITION);
      const gaps = await gapsWhileScrolling(p, PICKER_PANEL, '[data-part="field"]');
      expect(new Set(gaps).size, gaps.join(',')).toBe(1);
    }));

  it("Select's panel transitions no position and follows its trigger every frame", () =>
    withPage(async (p) => {
      await p.click('[data-part="trigger"]');
      await p.waitForSelector('[role="listbox"]');
      const transition = await p.evaluate(() => {
        const listbox = document.querySelector('[role="listbox"]')!;
        return getComputedStyle(listbox.closest('[data-part="panel"]') ?? listbox)
          .transitionProperty;
      });
      expect(transition).not.toMatch(POSITION);
      const gaps = await gapsWhileScrolling(p, '[role="listbox"]', '[data-part="trigger"]');
      expect(new Set(gaps).size, gaps.join(',')).toBe(1);
    }));
});
