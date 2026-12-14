// @vitest-environment node
import { chromium, type Browser, type Page } from '@playwright/test';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { harness, sourcePath, type Harness } from './browserHarness';

/**
 * **A popup in a modal `<dialog>` that sits deep in a page**, as Storybook's docs page puts it: far
 * down a long page, under an ancestor that clips (`overflow: hidden`) and is a containing block
 * (`transform`). The dialog is in the top layer and covers the viewport, but its DOM ancestors are
 * still there; a panel kept "in view" by measuring them was pushed thousands of pixels down, out of
 * the dialog's box and under nothing that could be clicked. Select and DatePicker share
 * `usePopover`, so both are checked, and with the dialog's own content scrolled.
 */

const PICKER_PANEL = '[role="dialog"][aria-label="Choose a date"]';

const ENTRY = `
import { createApp, h, ref } from 'vue';
import Dialog from ${sourcePath('../../dialog/Dialog.vue')};
import FieldWrapper from ${sourcePath('../../field-wrapper/FieldWrapper.vue')};
import Select from ${sourcePath('../../select/Select.vue')};
import DatePicker from ${sourcePath('../DatePicker.vue')};
const value = ref('2026-12-18');
const fruit = ref('');
createApp({
  render: () =>
    h('div', { style: 'padding-top: 4000px' }, [
      h('div', { style: 'overflow: hidden; transform: translateZ(0); height: 200px' }, [
        h(Dialog, { modelValue: true, title: 'Change delivery date' }, {
          default: () => [
            h('div', { id: 'spacer', style: 'height: 0' }),
            h(FieldWrapper, { label: 'Delivery date' }, () =>
              h(DatePicker, {
                modelValue: value.value,
                'onUpdate:modelValue': (v) => (value.value = v),
                locale: 'en-US',
                openOnFocus: false,
              })
            ),
            h(FieldWrapper, { label: 'Fruit' }, () =>
              h(Select, {
                modelValue: fruit.value,
                'onUpdate:modelValue': (v) => (fruit.value = v),
                options: [{ value: 'a', label: 'Apple' }, { value: 'b', label: 'Banana' }],
              })
            ),
            h('div', { style: 'height: 1600px' }),
          ],
        }),
      ]),
    ]),
}).mount('#app');
`;

let browser: Browser;
let page: Harness;

beforeAll(async () => {
  browser = await chromium.launch();
  page = await harness(browser, ENTRY, 'dialog[open]', async (p) => {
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

/** Where the panel is against its control, and whether a point at its centre reaches it. */
const placement = (p: Page, panelSelector: string, controlSelector: string) =>
  p.evaluate(
    ([panelSel, controlSel]) => {
      const dialog = document.querySelector('dialog[open]')!;
      const panel = document
        .querySelector<HTMLElement>(panelSel!)!
        .closest<HTMLElement>('[data-part="panel"], [role="dialog"]')!;
      const control = document.querySelector<HTMLElement>(controlSel!)!;
      const p = panel.getBoundingClientRect();
      const c = control.getBoundingClientRect();
      const hit = document.elementFromPoint(p.x + p.width / 2, p.y + p.height / 2);
      return {
        inDialog: dialog.contains(panel),
        gap: p.top - c.bottom,
        left: p.left - c.left,
        hitsPanel: hit !== null && panel.contains(hit),
      };
    },
    [panelSelector, controlSelector]
  );

describe('Popups in a modal <dialog> deep in the page', { timeout: 30_000 }, () => {
  it('draws the date picker in the dialog, just under its field, where a point reaches it', async () => {
    const p = await page.open();
    try {
      await p.click('[data-part="calendarButton"]');
      await p.waitForSelector(PICKER_PANEL);
      const at = await placement(p, PICKER_PANEL, '[data-part="field"]');
      expect(at.inDialog).toBe(true);
      expect(at.gap).toBeGreaterThanOrEqual(0);
      expect(at.gap).toBeLessThan(12);
      expect(at.hitsPanel).toBe(true);
    } finally {
      await p.close();
    }
  });

  it('keeps it under its field when the dialog content is scrolled', async () => {
    const p = await page.open();
    try {
      await p.evaluate(() => {
        const dialog = document.querySelector('dialog[open]')!;
        document.getElementById('spacer')!.style.height = '300px';
        dialog.scrollTop = 200;
      });
      await p.click('[data-part="calendarButton"]');
      await p.waitForSelector(PICKER_PANEL);
      const at = await placement(p, PICKER_PANEL, '[data-part="field"]');
      expect(at.inDialog).toBe(true);
      expect(at.gap).toBeGreaterThanOrEqual(0);
      expect(at.gap).toBeLessThan(12);
      expect(at.hitsPanel).toBe(true);
    } finally {
      await p.close();
    }
  });

  it('draws a Select panel there too', async () => {
    const p = await page.open();
    try {
      await p.click('[data-part="trigger"]');
      await p.waitForSelector('[role="listbox"]');
      const at = await placement(p, '[role="listbox"]', '[data-part="trigger"]');
      expect(at.inDialog).toBe(true);
      expect(at.gap).toBeGreaterThanOrEqual(0);
      expect(at.gap).toBeLessThan(12);
      expect(at.hitsPanel).toBe(true);
    } finally {
      await p.close();
    }
  });
});
