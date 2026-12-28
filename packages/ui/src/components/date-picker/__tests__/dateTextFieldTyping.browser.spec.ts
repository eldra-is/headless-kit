// @vitest-environment node
import { chromium, type Browser, type Page } from '@playwright/test';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { harness, sourcePath, type Harness } from './browserHarness';

/**
 * **A date typed over another is the date that was typed**, with real key presses: with or without
 * separators, whichever segment was selected, in every order, and whatever the parent does with the
 * value meanwhile. A segment left unread here is a date nobody chose, written without a word.
 */

const ENTRY = `
import { createApp, h, ref } from 'vue';
import DatePicker from ${sourcePath('../DatePicker.vue')};
const field = (id, props, initial, delay = 0) => {
  const value = ref(initial);
  const valid = ref(true);
  const write = (v) => (value.value = v);
  return () => h('div', { id, style: 'width: 22rem; margin-bottom: 1rem', 'data-value': JSON.stringify(value.value), 'data-valid': String(valid.value) }, [
    h(DatePicker, {
      modelValue: value.value,
      'onUpdate:modelValue': (v) => (delay ? setTimeout(write, delay, v) : write(v)),
      'onUpdate:valid': (v) => (valid.value = v),
      openOnFocus: false,
      valueFormat: 'iso',
      ariaLabel: id,
      ...props,
    }),
  ]);
};
const fields = [
  field('dmy', { locale: 'is-IS', min: '2026-12-01' }, '2026-12-24'),
  field('dmy-max', { locale: 'is-IS', max: '2026-12-31' }, '2026-12-24'),
  field('mdy', { locale: 'en-US', min: '2026-12-01' }, '2026-12-24'),
  field('ymd', { locale: 'sv-SE', min: '2026-12-01' }, '2026-12-24'),
  field('datetime', { locale: 'is-IS', time: true, min: '2026-12-01' }, '2026-12-24T09:45'),
  field('time', { locale: 'is-IS', mode: 'time' }, '09:45'),
  field('range', { locale: 'is-IS', mode: 'range', min: '2026-12-01' }, ['2026-12-24', '2027-12-31']),
  field('range-open', { locale: 'is-IS', mode: 'range' }, ['2026-12-24', null]),
  field('late', { locale: 'is-IS', min: '2026-12-01' }, '2026-12-24', 250),
];
createApp({ render: () => h('div', { style: 'padding: 2rem' }, fields.map((f) => f())) }).mount('#app');
`;

let browser: Browser;
let page: Harness;

beforeAll(async () => {
  browser = await chromium.launch();
  page = await harness(browser, ENTRY, '#late input', async () => {});
}, 120_000);

afterAll(async () => {
  await browser?.close();
}, 60_000);

const state = (p: Page, id: string, index = 0) =>
  p.evaluate(
    ([fieldId, at]) => {
      const root = document.querySelector<HTMLElement>(`#${fieldId}`)!;
      return {
        text: root.querySelectorAll<HTMLInputElement>('input[data-part="control"]')[at]!.value,
        value: JSON.parse(root.dataset.value!) as unknown,
        valid: root.dataset.valid === 'true',
      };
    },
    [id, index] as const
  );

const settle = (p: Page, ms = 50) => p.waitForTimeout(ms);

async function onPage(run: (p: Page) => Promise<void>): Promise<void> {
  const p = await page.open();
  try {
    await run(p);
  } finally {
    await p.close();
  }
}

/** Focus the field and move to a segment with the keyboard. */
async function enter(p: Page, id: string, segment = 0, index = 0): Promise<void> {
  await p.locator(`#${id} input[data-part="control"]`).nth(index).focus();
  await settle(p);
  await p.keyboard.press('Home');
  for (let i = 0; i < segment; i++) await p.keyboard.press('ArrowRight');
}

const JUNE = '2027-06-30';
const TYPED = [
  ['dmy', '30.06.2027', '30.06.2027', JUNE],
  ['dmy', '30/06/2027', '30.06.2027', JUNE],
  ['dmy', '30062027', '30.06.2027', JUNE],
  ['dmy', '4.6.2027', '04.06.2027', '2027-06-04'],
  ['dmy', '3. 6. 2027', '03.06.2027', '2027-06-03'],
  ['mdy', '06/30/2027', '06/30/2027', JUNE],
  ['mdy', '6/30/2027', '06/30/2027', JUNE],
  ['mdy', '06302027', '06/30/2027', JUNE],
  ['ymd', '2027-06-30', '2027-06-30', JUNE],
  ['ymd', '20270630', '2027-06-30', JUNE],
  ['datetime', '30.06.2027 10:15', '30.06.2027 10:15', '2027-06-30T10:15'],
  ['datetime', '30.06.2027, 10:15', '30.06.2027 10:15', '2027-06-30T10:15'],
  ['datetime', '300620271015', '30.06.2027 10:15', '2027-06-30T10:15'],
  ['time', '10:15', '10:15', '10:15'],
  ['time', '1015', '10:15', '10:15'],
] as const;

describe('Typing over a date', { timeout: 60_000 }, () => {
  it.each(TYPED)('%s: %s is read as typed', async (id, keys, text, value) => {
    await onPage(async (p) => {
      await enter(p, id);
      await p.keyboard.type(keys);
      await settle(p);
      expect(await state(p, id)).toEqual({ text, value, valid: true });
    });
  });

  it.each(TYPED.filter(([id, keys]) => id !== 'time' || keys.includes(':')))(
    '%s: %s is read as typed with the last segment selected',
    async (id, keys, text, value) => {
      await onPage(async (p) => {
        await enter(p, id);
        await p.keyboard.press('End');
        await p.keyboard.type(keys);
        await settle(p);
        expect(await state(p, id)).toEqual({ text, value, valid: true });
      });
    }
  );

  it.each(['30.06.2027', '30062027'])(
    '%s is read as typed after a click on the empty end of the field',
    async (keys) => {
      await onPage(async (p) => {
        const box = (await p.locator('#dmy input[data-part="control"]').boundingBox())!;
        await p.mouse.click(box.x + box.width - 60, box.y + box.height / 2);
        await settle(p);
        await p.keyboard.type(keys);
        await settle(p);
        expect(await state(p, 'dmy')).toEqual({ text: '30.06.2027', value: JUNE, valid: true });
      });
    }
  );

  it('30062027 is read as typed on coming back to a date left half typed', async () => {
    await onPage(async (p) => {
      await enter(p, 'dmy', 2);
      await p.keyboard.type('27');
      await p.locator('#mdy input').first().focus();
      await p.locator('#dmy input').first().focus();
      await settle(p);
      await p.keyboard.type('30062027');
      await settle(p);
      expect(await state(p, 'dmy')).toEqual({ text: '30.06.2027', value: JUNE, valid: true });
    });
  });

  it('a date past max is told and its text kept, while typing and once the field is left', async () => {
    await onPage(async (p) => {
      await enter(p, 'dmy-max');
      await p.keyboard.type('30.06.2027');
      await settle(p);
      expect(await state(p, 'dmy-max')).toMatchObject({ text: '30.06.2027', valid: false });
      await p.keyboard.press('Tab');
      await settle(p);
      expect(await state(p, 'dmy-max')).toMatchObject({ text: '30.06.2027', valid: false });
    });
  });

  it('a date before min on the way to one after it does not stop the typing', async () => {
    await onPage(async (p) => {
      await enter(p, 'dmy');
      await p.keyboard.type('30.06.');
      await settle(p);
      expect(await state(p, 'dmy')).toMatchObject({ text: '30.06.2026', valid: false });
      await p.keyboard.type('2027');
      await settle(p);
      expect(await state(p, 'dmy')).toEqual({ text: '30.06.2027', value: JUNE, valid: true });
    });
  });

  it('a range reads both ends as typed', async () => {
    await onPage(async (p) => {
      await enter(p, 'range');
      await p.keyboard.type('30.06.2027');
      await enter(p, 'range', 0, 1);
      await p.keyboard.type('15.08.2028');
      await settle(p);
      expect(await state(p, 'range', 1)).toEqual({
        text: '15.08.2028',
        value: [JUNE, '2028-08-15'],
        valid: true,
      });
    });
  });

  it.each([0, 2])(
    'a range with no end moves to it once the whole start is typed, from segment %i',
    async (segment) => {
      await onPage(async (p) => {
        await enter(p, 'range-open', segment);
        await p.keyboard.type('30062027');
        await settle(p);
        await p.keyboard.type('15082028');
        await settle(p);
        expect(await state(p, 'range-open', 1)).toEqual({
          text: '15.08.2028',
          value: [JUNE, '2028-08-15'],
          valid: true,
        });
      });
    }
  );

  it('a value coming back late from the parent never replaces what is being typed', async () => {
    await onPage(async (p) => {
      await enter(p, 'late');
      await p.keyboard.type('30');
      await p.keyboard.type('0');
      // The first write, 30.12.2026, comes back with the month half typed.
      await settle(p, 400);
      expect((await state(p, 'late')).text).toBe('30.0m.2026');
      await p.keyboard.type('62027');
      await settle(p, 400);
      expect(await state(p, 'late')).toEqual({ text: '30.06.2027', value: JUNE, valid: true });
    });
  });

  it('a year or a minute typed again replaces the one before', async () => {
    await onPage(async (p) => {
      await enter(p, 'dmy', 2);
      await p.keyboard.type('20272028');
      await settle(p);
      expect((await state(p, 'dmy')).value).toBe('2028-12-24');
      await enter(p, 'time', 1);
      await p.keyboard.type('1530');
      await settle(p);
      expect((await state(p, 'time')).value).toBe('09:30');
    });
  });

  it('a date alone typed on the minutes of a date and time keeps its time', async () => {
    await onPage(async (p) => {
      await enter(p, 'datetime', 4);
      await p.keyboard.type('30.06.2027');
      await settle(p);
      expect(await state(p, 'datetime')).toEqual({
        text: '30.06.2027 09:45',
        value: '2027-06-30T09:45',
        valid: true,
      });
    });
  });

  it('a separator still moves on from a segment that was not just filled', async () => {
    await onPage(async (p) => {
      await enter(p, 'dmy');
      await p.keyboard.type('..2027');
      await settle(p);
      expect((await state(p, 'dmy')).value).toBe('2027-12-24');
    });
  });

  it.each([
    ['dmy', '30.06.2027'],
    ['dmy', '2027-06-30'],
    ['mdy', '06/30/2027'],
    ['ymd', '2027-06-30'],
  ])('%s: %s pasted is read whole, whichever segment is selected', async (id, pasted) => {
    await onPage(async (p) => {
      await enter(p, id, 2);
      await p.evaluate((text) => {
        const clipboardData = new DataTransfer();
        clipboardData.setData('text', text);
        document.activeElement!.dispatchEvent(
          new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true })
        );
      }, pasted);
      await settle(p);
      expect(await state(p, id)).toMatchObject({ value: JUNE, valid: true });
    });
  });
});
