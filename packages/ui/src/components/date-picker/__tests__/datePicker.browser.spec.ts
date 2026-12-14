// @vitest-environment node
import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type Page } from '@playwright/test';
import vue from '@vitejs/plugin-vue';
import { build, type Rollup } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { compileKitCss } from '../../../test/kitCss';

/**
 * **The calendar inside a modal `<dialog>`** (Studio's and the starter's edit dialogs): a modal
 * dialog is in the browser's top layer, so a panel teleported to `body` would be painted behind
 * it and the page outside is inert. Only a real browser has a top layer, `:modal` and inertness,
 * so this mounts the real `Dialog`, `FieldWrapper` and `DatePicker`, styled by the package's own
 * Tailwind build over the classes they render, and drives them with real clicks and keys.
 *
 * `environment: node`, as every browser spec here: under happy-dom, closing Playwright's browser
 * raises an unhandled `ECONNRESET` that vitest reports as a worker crash.
 */

/** The picker's own panel; the `Dialog` has a `panel` part of its own. */
const PANEL = '[role="dialog"][aria-label="Choose a date"]';

const packageRoot = fileURLToPath(new URL('../../../../', import.meta.url));
const path = (file: string) => fileURLToPath(new URL(file, import.meta.url));

const ENTRY = `
import { createApp, h, ref } from 'vue';
import Dialog from ${JSON.stringify(path('../../dialog/Dialog.vue'))};
import FieldWrapper from ${JSON.stringify(path('../../field-wrapper/FieldWrapper.vue'))};
import DatePicker from ${JSON.stringify(path('../DatePicker.vue'))};
const value = ref('2026-12-18');
const open = ref(true);
window.state = { value, open };
createApp({
  render: () => [
    h('button', { id: 'outside' }, 'Outside'),
    h(Dialog, { modelValue: open.value, 'onUpdate:modelValue': (v) => (open.value = v), title: 'Change delivery date' }, {
      default: () => h(FieldWrapper, { label: 'Delivery date' }, () =>
        h(DatePicker, { modelValue: value.value, 'onUpdate:modelValue': (v) => (value.value = v), locale: 'en-US', clearable: true })
      ),
      footer: () => h('button', { id: 'save', type: 'button' }, 'Save'),
    }),
  ],
}).mount('#app');
`;

async function bundle(): Promise<string> {
  const output = (await build({
    configFile: false,
    root: packageRoot,
    logLevel: 'silent',
    plugins: [
      vue(),
      {
        name: 'date-picker-entry',
        resolveId: (id) => (id === 'date-picker-entry' ? '\0date-picker-entry' : undefined),
        load: (id) => (id === '\0date-picker-entry' ? ENTRY : undefined),
      },
    ],
    define: { 'process.env.NODE_ENV': '"production"' },
    build: {
      write: false,
      minify: false,
      rolldownOptions: { input: 'date-picker-entry', output: { format: 'iife' } },
    },
  })) as Rollup.RollupOutput[] | Rollup.RollupOutput;
  const outputs = Array.isArray(output) ? output : [output];
  const chunk = outputs[0]!.output.find((item) => item.type === 'chunk');
  return (chunk as Rollup.OutputChunk).code;
}

let browser: Browser;
let script: string;
let css: string;

const classesOnPage = (page: Page) =>
  page.evaluate(() => {
    const names = new Set<string>();
    for (const el of document.querySelectorAll('[class]')) {
      for (const name of (el.getAttribute('class') ?? '').split(/\s+/)) if (name) names.add(name);
    }
    return [...names];
  });

async function load(styles = ''): Promise<Page> {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
    reducedMotion: 'reduce',
  });
  await page.setContent(`<style>${styles}</style><div id="app"></div>`);
  await page.addScriptTag({ content: script });
  await page.waitForSelector('dialog[open]');
  return page;
}

beforeAll(async () => {
  [browser, script] = await Promise.all([chromium.launch(), bundle()]);
  // The kit's CSS over every class the dialog, the field and the open panel render.
  const page = await load();
  await page.click('[data-part="calendarButton"]');
  await page.waitForSelector(PANEL);
  css = await compileKitCss(await classesOnPage(page));
  await page.close();
}, 120_000);

afterAll(async () => {
  await browser?.close();
}, 60_000);

/** The page with the dialog open, styled; the calendar closed. */
const openPage = () => load(css);

const activeDescription = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement as HTMLElement;
    const dialog = document.querySelector('dialog[open]')!;
    const panel = document.querySelector('[role="dialog"][aria-label="Choose a date"]');
    return {
      part: el.dataset.part || el.id || el.tagName,
      inDialog: dialog.contains(el),
      inPanel: panel?.contains(el) ?? false,
    };
  });

describe('DatePicker inside an open modal <dialog>', { timeout: 30_000 }, () => {
  it('renders the panel in the dialog, in the top layer, where a real click reaches a day', async () => {
    const page = await openPage();
    try {
      await page.click('[data-part="calendarButton"]');
      await page.waitForSelector(PANEL);

      const layer = await page.evaluate(() => {
        const dialog = document.querySelector('dialog[open]')!;
        const panel = document.querySelector('[role="dialog"][aria-label="Choose a date"]')!;
        const day = panel.querySelector<HTMLElement>('[data-date="2026-12-24"]')!;
        const box = day.getBoundingClientRect();
        const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        return {
          modal: dialog.matches(':modal'),
          panelInDialog: dialog.contains(panel),
          position: getComputedStyle(panel).position,
          panelInView:
            panel.getBoundingClientRect().top >= 0 &&
            panel.getBoundingClientRect().bottom <= window.innerHeight,
          hitIsDay: hit === day || day.contains(hit),
          active: (document.activeElement as HTMLElement).dataset.date,
          center: { x: box.x + box.width / 2, y: box.y + box.height / 2 },
        };
      });
      expect(layer.modal).toBe(true);
      expect(layer.panelInDialog).toBe(true);
      expect(layer.position).toBe('fixed');
      expect(layer.panelInView).toBe(true);
      expect(layer.hitIsDay).toBe(true);
      expect(layer.active).toBe('2026-12-18');

      await page.mouse.click(layer.center.x, layer.center.y);
      await page.waitForSelector(PANEL, { state: 'detached' });
      expect(
        await page.evaluate(
          () => (window as never as { state: { value: { value: string } } }).state.value.value
        )
      ).toBe('2026-12-24');
      expect(await page.inputValue('input[data-part="control"]')).toBe('12/24/2026');
      expect((await activeDescription(page)).part).toBe('control');
      expect(await page.evaluate(() => document.querySelector('dialog')!.open)).toBe(true);
    } finally {
      await page.close();
    }
  });

  it('closes the panel and not the dialog on Escape, with focus back on the field', async () => {
    const page = await openPage();
    try {
      await page.click('[data-part="calendarButton"]');
      await page.waitForSelector(PANEL);
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('Escape');
      await page.waitForSelector(PANEL, { state: 'detached' });
      expect(await page.evaluate(() => document.querySelector('dialog')!.open)).toBe(true);
      expect((await activeDescription(page)).part).toBe('control');
      expect(await page.$(PANEL)).toBeNull();

      // A second Escape is the dialog's.
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => !document.querySelector('dialog')!.open);
    } finally {
      await page.close();
    }
  });

  it('keeps Tab inside the dialog, through the panel and back', async () => {
    const page = await openPage();
    try {
      await page.click('[data-part="calendarButton"]');
      await page.waitForSelector(PANEL);
      const walk = [];
      let closedAfterFirst = false;
      for (let i = 0; i < 8; i++) {
        await page.keyboard.press('Tab');
        walk.push(await activeDescription(page));
        if (i === 0) closedAfterFirst = (await page.$(PANEL)) === null;
      }
      // Every stop is inside the dialog; the page behind it is never reached. `BODY` is Chromium's
      // own wrap point at the end of a modal dialog's walk (the browser's UI), not the page.
      expect(walk.filter((stop) => !stop.inDialog && stop.part !== 'BODY')).toEqual([]);
      // The day is the panel's last stop: Tab out of it closes the panel and moves on to the
      // dialog's next stop after the picker, never out of the dialog or onto <body>.
      expect(walk[0]).toMatchObject({ part: 'save', inDialog: true, inPanel: false });
      expect(closedAfterFirst).toBe(true);
      // Round to the field again, whose focus opens the panel once more (`openOnFocus`).
      await page.keyboard.press('Escape');

      // Backwards from the day: next month, the year, the month, previous month, then out of the
      // panel's first stop onto the field's last, its clear button (`usePopover`'s `tabRedirect`).
      await page.click('[data-part="calendarButton"]');
      await page.waitForSelector(PANEL);
      const back = [];
      for (let i = 0; i < 5; i++) {
        await page.keyboard.press('Shift+Tab');
        back.push(await activeDescription(page));
      }
      expect(back.map((stop) => stop.part)).toEqual(['nav', 'year', 'month', 'nav', 'clearButton']);
      expect(back.slice(0, 4).every((stop) => stop.inPanel)).toBe(true);
    } finally {
      await page.close();
    }
  });
});
