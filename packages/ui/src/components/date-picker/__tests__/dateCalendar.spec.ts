import { flushPromises, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import { axe } from '../../../test/axe';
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
