// @vitest-environment node
import { chromium, type Browser, type Page } from '@playwright/test';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { harness, sourcePath, type Harness } from './browserHarness';

/**
 * **A click on an unfocused field selects the segment under the pointer.** The browser places the
 * caret after the `focus` event; the segment the focus handler chose was chosen against the old
 * caret and won, so the first click on a year selected the day. Only a keyboard focus chooses for
 * itself: the first incomplete segment, the first of a complete value, whichever way `Tab` came
 * from, as Eldra Studio's `UiDateTimeInput` does. happy-dom places no caret on a click.
 */

const ENTRY = `
import { createApp, h, ref } from 'vue';
import DatePicker from ${sourcePath('../DatePicker.vue')};
const field = (id, time, openOnFocus) => {
  const value = ref(time ? '2026-12-18T09:45:00' : '2026-12-18');
  return () => h('div', { id, style: 'width: 22rem; margin-bottom: 1rem' }, [
    h('button', { type: 'button', 'data-before': '' }, 'before'),
    h(DatePicker, {
      modelValue: value.value,
      'onUpdate:modelValue': (v) => (value.value = v),
      locale: 'en-GB',
      time,
      valueFormat: time ? 'iso' : 'date',
      openOnFocus,
      ariaLabel: id,
    }),
    h('button', { type: 'button', 'data-after': '' }, 'after'),
  ]);
};
const fields = [
  field('date-open', false, true),
  field('date-closed', false, false),
  field('datetime-open', true, true),
  field('datetime-closed', true, false),
];
createApp({ render: () => h('div', { style: 'padding: 2rem' }, fields.map((f) => f())) }).mount('#app');
`;

const IDS = ['date-open', 'date-closed', 'datetime-open', 'datetime-closed'] as const;

let browser: Browser;
let page: Harness;

beforeAll(async () => {
  browser = await chromium.launch();
  page = await harness(browser, ENTRY, '#datetime-closed input', async (p) => {
    await p.click('#date-closed input');
    await p.click('#date-closed [data-part="calendarButton"]');
    await p.waitForSelector('[data-part="day"]');
  });
}, 120_000);

afterAll(async () => {
  await browser?.close();
}, 60_000);

/** Each segment of the field's text: where it is, and the page point at its middle. */
const segments = (p: Page, id: string) =>
  p.evaluate((fieldId) => {
    const input = document.querySelector<HTMLInputElement>(`#${fieldId} input`)!;
    const style = getComputedStyle(input);
    const probe = document.createElement('span');
    probe.style.font = style.font;
    probe.style.letterSpacing = style.letterSpacing;
    probe.style.whiteSpace = 'pre';
    probe.style.position = 'absolute';
    document.body.append(probe);
    const width = (text: string) => {
      probe.textContent = text;
      return probe.getBoundingClientRect().width;
    };
    const box = input.getBoundingClientRect();
    const left = box.left + parseFloat(style.paddingLeft) + parseFloat(style.borderLeftWidth);
    const out = [...input.value.matchAll(/\d+/g)].map((match) => {
      const start = match.index!;
      const end = start + match[0].length;
      return {
        start,
        end,
        x: left + (width(input.value.slice(0, start)) + width(input.value.slice(0, end))) / 2,
        y: box.top + box.height / 2,
      };
    });
    probe.remove();
    return out;
  }, id);

const selection = (p: Page, id: string) =>
  p.evaluate((fieldId) => {
    const input = document.querySelector<HTMLInputElement>(`#${fieldId} input`)!;
    return {
      focused: document.activeElement === input,
      range: [input.selectionStart, input.selectionEnd],
    };
  }, id);

const settle = (p: Page) => p.evaluate(() => new Promise((r) => setTimeout(r, 50)));

describe('Pointer and keyboard focus on a segmented field', { timeout: 60_000 }, () => {
  it.each(IDS)(
    '%s: the first click on each segment of an unfocused field selects it',
    async (id) => {
      const p = await page.open();
      try {
        const all = await segments(p, id);
        expect(all.length).toBe(id.startsWith('datetime') ? 5 : 3);
        for (const segment of all) {
          await p.locator('body').click({ position: { x: 5, y: 5 } });
          await p.keyboard.press('Escape');
          await settle(p);
          expect((await selection(p, id)).focused).toBe(false);
          await p.mouse.click(segment.x, segment.y);
          await settle(p);
          const now = await selection(p, id);
          expect(now.focused).toBe(true);
          expect(now.range, `segment at ${segment.start}`).toEqual([segment.start, segment.end]);
        }
      } finally {
        await p.close();
      }
    }
  );

  it.each(IDS)('%s: Tab into the field selects the first segment', async (id) => {
    const p = await page.open();
    try {
      const [first] = await segments(p, id);
      await p.focus(`#${id} [data-part="calendarButton"]`);
      await p.keyboard.press('Tab');
      await settle(p);
      expect(await selection(p, id)).toEqual({ focused: true, range: [first!.start, first!.end] });
    } finally {
      await p.close();
    }
  });

  it.each(IDS)('%s: Shift+Tab into the field selects the first segment too', async (id) => {
    const p = await page.open();
    try {
      const [first] = await segments(p, id);
      await p.focus(`#${id} [data-after]`);
      await p.keyboard.press('Shift+Tab');
      await settle(p);
      expect(await selection(p, id)).toEqual({ focused: true, range: [first!.start, first!.end] });
    } finally {
      await p.close();
    }
  });
});
