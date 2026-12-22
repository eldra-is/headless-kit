// @vitest-environment node
import { createRequire } from 'node:module';
import { chromium, type Browser, type Page } from '@playwright/test';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { harness, sourcePath, type Harness } from './browserHarness';

/**
 * What only a laid-out page can say about `week` mode and the status column: a week is one band
 * from its first day to its status, its days stand under their weekdays, and the header, the rows
 * and the loading placeholder share one set of columns.
 */

const require = createRequire(createRequire(import.meta.url).resolve('vitest-axe'));
const AXE = require.resolve('axe-core/axe.min.js');

const ENTRY = `
import { createApp, h, ref } from 'vue';
import DateCalendar from ${sourcePath('../DateCalendar.vue')};
const week = ref([{ year: 2026, month: 12, day: 28 }, { year: 2027, month: 1, day: 3 }]);
const status = () => h('i', { class: 'dot', style: 'width: 8px; height: 8px' });
const marks = Object.fromEntries(['2026-12-02', '2026-12-16', '2026-12-24', '2026-12-25', '2027-01-01']
  .map((iso) => [iso, { label: 'Holiday' }]));
const calendar = (id, props, slot = true) =>
  h('div', { id, style: 'margin-bottom: 1rem' }, h(DateCalendar, {
    locale: 'en-GB', focusDate: { year: 2026, month: 12, day: 16 },
    weekStatus: () => 'Published', ...props,
  }, slot ? { weekStatus: status } : {}));
createApp({
  render: () => h('div', { style: 'padding: 1rem' }, [
    calendar('two', { mode: 'week', months: 2, range: week.value, 'onUpdate:range': (v) => (week.value = v) }),
    calendar('plain', { mode: 'week', range: week.value }, false),
    calendar('range', { mode: 'range', range: [{ year: 2026, month: 12, day: 10 }, { year: 2026, month: 12, day: 22 }] }),
    calendar('single', { modelValue: { year: 2026, month: 12, day: 10 } }),
    calendar('marked', { months: 2, markedDates: marks, min: { year: 2026, month: 12, day: 5 },
      mode: 'range', range: [{ year: 2026, month: 12, day: 24 }, { year: 2026, month: 12, day: 27 }] }),
    calendar('markedWeek', { mode: 'week', markedDates: marks,
      range: [{ year: 2026, month: 12, day: 21 }, { year: 2026, month: 12, day: 27 }] }),
    // Its month is the browser's own, so one of its days is always today's.
    calendar('today', { mode: 'week', focusDate: undefined }),
    h('div', { id: 'loading' }),
  ]),
  mounted() {
    // A calendar with no date to show, kept as it is before it mounts.
    const app = createApp({ render: () => calendar('placeholder', { mode: 'week', focusDate: undefined }) });
    const host = document.createElement('div');
    app.mount(host);
    document.querySelector('#loading').innerHTML = host.innerHTML;
  },
}).mount('#app');
`;

let browser: Browser;
let page: Harness;

beforeAll(async () => {
  browser = await chromium.launch();
  page = await harness(browser, ENTRY, '#loading table', async (p) => {
    await p.click('#two [data-week="2026-12-14"]');
    await p.click('#two [data-week="2026-12-28"]');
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

/** The left and right edge of everything `selector` finds, row by row. */
const columns = (p: Page, rows: string, cells: string) =>
  p.evaluate(
    ([r, c]) =>
      [...document.querySelectorAll(r!)].map((row) =>
        [...row.querySelectorAll(c!)].map((cell) => {
          const box = cell.getBoundingClientRect();
          return { left: box.left, right: box.right };
        })
      ),
    [rows, cells]
  );

type Row = { left: number; right: number }[];
function expectAligned(head: Row, row: Row): void {
  expect(row).toHaveLength(head.length);
  head.forEach((column, i) => {
    expect(Math.abs(row[i]!.left - column.left), `column ${i}`).toBeLessThanOrEqual(1);
    expect(Math.abs(row[i]!.right - column.right), `column ${i}`).toBeLessThanOrEqual(1);
  });
}

describe('DateCalendar weeks in the browser', { timeout: 30_000 }, () => {
  it('stands each day under its weekday and the status in its own column, in every mode', () =>
    withPage(async (p) => {
      for (const id of ['two', 'plain', 'range', 'single', 'markedWeek', 'today', 'loading']) {
        const tables = await p.locator(`#${id} table`).count();
        for (let t = 0; t < tables; t++) {
          await p.evaluate(
            ([sel, n]) =>
              document.querySelectorAll(`${sel} table`)[n as number]!.setAttribute('id', 'now'),
            [`#${id}`, t] as const
          );
          const [head] = await columns(p, '#now thead tr', 'th, td');
          expect(head).toHaveLength(id === 'plain' ? 7 : 8);
          const cells = ['two', 'plain', 'today', 'markedWeek'].includes(id)
            ? 'button > [aria-hidden]'
            : 'td';
          const rows = await columns(p, '#now tbody tr', cells);
          expect(rows.length).toBeGreaterThanOrEqual(4);
          for (const row of rows) expectAligned(head!, row);
          await p.evaluate(() => document.querySelector('#now')!.removeAttribute('id'));
        }
      }
    }));

  it('keeps the placeholder the size of the grid it stands in for', () =>
    withPage(async (p) => {
      const width = (sel: string) =>
        p.evaluate((s) => document.querySelector(s)!.getBoundingClientRect().width, sel);
      expect(await width('#loading table')).toBeCloseTo(await width('#single table'), 0);
    }));

  it('fills the whole week as one band, chosen or under the pointer', () =>
    withPage(async (p) => {
      const band = (sel: string) =>
        p.evaluate((s) => {
          const button = document.querySelector<HTMLElement>(s)!;
          const row = button.closest('tr')!.getBoundingClientRect();
          const box = button.getBoundingClientRect();
          return {
            gaps: [box.left - row.left, row.right - box.right],
            fill: getComputedStyle(button).backgroundColor,
            days: [...button.children].map((el) => getComputedStyle(el).backgroundColor),
          };
        }, sel);
      const clear = 'rgba(0, 0, 0, 0)';
      const chosen = await band('#two [data-week="2026-12-28"]');
      for (const gap of chosen.gaps) expect(Math.abs(gap)).toBeLessThanOrEqual(1);
      expect(chosen.fill).not.toBe(clear);
      expect(new Set(chosen.days)).toEqual(new Set([clear]));

      const other = '#two [data-week="2026-12-14"]';
      expect((await band(other)).fill).toBe(clear);
      await p.locator(`${other} [data-part="weekDay"]`).nth(3).hover();
      await expect.poll(async () => (await band(other)).fill).not.toBe(clear);
    }));

  it('is a target of 24px or more, and fits a 390px screen with its months stacked', () =>
    withPage(async (p) => {
      await p.setViewportSize({ width: 390, height: 844 });
      const boxes = await p.evaluate(() =>
        [...document.querySelectorAll('#two button')].map((el) => {
          const r = el.getBoundingClientRect();
          return { width: r.width, height: r.height, right: r.right };
        })
      );
      expect(boxes.every((b) => b.width >= 24 && b.height >= 24 && b.right <= 390)).toBe(true);
      const tops = await p.evaluate(() =>
        [...document.querySelectorAll('#two table')].map((t) => t.getBoundingClientRect().top)
      );
      expect(tops[1]).toBeGreaterThan(tops[0]!);
    }));

  it('is one Tab stop worked from the keyboard, past the month’s edge too', () =>
    withPage(async (p) => {
      const at = () =>
        p.evaluate(() => {
          const el = document.activeElement as HTMLElement;
          return el.dataset.week ?? el.dataset.part;
        });
      const press = async (key: string) => {
        await p.keyboard.press(key);
        // Focus moves a tick after the key, once the row is drawn.
        await p.evaluate(() => new Promise((done) => requestAnimationFrame(() => done(null))));
        return at();
      };
      await p.locator('#plain [data-part="year"]').focus();
      expect(await press('Tab')).toBe('nav');
      expect(await press('Tab')).toBe('2026-12-14');
      expect(await p.evaluate(() => document.activeElement!.matches(':focus-visible'))).toBe(true);
      expect(await press('Tab')).not.toMatch(/^\d/);
      expect(await press('Shift+Tab')).toBe('2026-12-14');
      expect(await press('ArrowDown')).toBe('2026-12-21');
      expect(await press('End')).toBe('2026-12-28');
      expect(await press('ArrowDown')).toBe('2027-01-04');
      expect(await p.locator('#plain [data-part="title"] > span').textContent()).toBe(
        'January 2027'
      );
      expect(await press('Home')).toBe('2026-12-28');
      expect(await press('PageDown')).toBe('2027-02-01');
      expect(await press('PageUp')).toBe('2026-12-28');
      await press('ArrowDown');
      for (const key of ['Enter', ' ']) {
        const next = await press('ArrowDown');
        await press(key);
        expect(
          await p.evaluate(() => document.activeElement!.firstElementChild!.textContent)
        ).toContain(', selected');
        expect(await at()).toBe(next);
      }
    }));

  it('shows the focus ring on the chosen week', () =>
    withPage(async (p) => {
      const chosen = p.locator('#two [data-week="2026-12-28"]').first();
      const ring = () => chosen.evaluate((el) => getComputedStyle(el).boxShadow);
      const rest = await ring();
      await p.locator('#two [data-week][tabindex="0"]').focus();
      await p.keyboard.press('End');
      await expect.poll(() => chosen.evaluate((el) => el.matches(':focus-visible'))).toBe(true);
      await expect.poll(ring).not.toBe(rest);
    }));

  it('passes axe laid out: one month and two, with the slot and without', () =>
    withPage(async (p) => {
      await p.addScriptTag({ path: AXE });
      for (const id of ['two', 'plain', 'today', 'marked', 'markedWeek']) {
        const violations = await p.evaluate(async (sel) => {
          const { axe } = window as never as {
            axe: { run: (c: Element, o: object) => Promise<{ violations: { id: string }[] }> };
          };
          const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
          const result = await axe.run(document.querySelector(sel)!, { runOnly: tags });
          return result.violations.map((v) => v.id);
        }, `#${id}`);
        expect(violations, id).toEqual([]);
      }
    }));

  it('draws a marked date in the danger colour, and in the chosen fill’s own with an underline', () =>
    withPage(async (p) => {
      const look = (sel: string) =>
        p.evaluate((s) => {
          const el = document.querySelector(s)!;
          const [own, host] = [getComputedStyle(el), getComputedStyle(el.closest('button')!)];
          const probe = document.body.appendChild(document.createElement('i'));
          probe.style.color = 'var(--eldra-color-danger)';
          const danger = getComputedStyle(probe).color;
          probe.remove();
          return {
            danger: own.color === danger,
            inherits: own.color === host.color,
            line: own.textDecorationLine,
            fills: el.getBoundingClientRect().width / el.closest('button')!.offsetWidth,
          };
        }, sel);
      const plain = await look('#marked [data-date="2026-12-16"] [data-part="mark"]');
      expect(plain).toMatchObject({ danger: true, line: 'none' });
      expect(plain.fills).toBeGreaterThan(0.9);
      for (const sel of [
        '#marked [data-date="2026-12-24"] [data-part="mark"]',
        '#markedWeek [data-week="2026-12-21"] [data-part="mark"]',
      ]) {
        expect(await look(sel)).toMatchObject({ danger: false, inherits: true, line: 'underline' });
      }
    }));

  it('marks the chosen week in forced colours, where fills are dropped', () =>
    withPage(async (p) => {
      await p.emulateMedia({ forcedColors: 'active' });
      const fill = (iso: string) =>
        p.evaluate(
          (week) =>
            getComputedStyle(document.querySelector(`#two [data-week="${week}"]`)!).backgroundColor,
          iso
        );
      expect(await fill('2026-12-28')).not.toBe(await fill('2026-12-14'));
    }));
});
