// @vitest-environment node
import { chromium, type Browser, type Page } from '@playwright/test';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { harness, sourcePath, type Harness } from './browserHarness';

/**
 * **Where focus goes, and what a way out of the panel does to the value.** Focus never falls to
 * `<body>`: `Tab` from the panel's last stop closes it and moves on to whatever follows the picker,
 * `Shift+Tab` from its first goes back to the field, Escape puts focus on the field, and a press
 * outside leaves focus where it was pressed. Focusing a field opens the panel with focus left in
 * the field (`openOnFocus`). Where Cancel and Apply show, every way out but Apply puts the value
 * back as it was when the panel opened. The modal `<dialog>` cases are in `datePicker.browser.spec`.
 */

const PANEL = '[data-part="panel"]';

const ENTRY = `
import { createApp, h, ref } from 'vue';
import DatePicker from ${sourcePath('../DatePicker.vue')};
const values = {
  plain: ref('2026-12-18'),
  closed: ref('2026-12-18'),
  range: ref(['2026-12-18', '2026-12-22']),
  timed: ref('2026-12-18T09:45'),
  clear: ref('2026-12-18'),
};
window.values = values;
const picker = (id, props) =>
  h('div', { id, style: 'width: 30rem; margin-bottom: 2rem' }, [
    h('button', { type: 'button', 'data-before': '' }, 'before ' + id),
    h(DatePicker, {
      modelValue: values[id].value,
      'onUpdate:modelValue': (v) => (values[id].value = v),
      locale: 'en-GB',
      ariaLabel: id,
      ...props,
    }),
    h('button', { type: 'button', 'data-after': '' }, 'after ' + id),
  ]);
createApp({
  render: () =>
    h('div', { style: 'padding: 2rem; padding-bottom: 40rem' }, [
      h('button', { type: 'button', id: 'outside' }, 'Outside'),
      picker('plain', {}),
      picker('closed', { openOnFocus: false }),
      picker('range', { mode: 'range' }),
      picker('timed', { time: true }),
      picker('clear', { clearable: true }),
    ]),
}).mount('#app');
`;

let browser: Browser;
let page: Harness;

beforeAll(async () => {
  browser = await chromium.launch();
  page = await harness(browser, ENTRY, '#timed input', async (p) => {
    await p.click('#timed [data-part="calendarButton"]');
    await p.waitForSelector('[data-part="actions"]');
  });
}, 120_000);

afterAll(async () => {
  await browser?.close();
}, 60_000);

const where = (p: Page) =>
  p.evaluate(() => {
    const el = document.activeElement as HTMLElement;
    const panel = document.querySelector('[data-part="panel"]');
    return {
      tag: el.tagName,
      part: el.dataset.part ?? null,
      picker:
        ['plain', 'closed', 'range', 'timed', 'clear'].find((id) =>
          document.getElementById(id)!.contains(el)
        ) ?? null,
      after: el.hasAttribute('data-after'),
      inPanel: panel?.contains(el) ?? false,
    };
  });
const value = (p: Page, id: string) =>
  p.evaluate(
    (key) =>
      (window as never as Record<string, Record<string, { value: unknown }>>).values[key]!.value,
    id
  );
const panelOpen = async (p: Page) => (await p.$(PANEL)) !== null;
const settle = (p: Page) => p.evaluate(() => new Promise((r) => setTimeout(r, 60)));

async function withPage(run: (p: Page) => Promise<void>): Promise<void> {
  const p = await page.open();
  try {
    await run(p);
  } finally {
    await p.close();
  }
}

describe('Opening on focus', { timeout: 30_000 }, () => {
  it('opens on a click in the field, leaves focus there, and Tab walks into the panel', () =>
    withPage(async (p) => {
      await p.click('#plain input');
      await settle(p);
      expect(await panelOpen(p)).toBe(true);
      expect(await where(p)).toMatchObject({ part: 'control', picker: 'plain' });
      await p.keyboard.press('Tab');
      expect(await where(p)).toMatchObject({ inPanel: true });
    }));

  it('walks field, Clear, then the panel when there is a Clear button', () =>
    withPage(async (p) => {
      await p.click('#clear input');
      await settle(p);
      await p.keyboard.press('Tab');
      expect(await where(p)).toMatchObject({ part: 'clearButton', picker: 'clear' });
      await p.keyboard.press('Tab');
      expect(await where(p)).toMatchObject({ inPanel: true });
    }));

  it('opens when Tab arrives in the field', () =>
    withPage(async (p) => {
      await p.focus('#plain [data-part="calendarButton"]');
      expect(await panelOpen(p)).toBe(false);
      await p.keyboard.press('Tab');
      await settle(p);
      expect(await panelOpen(p)).toBe(true);
      expect(await where(p)).toMatchObject({ part: 'control', picker: 'plain' });
    }));

  it('with openOnFocus off, opens only from the button or Alt+ArrowDown', () =>
    withPage(async (p) => {
      await p.click('#closed input');
      await settle(p);
      expect(await panelOpen(p)).toBe(false);
      await p.keyboard.press('Alt+ArrowDown');
      await settle(p);
      expect(await panelOpen(p)).toBe(true);
      expect(await where(p)).toMatchObject({ part: 'day', inPanel: true });
    }));
});

describe('Focus out of the panel', { timeout: 30_000 }, () => {
  for (const id of ['plain', 'closed']) {
    it(`${id}: Tab from the last stop closes it and moves on past the picker`, () =>
      withPage(async (p) => {
        await p.click(`#${id} [data-part="calendarButton"]`);
        await p.waitForSelector(PANEL);
        expect(await where(p)).toMatchObject({ part: 'day' });
        await p.keyboard.press('Tab');
        await settle(p);
        expect(await panelOpen(p)).toBe(false);
        expect(await where(p)).toMatchObject({ after: true, picker: id });
      }));

    it(`${id}: Shift+Tab from the first stop goes back to the field`, () =>
      withPage(async (p) => {
        await p.click(`#${id} [data-part="calendarButton"]`);
        await p.waitForSelector(PANEL);
        for (let i = 0; i < 5; i++) await p.keyboard.press('Shift+Tab');
        expect(await where(p)).toMatchObject({ part: 'control', picker: id, inPanel: false });
      }));

    it(`${id}: Escape closes it with focus on the field, and it stays closed`, () =>
      withPage(async (p) => {
        await p.click(`#${id} [data-part="calendarButton"]`);
        await p.waitForSelector(PANEL);
        await p.keyboard.press('Escape');
        await settle(p);
        expect(await panelOpen(p)).toBe(false);
        expect(await where(p)).toMatchObject({ part: 'control', picker: id });
      }));
  }

  it('a press outside closes it and leaves focus on what was pressed', () =>
    withPage(async (p) => {
      await p.click('#plain input');
      await p.waitForSelector(PANEL);
      await p.click('#outside');
      await settle(p);
      expect(await panelOpen(p)).toBe(false);
      expect(await p.evaluate(() => document.activeElement?.id)).toBe('outside');
    }));

  it('a range opens under the field it came from, and Tab and Shift+Tab leave it the same way', () =>
    withPage(async (p) => {
      await p.click('#range [data-part="calendarButton"] >> nth=1');
      await p.waitForSelector(PANEL);
      const [panelLeft, endLeft] = await p.evaluate(() => [
        document.querySelector('[data-part="panel"]')!.getBoundingClientRect().left,
        document.querySelectorAll('#range [data-date-field]')[1]!.getBoundingClientRect().left,
      ]);
      expect(Math.abs(panelLeft! - endLeft!)).toBeLessThan(2);
      await p.keyboard.press('Tab');
      await settle(p);
      expect(await where(p)).toMatchObject({ after: true, picker: 'range' });
      expect(await panelOpen(p)).toBe(false);

      await p.click('#range [data-part="calendarButton"] >> nth=1');
      await p.waitForSelector(PANEL);
      for (let i = 0; i < 5; i++) await p.keyboard.press('Shift+Tab');
      expect(await where(p)).toMatchObject({ part: 'control', picker: 'range', inPanel: false });
    }));
});

describe('Cancel and Apply in a date and time popup', { timeout: 30_000 }, () => {
  const open = async (p: Page) => {
    await p.click('#timed [data-part="calendarButton"]');
    await p.waitForSelector('[data-part="actions"]');
    await p.click('[data-date="2026-12-24"]');
  };

  it('shows the row, and Apply commits, closes and puts focus on the field', () =>
    withPage(async (p) => {
      await open(p);
      expect(await panelOpen(p)).toBe(true);
      await p.click('[data-part="actions"] button:last-child');
      await settle(p);
      expect(await value(p, 'timed')).toBe('2026-12-24T09:45');
      expect(await panelOpen(p)).toBe(false);
      expect(await where(p)).toMatchObject({ part: 'control', picker: 'timed' });
    }));

  it('Cancel keeps the opening value and puts focus on the field', () =>
    withPage(async (p) => {
      await open(p);
      await p.click('[data-part="actions"] button:first-child');
      await settle(p);
      expect(await value(p, 'timed')).toBe('2026-12-18T09:45');
      expect(await where(p)).toMatchObject({ part: 'control', picker: 'timed' });
    }));

  it('Tab out of the panel cancels too', () =>
    withPage(async (p) => {
      await open(p);
      await p.focus('[data-part="actions"] button:last-child');
      await p.keyboard.press('Tab');
      await settle(p);
      expect(await panelOpen(p)).toBe(false);
      expect(await value(p, 'timed')).toBe('2026-12-18T09:45');
      expect(await where(p)).toMatchObject({ after: true, picker: 'timed' });
    }));

  it("Escape drops the pick; a date typed into the field is the field's own and stays", () =>
    withPage(async (p) => {
      await p.click('#timed input');
      await p.waitForSelector(PANEL);
      await p.keyboard.press('Home');
      await p.keyboard.type('20');
      await settle(p);
      expect(await value(p, 'timed')).toBe('2026-12-20T09:45');
      expect(await p.getAttribute('[data-date="2026-12-20"]', 'class')).toContain('bg-primary');
      await p.click('[data-date="2026-12-24"]');
      await p.keyboard.press('Escape');
      await settle(p);
      expect(await value(p, 'timed')).toBe('2026-12-20T09:45');
      expect(await p.inputValue('#timed input')).toBe('20/12/2026 09:45');
      expect(await where(p)).toMatchObject({ part: 'control', picker: 'timed' });
    }));
});
