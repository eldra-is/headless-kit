import { flushPromises, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import { axe } from '../../../test/axe';
import { isIS } from '../../../messages/is-IS';
import { mountWith } from '../../../test/mount';
import DateCalendar from '../DateCalendar.vue';
import type { CalendarDate } from '../dateMath';
import type { CalendarDateRange } from '../types';

const d = (year: number, month: number, day: number): CalendarDate => ({ year, month, day });
const DEC_13 = d(2026, 12, 13);

afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = '';
});

type Wrapper = VueWrapper<InstanceType<typeof DateCalendar>>;

const mountCalendar = (props: Record<string, unknown> = {}): Wrapper =>
  mountWith(DateCalendar, { props: { locale: 'en-US', focusDate: DEC_13, ...props } }) as Wrapper;

const grids = () => [...document.querySelectorAll('[role="grid"]')];
const gridLabel = (grid: Element) =>
  document.getElementById(grid.getAttribute('aria-labelledby') ?? '')?.textContent?.trim();
const day = (iso: string) => document.querySelector<HTMLButtonElement>(`[data-date="${iso}"]`)!;
const activeDate = () => (document.activeElement as HTMLElement | null)?.dataset.date;

const options = () => [...document.querySelectorAll<HTMLElement>('[role="option"]')];
const option = (text: string) => options().find((o) => o.textContent?.trim() === text)!;

async function openOverlay(kind: 'month' | 'year'): Promise<void> {
  document.querySelector<HTMLButtonElement>(`[data-title="${kind}-0"]`)!.click();
  await flushPromises();
  await nextTick();
}

async function pressEvent(key: string): Promise<KeyboardEvent> {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  document.activeElement!.dispatchEvent(event);
  await flushPromises();
  return event;
}

async function press(key: string, init: KeyboardEventInit = {}): Promise<void> {
  const target = document.activeElement!;
  target.dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
  );
  await nextTick();
  await nextTick();
}

describe('DateCalendar: the grid', () => {
  it('renders the focus month, labelled by its title, with every day as a button', () => {
    const wrapper = mountCalendar();
    expect(grids()).toHaveLength(1);
    expect(gridLabel(grids()[0]!)).toBe('December 2026');
    expect(grids()[0]!.querySelectorAll('button[data-date]')).toHaveLength(31);
    expect(day('2026-12-13').getAttribute('aria-label')).toBe('Sunday, December 13, 2026');
    wrapper.unmount();
  });

  it('names the weekdays in two letters from the locale, starting on weekStart', () => {
    const wrapper = mountCalendar();
    const names = () =>
      [...document.querySelectorAll('[data-part="weekday"]')].map((th) => th.textContent?.trim());
    expect(names()).toEqual(['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']);
    wrapper.unmount();

    const icelandic = mountCalendar({ locale: 'is-IS' });
    expect(names()).toEqual(['Má', 'Þr', 'Mi', 'Fi', 'Fö', 'La', 'Su']);
    expect(document.querySelector('[data-part="weekday"]')!.getAttribute('abbr')).toBe('mánudagur');
    expect(gridLabel(grids()[0]!)).toBe('desember 2026');
    icelandic.unmount();

    const sunday = mountCalendar({ weekStart: 0 });
    expect(names()[0]).toBe('Su');
    sunday.unmount();
  });

  it("shows the neighbouring months' days muted, out of the grid and the tab order", () => {
    const wrapper = mountCalendar();
    const outside = [...document.querySelectorAll<HTMLElement>('[data-part="outsideDay"]')];
    expect(outside.map((el) => el.textContent?.trim())).toEqual(['30', '1', '2', '3']);
    expect(outside.every((el) => el.getAttribute('aria-hidden') === 'true')).toBe(true);
    expect(outside.every((el) => el.closest('td')!.hasAttribute('aria-selected'))).toBe(false);
    // Only the weeks the month reaches: five for December 2026.
    expect(grids()[0]!.querySelectorAll('tbody tr')).toHaveLength(5);
    wrapper.unmount();
  });

  it('keeps one tab stop, on the focus date', () => {
    const wrapper = mountCalendar();
    const stops = [...document.querySelectorAll('button[data-date]')].filter(
      (b) => b.getAttribute('tabindex') === '0'
    );
    expect(stops.map((b) => (b as HTMLElement).dataset.date)).toEqual(['2026-12-13']);
    wrapper.unmount();
  });

  it('marks today with aria-current, once mounted, and the chosen day as selected', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 13, 12));
    const wrapper = mountCalendar({ modelValue: d(2026, 12, 20) });
    await nextTick();
    expect(day('2026-12-13').getAttribute('aria-current')).toBe('date');
    expect(day('2026-12-14').hasAttribute('aria-current')).toBe(false);
    expect(day('2026-12-20').closest('[role="gridcell"]')!.getAttribute('aria-selected')).toBe(
      'true'
    );
    expect(day('2026-12-21').closest('[role="gridcell"]')!.getAttribute('aria-selected')).toBe(
      'false'
    );
    wrapper.unmount();
  });

  it('shows two months side by side', () => {
    const wrapper = mountCalendar({ months: 2 });
    expect(grids().map(gridLabel)).toEqual(['December 2026', 'January 2027']);
    wrapper.unmount();
  });

  it('shows the short month and the year as buttons, with no native select', () => {
    const wrapper = mountCalendar();
    expect(document.querySelector('select')).toBeNull();
    const month = document.querySelector<HTMLButtonElement>('[data-title="month-0"]')!;
    const year = document.querySelector<HTMLButtonElement>('[data-title="year-0"]')!;
    expect(month.textContent?.trim()).toBe('Dec');
    expect(month.getAttribute('aria-label')).toBe('Month: Dec');
    expect(year.textContent?.trim()).toBe('2026');
    expect(month.getAttribute('aria-expanded')).toBe('false');
    wrapper.unmount();
  });

  it('moves to the month and year picked in their grids', async () => {
    const wrapper = mountCalendar();
    await openOverlay('month');
    const months = options();
    expect(months.map((o) => o.textContent?.trim())).toEqual([
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ]);
    expect(months[11]!.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(months[11]);
    months[2]!.click();
    await flushPromises();
    expect(document.querySelector('[role="listbox"]')).toBeNull();
    expect(gridLabel(grids()[0]!)).toBe('March 2026');
    expect(document.activeElement).toBe(document.querySelector('[data-title="month-0"]'));

    await openOverlay('year');
    option('2030').click();
    await flushPromises();
    expect(gridLabel(grids()[0]!)).toBe('March 2030');
    expect(day('2030-03-13').getAttribute('tabindex')).toBe('0');
    wrapper.unmount();
  });

  it('works the month grid from the keyboard, and Escape closes only the grid', async () => {
    const wrapper = mountCalendar();
    await openOverlay('month');
    await press('ArrowLeft');
    await press('ArrowUp');
    expect(document.activeElement?.textContent?.trim()).toBe('Aug');
    await press('Home');
    expect(document.activeElement?.textContent?.trim()).toBe('Jan');
    await press('End');
    await press('ArrowLeft');
    await press('Enter');
    expect(gridLabel(grids()[0]!)).toBe('November 2026');

    await openOverlay('year');
    const event = await pressEvent('Escape');
    expect(event.defaultPrevented).toBe(true);
    expect(document.querySelector('[role="listbox"]')).toBeNull();
    expect(document.activeElement).toBe(document.querySelector('[data-title="year-0"]'));
    expect(gridLabel(grids()[0]!)).toBe('November 2026');
    expect(wrapper.emitted('escape')).toBeUndefined();
    wrapper.unmount();
  });

  it('turns off the months outside min and max in the month grid', async () => {
    const wrapper = mountCalendar({ min: d(2026, 10, 1), max: d(2027, 2, 1) });
    await openOverlay('month');
    const disabled = options()
      .filter((o) => o.getAttribute('aria-disabled') === 'true')
      .map((o) => o.textContent?.trim());
    expect(disabled).toEqual(['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep']);
    option('Sep').click();
    await flushPromises();
    expect(document.querySelector('[role="listbox"]')).not.toBeNull();
    wrapper.unmount();
  });

  it('closes a grid with the button under it', async () => {
    const wrapper = mountCalendar();
    await openOverlay('month');
    document.querySelector<HTMLButtonElement>('[data-part="back"]')!.click();
    await flushPromises();
    expect(document.querySelector('[role="listbox"]')).toBeNull();
    expect(gridLabel(grids()[0]!)).toBe('December 2026');
    wrapper.unmount();
  });

  it('steps a month with the previous and next buttons', async () => {
    const wrapper = mountCalendar();
    await wrapper.get('button[aria-label="Next month"]').trigger('click');
    expect(gridLabel(grids()[0]!)).toBe('January 2027');
    await wrapper.get('button[aria-label="Previous month"]').trigger('click');
    await wrapper.get('button[aria-label="Previous month"]').trigger('click');
    expect(gridLabel(grids()[0]!)).toBe('November 2026');
    wrapper.unmount();
  });
});

describe('DateCalendar: the keyboard', () => {
  it('keyboard moves the active day', async () => {
    const wrapper = mountCalendar();
    day('2026-12-13').focus();

    await press('ArrowRight');
    expect(activeDate()).toBe('2026-12-14');
    await press('ArrowLeft');
    expect(activeDate()).toBe('2026-12-13');
    await press('ArrowDown');
    expect(activeDate()).toBe('2026-12-20');
    await press('ArrowUp');
    expect(activeDate()).toBe('2026-12-13');

    await press('PageDown');
    expect(activeDate()).toBe('2027-01-13');
    expect(gridLabel(grids()[0]!)).toBe('January 2027');
    await press('PageUp');
    expect(activeDate()).toBe('2026-12-13');
    await press('PageDown', { shiftKey: true });
    expect(activeDate()).toBe('2027-12-13');
    await press('PageUp', { shiftKey: true });
    expect(activeDate()).toBe('2026-12-13');

    // Monday is the week's first day by default; the 13th is a Sunday.
    await press('Home');
    expect(activeDate()).toBe('2026-12-07');
    await press('End');
    expect(activeDate()).toBe('2026-12-13');

    // Leaving the month by a day shows the next one.
    day('2026-12-13').focus();
    await press('ArrowDown');
    await press('ArrowDown');
    await press('ArrowDown');
    expect(activeDate()).toBe('2027-01-03');
    expect(gridLabel(grids()[0]!)).toBe('January 2027');

    const stops = [...document.querySelectorAll('button[data-date]')].filter(
      (b) => b.getAttribute('tabindex') === '0'
    );
    expect(stops).toHaveLength(1);
    wrapper.unmount();
  });

  it('selects with Enter and Space, and says Escape', async () => {
    const wrapper = mountCalendar();
    day('2026-12-13').focus();
    await press('Enter');
    await press('ArrowRight');
    await press(' ');
    await press('Escape');
    expect(wrapper.emitted('select')).toEqual([[DEC_13], [d(2026, 12, 14)]]);
    expect(wrapper.emitted('escape')).toHaveLength(1);
    wrapper.unmount();
  });

  it('Page Down from 31 January lands on 28 February and shows February', async () => {
    const wrapper = mountCalendar({ focusDate: d(2027, 1, 31) });
    day('2027-01-31').focus();
    await press('PageDown');
    expect(activeDate()).toBe('2027-02-28');
    expect(gridLabel(grids()[0]!)).toBe('February 2027');
    wrapper.unmount();
  });

  it('keeps two months still while the active day moves between them', async () => {
    const wrapper = mountCalendar({ months: 2, focusDate: d(2026, 12, 31) });
    day('2026-12-31').focus();
    await press('ArrowRight');
    expect(activeDate()).toBe('2027-01-01');
    expect(grids().map(gridLabel)).toEqual(['December 2026', 'January 2027']);
    await press('PageDown');
    expect(activeDate()).toBe('2027-02-01');
    expect(grids().map(gridLabel)).toEqual(['January 2027', 'February 2027']);
    wrapper.unmount();
  });

  it('focuses the active day through focusActive()', async () => {
    const wrapper = mountCalendar();
    wrapper.vm.focusActive();
    await nextTick();
    expect(activeDate()).toBe('2026-12-13');
    wrapper.unmount();
  });
});

describe('DateCalendar: min and max', () => {
  const bounds = { min: d(2026, 12, 5), max: d(2026, 12, 20) };

  it('marks the days outside min and max disabled, and they cannot be picked', async () => {
    const wrapper = mountCalendar(bounds);
    expect(day('2026-12-04').getAttribute('aria-disabled')).toBe('true');
    expect(day('2026-12-21').getAttribute('aria-disabled')).toBe('true');
    expect(day('2026-12-05').hasAttribute('aria-disabled')).toBe(false);
    await day('2026-12-04').click();
    await day('2026-12-21').click();
    expect(wrapper.emitted('select')).toBeUndefined();
    await day('2026-12-05').click();
    expect(wrapper.emitted('select')).toEqual([[d(2026, 12, 5)]]);
    wrapper.unmount();
  });

  it('keeps the active day within min and max', async () => {
    const wrapper = mountCalendar({ ...bounds, focusDate: d(2026, 12, 6) });
    day('2026-12-06').focus();
    await press('ArrowUp');
    expect(activeDate()).toBe('2026-12-05');
    await press('PageDown');
    expect(activeDate()).toBe('2026-12-20');
    wrapper.unmount();
  });

  it('starts within min and max when the focus date is outside them', () => {
    const wrapper = mountCalendar({ ...bounds, focusDate: d(2027, 3, 1) });
    expect(day('2026-12-20').getAttribute('tabindex')).toBe('0');
    wrapper.unmount();
  });

  it('turns off the month buttons that would leave min and max', () => {
    const wrapper = mountCalendar(bounds);
    expect(wrapper.get('button[aria-label="Previous month"]').attributes('disabled')).toBeDefined();
    expect(wrapper.get('button[aria-label="Next month"]').attributes('disabled')).toBeDefined();
    wrapper.unmount();
  });
});

describe('DateCalendar: a range', () => {
  it('takes the first pick as the start and the second as the end', async () => {
    const wrapper = mountCalendar({ mode: 'range' });
    await day('2026-12-10').click();
    await day('2026-12-15').click();
    expect(wrapper.emitted('rangeSelect')).toEqual([
      [[d(2026, 12, 10), null]],
      [[d(2026, 12, 10), d(2026, 12, 15)]],
    ]);
    wrapper.unmount();
  });

  it('makes an end picked before the start the new start', async () => {
    const wrapper = mountCalendar({ mode: 'range' });
    await day('2026-12-15').click();
    await day('2026-12-10').click();
    await day('2026-12-12').click();
    expect(wrapper.emitted('rangeSelect')).toEqual([
      [[d(2026, 12, 15), null]],
      [[d(2026, 12, 10), null]],
      [[d(2026, 12, 10), d(2026, 12, 12)]],
    ]);
    wrapper.unmount();
  });

  it('shows the days under the pointer as in range once a start is picked', async () => {
    const wrapper = mountCalendar({ mode: 'range' });
    await day('2026-12-10').click();
    day('2026-12-14').dispatchEvent(new MouseEvent('mouseenter'));
    await nextTick();
    const inRange = [...document.querySelectorAll('[data-in-range]')].map(
      (b) => (b as HTMLElement).dataset.date
    );
    expect(inRange).toEqual(['2026-12-11', '2026-12-12', '2026-12-13']);
    wrapper.unmount();
  });

  it('selects every day of a chosen range', () => {
    const wrapper = mountCalendar({ mode: 'range', range: [d(2026, 12, 10), d(2026, 12, 12)] });
    const selected = [...document.querySelectorAll('[role="gridcell"][aria-selected="true"]')].map(
      (cell) => (cell.querySelector('button') as HTMLElement).dataset.date
    );
    expect(selected).toEqual(['2026-12-10', '2026-12-11', '2026-12-12']);
    wrapper.unmount();
  });

  it('emits nothing for a range pick outside min or max', async () => {
    const wrapper = mountCalendar({ mode: 'range', min: d(2026, 12, 5), max: d(2026, 12, 20) });
    await day('2026-12-04').click();
    await day('2026-12-21').click();
    expect(wrapper.emitted('rangeSelect')).toBeUndefined();
    await day('2026-12-06').click();
    await day('2026-12-21').click();
    expect(wrapper.emitted('rangeSelect')).toEqual([[[d(2026, 12, 6), null]]]);
    wrapper.unmount();
  });

  it('draws the same band in one month as in two, across a week and a month', () => {
    const range: CalendarDateRange = [d(2026, 12, 19), d(2027, 1, 2)];
    const decemberClasses = () =>
      Object.fromEntries(
        [...document.querySelectorAll<HTMLElement>('[data-date^="2026-12-"]')].map((b) => [
          b.dataset.date,
          b.getAttribute('class'),
        ])
      );
    const one = mountCalendar({ mode: 'range', range });
    const inOne = decemberClasses();
    one.unmount();
    const two = mountCalendar({ mode: 'range', range, months: 2 });
    const inTwo = decemberClasses();
    expect(Object.keys(inTwo)).toHaveLength(31);
    expect(inTwo).toEqual(inOne);
    expect(day('2026-12-19').className).toContain('eldra:rounded-s-md');
    expect(day('2026-12-20').className).not.toMatch(/rounded/);
    expect(day('2026-12-20').className).toContain('eldra:w-full');
    two.unmount();
  });

  it('continues a range whose start the parent already holds', async () => {
    const wrapper = mountCalendar({ mode: 'range', range: [d(2026, 12, 10), null] });
    await day('2026-12-12').click();
    expect(wrapper.emitted('rangeSelect')).toEqual([[[d(2026, 12, 10), d(2026, 12, 12)]]]);
    wrapper.unmount();
  });
});

describe('DateCalendar: a week', () => {
  const weeks = (grid = 0) => [
    ...grids()[grid]!.querySelectorAll<HTMLButtonElement>('[data-part="week"]'),
  ];
  const week = (iso: string, grid = 0) => weeks(grid).find((b) => b.dataset.week === iso)!;
  const nameOf = (b: HTMLElement) => b.querySelector('[data-part="weekName"]')!.textContent!.trim();
  const activeWeek = () => (document.activeElement as HTMLElement | null)?.dataset.week;
  const selectedWeeks = (grid = 0) =>
    [
      ...grids()[grid]!.querySelectorAll<HTMLElement>('[role="gridcell"][aria-selected="true"]'),
    ].map((cell) => cell.querySelector<HTMLElement>('button')!.dataset.week);
  const stops = () => [...document.querySelectorAll('[data-week][tabindex="0"]')];
  const mountWeek = (props: Record<string, unknown> = {}, slots = {}): Wrapper =>
    mountWith(DateCalendar, {
      props: { locale: 'en-US', focusDate: DEC_13, mode: 'week', ...props },
      slots,
    }) as Wrapper;

  it('is one button a row, in one cell across the seven days, with the days as its text', () => {
    const wrapper = mountWeek();
    expect(weeks().map((b) => b.dataset.week)).toEqual([
      '2026-11-30',
      '2026-12-07',
      '2026-12-14',
      '2026-12-21',
      '2026-12-28',
    ]);
    const cell = week('2026-11-30').closest('td')!;
    expect(cell.getAttribute('role')).toBe('gridcell');
    expect(cell.colSpan).toBe(7);
    expect(cell.parentElement!.children).toHaveLength(1);
    // The name is the button's own text, and all of it: the days it stands for are hidden.
    const read = [...week('2026-11-30').children].filter((el) => !el.hasAttribute('aria-hidden'));
    expect(read.map((el) => el.textContent?.trim())).toEqual(['November 30 to December 6, 2026']);
    const days = [...week('2026-11-30').querySelectorAll<HTMLElement>('[data-part="weekDay"]')];
    expect(days.map((el) => el.textContent?.trim())).toEqual(['30', '1', '2', '3', '4', '5', '6']);
    expect(days.map((el) => el.dataset.outside)).toEqual(['', ...Array(6).fill(undefined)]);
    expect(document.querySelector('[data-date]')).toBeNull();
    expect(stops()).toEqual([week('2026-12-07')]);
    wrapper.unmount();
  });

  it('picks the whole week from any day of it, a neighbouring month’s included, by weekStart', async () => {
    const wrapper = mountWeek();
    week('2026-12-28').querySelectorAll<HTMLElement>('[data-part="weekDay"]')[5]!.click();
    await flushPromises();
    const picked = [d(2026, 12, 28), d(2027, 1, 3)];
    expect(wrapper.emitted('update:range')).toEqual([[picked]]);
    expect(wrapper.emitted('rangeSelect')).toEqual([[picked]]);
    expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    expect(selectedWeeks()).toEqual(['2026-12-28']);
    // The month clicked in stays in view, with focus on the week.
    expect(gridLabel(grids()[0]!)).toBe('December 2026');
    expect(activeWeek()).toBe('2026-12-28');
    wrapper.unmount();

    const sunday = mountWeek({ weekStart: 0 });
    week('2026-12-13').click();
    expect(sunday.emitted('update:range')).toEqual([[[d(2026, 12, 13), d(2026, 12, 19)]]]);
    sunday.unmount();
  });

  it('follows the range given, and shows the week a partial one starts in', async () => {
    const wrapper = mountWeek({ range: [d(2026, 12, 14), d(2026, 12, 20)] });
    expect(selectedWeeks()).toEqual(['2026-12-14']);
    await wrapper.setProps({ range: [d(2026, 12, 23), null] });
    expect(selectedWeeks()).toEqual(['2026-12-21']);
    await wrapper.setProps({ range: null });
    expect(selectedWeeks()).toEqual([]);
    wrapper.unmount();
  });

  it('opens on the month most of the chosen week is in', () => {
    const wrapper = mountWeek({
      focusDate: undefined,
      range: [d(2027, 3, 29), d(2027, 4, 4)],
    });
    expect(gridLabel(grids()[0]!)).toBe('April 2027');
    expect(stops()).toEqual([week('2027-03-29')]);
    wrapper.unmount();
  });

  it('shows a week two months share in both, chosen in both, with one tab stop', async () => {
    const wrapper = mountWeek({ months: 2, range: [d(2026, 12, 28), d(2027, 1, 3)] });
    expect(selectedWeeks(0)).toEqual(['2026-12-28']);
    expect(selectedWeeks(1)).toEqual(['2026-12-28']);
    week('2026-12-28', 1).click();
    await flushPromises();
    expect(stops()).toEqual([week('2026-12-28', 1)]);
    expect(document.activeElement).toBe(week('2026-12-28', 1));
    week('2026-12-28', 0).click();
    await flushPromises();
    expect(stops()).toEqual([week('2026-12-28', 0)]);
    expect(document.activeElement).toBe(week('2026-12-28', 0));
    wrapper.unmount();
  });

  it('names a week in the locale, with its status', () => {
    const status = (first: CalendarDate) => (first.day === 18 ? 'Published' : undefined);
    const name = (iso: string) => nameOf(week(iso));
    const props = { months: 2, focusDate: d(2027, 1, 18), weekStatus: status };
    const british = mountWeek({ ...props, locale: 'en-GB' });
    expect(name('2027-01-18')).toBe('18 to 24 January 2027, Published');
    expect(name('2027-01-25')).toBe('25 to 31 January 2027');
    expect(name('2026-12-28')).toBe('28 December 2026 to 3 January 2027');
    expect(nameOf(week('2027-02-22', 1))).toBe('22 to 28 February 2027');
    british.unmount();

    const crossing = mountWeek({ locale: 'en-GB', focusDate: d(2027, 4, 1) });
    expect(name('2027-03-29')).toBe('29 March to 4 April 2027');
    crossing.unmount();

    const american = mountWeek(props);
    expect(name('2027-01-18')).toBe('January 18 to January 24, 2027, Published');
    american.unmount();

    const icelandic = mountWeek({ ...props, locale: 'is-IS', messages: isIS });
    expect(name('2027-01-18')).toBe('18. til 24. janúar 2027, Published');
    expect(name('2026-12-28')).toBe('28. desember 2026 til 3. janúar 2027');
    icelandic.unmount();
  });

  it('says in the name that a week is chosen, before its status', async () => {
    const range = [d(2027, 1, 18), d(2027, 1, 24)];
    const props = { range, focusDate: undefined, weekStatus: () => 'Published' };
    const wrapper = mountWeek({ ...props, locale: 'en-GB' });
    const name = (iso: string) => nameOf(week(iso));
    expect(name('2027-01-18')).toBe('18 to 24 January 2027, selected, Published');
    expect(name('2027-01-11')).toBe('11 to 17 January 2027, Published');
    week('2027-01-11').click();
    await flushPromises();
    expect(name('2027-01-11')).toBe('11 to 17 January 2027, selected, Published');
    expect(name('2027-01-18')).toBe('18 to 24 January 2027, Published');
    wrapper.unmount();

    const icelandic = mountWeek({ ...props, locale: 'is-IS', messages: isIS });
    expect(name('2027-01-18')).toBe('18. til 24. janúar 2027, valin, Published');
    icelandic.unmount();
  });

  it('picks with Enter and Space, once each', async () => {
    const wrapper = mountWeek();
    week('2026-12-07').focus();
    await press('Enter');
    await press('ArrowDown');
    await press(' ');
    expect(wrapper.emitted('update:range')).toEqual([
      [[d(2026, 12, 7), d(2026, 12, 13)]],
      [[d(2026, 12, 14), d(2026, 12, 20)]],
    ]);
    wrapper.unmount();
  });

  it('moves a week with the arrows, visiting a shared week once', async () => {
    const wrapper = mountWeek({ focusDate: d(2026, 12, 23) });
    week('2026-12-21').focus();
    await press('ArrowDown');
    expect(activeWeek()).toBe('2026-12-28');
    expect(gridLabel(grids()[0]!)).toBe('December 2026');
    await press('ArrowRight');
    expect(activeWeek()).toBe('2027-01-04');
    expect(gridLabel(grids()[0]!)).toBe('January 2027');
    await press('ArrowUp');
    expect(activeWeek()).toBe('2026-12-28');
    // January shows that week too, so January stays.
    expect(gridLabel(grids()[0]!)).toBe('January 2027');
    await press('ArrowLeft');
    expect(activeWeek()).toBe('2026-12-21');
    expect(gridLabel(grids()[0]!)).toBe('December 2026');
    expect(stops()).toHaveLength(1);
    wrapper.unmount();
  });

  it('moves a month or a year with Page Up and Down, and to the month’s ends with Home and End', async () => {
    const wrapper = mountWeek();
    week('2026-12-07').focus();
    await press('PageDown');
    expect(activeWeek()).toBe('2027-01-11');
    await press('PageUp');
    expect(activeWeek()).toBe('2026-12-07');
    await press('PageDown', { shiftKey: true });
    expect(activeWeek()).toBe('2027-12-13');
    await press('PageUp', { shiftKey: true });
    await press('End');
    expect(activeWeek()).toBe('2026-12-28');
    await press('Home');
    expect(activeWeek()).toBe('2026-11-30');
    expect(gridLabel(grids()[0]!)).toBe('December 2026');
    wrapper.unmount();
  });

  it('turns off a week that min or max cuts, for the pointer and the keyboard', async () => {
    const wrapper = mountWeek({ min: d(2026, 12, 9), max: d(2026, 12, 30) });
    const disabled = weeks().filter((b) => b.getAttribute('aria-disabled') === 'true');
    expect(disabled.map((b) => b.dataset.week)).toEqual(['2026-11-30', '2026-12-07', '2026-12-28']);
    week('2026-12-07').click();
    week('2026-12-28').click();
    expect(wrapper.emitted('update:range')).toBeUndefined();
    expect(stops()).toEqual([week('2026-12-14')]);
    week('2026-12-14').focus();
    await press('ArrowUp');
    expect(activeWeek()).toBe('2026-12-14');
    await press('End');
    expect(activeWeek()).toBe('2026-12-21');
    await press('PageDown');
    expect(activeWeek()).toBe('2026-12-21');
    wrapper.unmount();

    const whole = mountWeek({ min: d(2026, 12, 7), max: d(2026, 12, 20) });
    week('2026-12-07').click();
    week('2026-12-14').click();
    expect(whole.emitted('update:range')).toHaveLength(2);
    whole.unmount();
  });

  it('stays in the month it is in when min stops an arrow at the shared week', async () => {
    const wrapper = mountWeek({ min: d(2026, 12, 28), focusDate: d(2027, 1, 2) });
    week('2026-12-28').focus();
    await press('ArrowUp');
    expect(activeWeek()).toBe('2026-12-28');
    expect(gridLabel(grids()[0]!)).toBe('January 2027');
    wrapper.unmount();
  });

  it('marks the week today is in', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 16, 12));
    const wrapper = mountWeek({ focusDate: undefined });
    await nextTick();
    const current = [...document.querySelectorAll<HTMLElement>('[aria-current="date"]')];
    expect(current.map((b) => b.dataset.week)).toEqual(['2026-12-14']);
    expect(nameOf(current[0]!)).toBe('December 14 to December 20, 2026, this week');
    wrapper.unmount();
  });

  it('gives the weekStatus slot the week and whether it is chosen, out of the name', () => {
    const seen: unknown[] = [];
    const wrapper = mountWeek(
      { range: [d(2026, 12, 14), d(2026, 12, 20)] },
      {
        weekStatus: (props: unknown) => {
          seen.push(props);
          return h('i', { class: 'dot' });
        },
      }
    );
    expect(seen).toHaveLength(5);
    expect(seen[2]).toEqual({ first: d(2026, 12, 14), last: d(2026, 12, 20), selected: true });
    expect(seen[3]).toEqual({ first: d(2026, 12, 21), last: d(2026, 12, 27), selected: false });
    const status = week('2026-12-14').querySelector('[data-part="weekStatus"]')!;
    expect(status.getAttribute('aria-hidden')).toBe('true');
    expect(status.querySelector('.dot')).not.toBeNull();
    expect(week('2026-12-14').closest('td')!.colSpan).toBe(8);
    expect(grids()[0]!.querySelectorAll('thead tr > *')).toHaveLength(8);
    wrapper.unmount();
  });

  it('adds the status column in range mode, read from weekStatus', () => {
    const wrapper = mountWeek(
      {
        mode: 'range',
        range: [d(2026, 12, 12), d(2026, 12, 21)],
        weekStatus: () => 'Published',
      },
      { weekStatus: ({ selected }: { selected: boolean }) => h('i', String(selected)) }
    );
    const rows = [...grids()[0]!.querySelectorAll('tbody tr')];
    expect(rows.every((row) => row.children.length === 8)).toBe(true);
    const cells = rows.map((row) => row.lastElementChild!);
    expect(cells.map((c) => c.querySelector('[aria-hidden="true"]')!.textContent)).toEqual([
      'false',
      'false',
      'true',
      'false',
      'false',
    ]);
    expect(cells[0]!.querySelector('.eldra\\:sr-only')!.textContent).toBe('Published');
    expect(day('2026-12-12').getAttribute('aria-label')).toBe('Saturday, December 12, 2026');
    wrapper.unmount();
  });

  it('is axe clean, with a status column, in two months, and with weeks turned off', async () => {
    const wrapper = mountWeek(
      {
        months: 2,
        min: d(2026, 12, 9),
        range: [d(2026, 12, 28), d(2027, 1, 3)],
        weekStatus: () => 'Published',
      },
      { weekStatus: () => h('i') }
    );
    expect(await axe(wrapper.element)).toHaveNoViolations();
    wrapper.unmount();
  });

  it('is axe clean in one month, with the slot and without', async () => {
    const range = [d(2026, 12, 14), d(2026, 12, 20)];
    const plain = mountWeek({ range });
    expect(await axe(plain.element)).toHaveNoViolations();
    plain.unmount();
    const filled = mountWeek(
      { range, weekStatus: () => 'Published' },
      { weekStatus: () => h('i') }
    );
    expect(await axe(filled.element)).toHaveNoViolations();
    filled.unmount();
  });

  it('is axe clean with a status column beside single days', async () => {
    const wrapper = mountWeek(
      { mode: 'single', weekStatus: () => 'Published' },
      { weekStatus: () => h('i') }
    );
    expect(await axe(wrapper.element)).toHaveNoViolations();
    wrapper.unmount();
  });
});

describe('DateCalendar: marked dates', () => {
  const markedDates = {
    '2027-03-26': { label: 'Good Friday' },
    '2027-03-29': { label: 'Easter Monday' },
    '2027-04-02': { label: 'Stocktaking', tone: 'neutral' },
    '2027-03-05': { label: 'Closed' },
  } as const;
  const base = { locale: 'en-GB', focusDate: d(2027, 3, 10), markedDates };
  const mark = (label: string, root: ParentNode = document) =>
    root.querySelector<HTMLElement>(`[data-part="mark"][title="${label}"]`)!;

  it('says the label with the date, and shows it as the title', () => {
    const wrapper = mountCalendar(base);
    const friday = day('2027-03-26');
    expect(friday.getAttribute('aria-label')).toBe('Friday, 26 March 2027, Good Friday');
    expect(friday.hasAttribute('title')).toBe(false);
    expect(mark('Good Friday', friday).textContent).toBe('26');
    expect(day('2027-03-25').getAttribute('aria-label')).toBe('Thursday, 25 March 2027');
    expect(day('2027-03-25').children).toHaveLength(0);
    wrapper.unmount();
  });

  it('is bold in its tone, underlined in place of it on a chosen day', async () => {
    const wrapper = mountCalendar(base);
    expect(mark('Good Friday').classList).toContain('eldra:text-danger');
    expect(mark('Good Friday').classList).toContain('eldra:font-bold');
    expect(mark('Good Friday').classList).not.toContain('eldra:underline');
    await wrapper.setProps({ modelValue: d(2027, 3, 26) });
    expect(mark('Good Friday').classList).not.toContain('eldra:text-danger');
    expect(mark('Good Friday').classList).toContain('eldra:underline');
    await wrapper.setProps({ mode: 'range', range: [d(2027, 3, 25), d(2027, 3, 29)] });
    expect(mark('Good Friday').classList).toContain('eldra:text-danger');
    expect(mark('Easter Monday').classList).toContain('eldra:underline');
    wrapper.unmount();
  });

  it('keeps the colour of a neighbouring month’s day and of one that cannot be picked', () => {
    const wrapper = mountCalendar({ ...base, min: d(2027, 3, 8) });
    const closed = mark('Closed');
    expect(closed.classList).toContain('eldra:font-bold');
    expect(closed.classList).not.toContain('eldra:text-danger');
    expect(closed.closest('button')!.getAttribute('aria-disabled')).toBe('true');
    expect(closed.closest('button')!.getAttribute('aria-label')).toContain('Closed');
    wrapper.unmount();

    const april = mountCalendar({ ...base, focusDate: d(2027, 4, 10) });
    const monday = mark('Easter Monday');
    expect(monday.closest('[data-part="outsideDay"]')).not.toBeNull();
    expect(monday.classList).not.toContain('eldra:text-danger');
    expect(mark('Stocktaking').classList).not.toContain('eldra:text-danger');
    april.unmount();
  });

  it('takes a function from the ISO date', () => {
    const wrapper = mountCalendar({
      ...base,
      markedDates: (iso: string) => (iso.endsWith('-01') ? { label: 'First' } : null),
    });
    expect(day('2027-03-01').getAttribute('aria-label')).toBe('Monday, 1 March 2027, First');
    wrapper.unmount();
  });

  it('is read with its week, day and month, the neighbouring month’s too', async () => {
    const wrapper = mountCalendar({ ...base, mode: 'week', weekStatus: () => 'Published' });
    const name = (iso: string) =>
      document.querySelector(`[data-week="${iso}"] [data-part="weekName"]`)!.textContent;
    expect(name('2027-03-22')).toBe('22 to 28 March 2027, Published, Good Friday 26 March');
    expect(name('2027-03-29')).toBe(
      '29 March to 4 April 2027, Published, Easter Monday 29 March, Stocktaking 2 April'
    );
    expect(mark('Good Friday').classList).toContain('eldra:text-danger');
    await wrapper.setProps({ range: [d(2027, 3, 22), d(2027, 3, 28)] });
    expect(mark('Good Friday').classList).not.toContain('eldra:text-danger');
    expect(mark('Good Friday').classList).toContain('eldra:underline');
    wrapper.unmount();

    const icelandic = mountCalendar({
      ...base,
      locale: 'is-IS',
      messages: isIS,
      mode: 'week',
      markedDates: { '2027-03-26': { label: 'Föstudagurinn langi' } },
    });
    expect(name('2027-03-22')).toBe('22. til 28. mars 2027, Föstudagurinn langi 26. mars');
    icelandic.unmount();
  });

  it.each(['single', 'week'])('is axe clean in %s mode', async (mode) => {
    const wrapper = mountCalendar({ ...base, mode, modelValue: d(2027, 3, 26) });
    expect(await axe(wrapper.element)).toHaveNoViolations();
    wrapper.unmount();
  });
});

describe('DateCalendar: v-model', () => {
  const selected = () =>
    [...document.querySelectorAll('[role="gridcell"][aria-selected="true"]')].map(
      (cell) => (cell.querySelector('button') as HTMLElement).dataset.date
    );

  it('binds the date with v-model in single mode', async () => {
    const value = ref<CalendarDate | null>(d(2026, 12, 10));
    const wrapper = mountWith(
      defineComponent({
        setup: () => () =>
          h(DateCalendar, {
            locale: 'en-US',
            modelValue: value.value,
            'onUpdate:modelValue': (next: CalendarDate) => (value.value = next),
          }),
      })
    );
    await day('2026-12-14').click();
    await nextTick();
    expect(value.value).toEqual(d(2026, 12, 14));
    expect(selected()).toEqual(['2026-12-14']);
    expect(wrapper.findComponent(DateCalendar).emitted('select')).toEqual([[d(2026, 12, 14)]]);
    wrapper.unmount();
  });

  it('binds the range with v-model:range in range mode', async () => {
    const range = ref<CalendarDateRange | null>(null);
    const wrapper = mountWith(
      defineComponent({
        setup: () => () =>
          h(DateCalendar, {
            locale: 'en-US',
            mode: 'range',
            focusDate: DEC_13,
            range: range.value,
            'onUpdate:range': (next: CalendarDateRange) => (range.value = next),
          }),
      })
    );
    await day('2026-12-10').click();
    await nextTick();
    expect(range.value).toEqual([d(2026, 12, 10), null]);
    await day('2026-12-12').click();
    await nextTick();
    expect(range.value).toEqual([d(2026, 12, 10), d(2026, 12, 12)]);
    expect(selected()).toEqual(['2026-12-10', '2026-12-11', '2026-12-12']);
    const calendar = wrapper.findComponent(DateCalendar);
    expect(calendar.emitted('update:modelValue')).toBeUndefined();
    expect(calendar.emitted('rangeSelect')).toHaveLength(2);
    wrapper.unmount();
  });
});

describe('DateCalendar: accessibility', () => {
  it('says the months in view politely when they change, and nothing on first render', async () => {
    const wrapper = mountCalendar({ months: 2 });
    const live = wrapper.get('[data-part="live"]');
    expect(live.attributes('aria-live')).toBe('polite');
    expect(live.text()).toBe('');
    await wrapper.get('button[aria-label="Next month"]').trigger('click');
    expect(live.text()).toBe('January 2027, February 2027');
    await openOverlay('month');
    option('Jun').click();
    await flushPromises();
    expect(live.text()).toBe('June 2027, July 2027');
    wrapper.unmount();
  });

  it('is axe clean in a single month', async () => {
    const wrapper = mountCalendar({ modelValue: DEC_13 });
    expect(await axe(wrapper.element)).toHaveNoViolations();
    wrapper.unmount();
  });

  it('is axe clean picking a range', async () => {
    const wrapper = mountCalendar({ mode: 'range', range: [d(2026, 12, 10), d(2026, 12, 15)] });
    expect(await axe(wrapper.element)).toHaveNoViolations();
    wrapper.unmount();
  });

  it('is axe clean in two months', async () => {
    const wrapper = mountCalendar({ months: 2, min: d(2026, 12, 5) });
    expect(await axe(wrapper.element)).toHaveNoViolations();
    wrapper.unmount();
  });
});
