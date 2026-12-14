import { flushPromises, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import { axe } from '../../../test/axe';
import { mountWith } from '../../../test/mount';
import { isIS } from '../../../messages/is-IS';
import DatePicker from '../DatePicker.vue';
import type { DateRangeValue, DateValue } from '../types';

/**
 * The segmented field (vue-ui-components' `DateTimeInput`, its cases ported), the time view, `time`
 * mode, the action row and `inline`.
 */

type Wrapper = VueWrapper<InstanceType<typeof DatePicker>>;
const mounted: VueWrapper[] = [];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 13, 12, 7));
});

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.useRealTimers();
  document.body.innerHTML = '';
});

function mountPicker(props: Record<string, unknown> = {}) {
  const wrapper: Wrapper = mountWith(DatePicker, {
    props: {
      locale: 'is-IS',
      messages: isIS,
      valueFormat: 'iso',
      'onUpdate:modelValue': (value: DateValue | DateRangeValue | null) =>
        void wrapper.setProps({ modelValue: value }),
      ...props,
    },
    attrs: { 'aria-label': 'Date' },
  }) as Wrapper;
  mounted.push(wrapper as unknown as VueWrapper);
  return wrapper;
}

const inputs = () => [...document.querySelectorAll<HTMLInputElement>('input[data-part="control"]')];
const input = () => inputs()[0]!;
const selection = (el = input()) => [el.selectionStart, el.selectionEnd];
const emitted = (wrapper: Wrapper) => wrapper.emitted('update:modelValue')?.map((e) => e[0]);
const panel = () => document.querySelector<HTMLElement>('[data-part="panel"]');
const byLabel = (label: string) => document.querySelector<HTMLElement>(`[aria-label="${label}"]`)!;
const tick = () => vi.setSystemTime(Date.now() + 1000);

async function focus(el = input()): Promise<void> {
  el.focus();
  await flushPromises();
}

async function typeKeys(text: string, el = input()): Promise<void> {
  for (const data of text) {
    tick();
    el.dispatchEvent(
      new InputEvent('beforeinput', {
        inputType: 'insertText',
        data,
        bubbles: true,
        cancelable: true,
      })
    );
    await flushPromises();
  }
}

async function key(name: string, target: Element = document.activeElement!, init = {}) {
  tick();
  const event = new KeyboardEvent('keydown', {
    key: name,
    bubbles: true,
    cancelable: true,
    ...init,
  });
  target.dispatchEvent(event);
  await flushPromises();
  await nextTick();
  return event;
}

const applyButton = () =>
  document.querySelector<HTMLButtonElement>('[data-part="actions"] button:last-child')!;

async function click(el: Element): Promise<void> {
  tick();
  (el as HTMLElement).click();
  await flushPromises();
  await nextTick();
}

describe('DatePicker: the segmented field', () => {
  it('shows the format as its placeholder, in the locale order and letters', () => {
    mountPicker({ time: true });
    expect(input().placeholder).toBe('dd.mm.áááá kk:mm');
    document.body.innerHTML = '';
    mountPicker({ time: true, locale: 'en-US', messages: undefined });
    expect(inputs().at(-1)!.placeholder).toBe('mm/dd/yyyy hh:mm');
  });

  it('selects the first segment on focus', async () => {
    mountPicker({ time: true });
    await focus();
    expect(input().value).toBe('dd.mm.áááá kk:mm');
    expect(selection()).toEqual([0, 2]);
  });

  it('fills a segment digit by digit and moves on to the next', async () => {
    mountPicker({ time: true });
    await focus();
    await typeKeys('1');
    expect(input().value).toBe('1d.mm.áááá kk:mm');
    expect(selection()).toEqual([0, 2]);
    await typeKeys('2');
    expect(input().value).toBe('12.mm.áááá kk:mm');
    expect(selection()).toEqual([3, 5]);
  });

  it('writes a Date once every segment is filled, and only then', async () => {
    const wrapper = mountPicker({ time: true });
    await focus();
    await typeKeys('0102202412');
    expect(emitted(wrapper)).toBeUndefined();
    await typeKeys('30');
    expect(emitted(wrapper)).toEqual(['2024-02-01T12:30']);
    expect(input().value).toBe('01.02.2024 12:30');
  });

  it('moves on after a digit no second digit can follow, and on a separator', async () => {
    mountPicker();
    await focus();
    await typeKeys('4');
    expect(input().value).toBe('04.mm.áááá');
    expect(selection()).toEqual([3, 5]);
    await typeKeys('1.');
    expect(input().value).toBe('04.01.áááá');
    expect(selection()).toEqual([6, 10]);
  });

  it('moves between segments with Left, Right, Home and End', async () => {
    mountPicker({ modelValue: '2026-12-13T09:05', time: true });
    await focus();
    expect(selection()).toEqual([0, 2]);
    await key('ArrowRight');
    expect(selection()).toEqual([3, 5]);
    await key('End');
    expect(selection()).toEqual([14, 16]);
    await key('ArrowRight');
    expect(selection()).toEqual([14, 16]);
    await key('ArrowLeft');
    expect(selection()).toEqual([11, 13]);
    await key('Home');
    expect(selection()).toEqual([0, 2]);
  });

  it('empties a segment with Backspace, then steps back to the one before', async () => {
    mountPicker({ modelValue: '2026-12-13' });
    await focus();
    await key('ArrowRight');
    await key('Backspace');
    expect(input().value).toBe('13.mm.2026');
    expect(selection()).toEqual([3, 5]);
    await key('Backspace');
    expect(selection()).toEqual([0, 2]);
  });

  it('steps the month and clamps the day, keeping the segment selected', async () => {
    const wrapper = mountPicker({ modelValue: '2024-01-31' });
    await focus();
    input().setSelectionRange(3, 5);
    await key('ArrowUp');
    expect(input().value).toBe('29.02.2024');
    expect(selection()).toEqual([3, 5]);
    expect(emitted(wrapper)).toEqual(['2024-02-29']);
  });

  it('steps the hour within its day, keeping the segment selected', async () => {
    mountPicker({ modelValue: '2024-01-31T23:30', time: true });
    await focus();
    input().setSelectionRange(11, 13);
    await key('ArrowUp');
    expect(input().value).toBe('31.01.2024 00:30');
    expect(selection()).toEqual([11, 13]);
  });

  it('reads a pasted ISO date whole', async () => {
    const wrapper = mountPicker();
    await focus();
    const paste = new Event('paste', { bubbles: true, cancelable: true }) as ClipboardEvent;
    Object.defineProperty(paste, 'clipboardData', { value: { getData: () => '2026-12-24' } });
    input().dispatchEvent(paste);
    await flushPromises();
    expect(paste.defaultPrevented).toBe(true);
    expect(emitted(wrapper)).toEqual(['2026-12-24']);
    expect(input().value).toBe('24.12.2026');
  });

  it('refuses an impossible date on leaving the field', async () => {
    const wrapper = mountPicker();
    await focus();
    await typeKeys('3102202');
    input().blur();
    await flushPromises();
    expect(input().getAttribute('aria-invalid')).toBe('true');
    expect(emitted(wrapper)).toBeUndefined();
  });

  it('empties back to its placeholder when left with nothing typed', async () => {
    mountPicker();
    await focus();
    input().blur();
    await flushPromises();
    expect(input().value).toBe('');
  });

  it('moves to the end field once the start is typed whole', async () => {
    const wrapper = mountPicker({ mode: 'range' });
    await focus();
    await typeKeys('10122026');
    expect(emitted(wrapper)).toEqual([['2026-12-10', null]]);
    expect(document.activeElement).toBe(inputs()[1]);
  });

  it('puts the calendar button at the start of the field and the clear button at its end', () => {
    mountPicker({ modelValue: '2026-12-13', clearable: true });
    const field = input().closest('[data-part="root"]')!;
    const prefix = field.querySelector('[data-part="prefix"]')!;
    const suffix = field.querySelector('[data-part="suffix"]')!;
    expect(prefix.querySelector('[data-part="calendarButton"]')).not.toBeNull();
    expect(suffix.querySelector('[data-part="clearButton"]')).not.toBeNull();
  });

  it('is axe clean while a segment is being typed', async () => {
    mountPicker({ time: true });
    await focus();
    await typeKeys('1');
    expect(await axe(document.body)).toHaveNoViolations();
  });
});

describe('DatePicker: the time view', () => {
  async function openTime(props: Record<string, unknown> = {}) {
    const wrapper = mountPicker({ time: true, modelValue: '2026-12-13T09:05', ...props });
    await click(document.querySelector('[data-part="calendarButton"]')!);
    await click(document.querySelector('[data-part="timeToggle"]')!);
    return wrapper;
  }

  it('opens from the clock under the calendar, with focus on the hour', async () => {
    await openTime();
    const toggle = document.querySelector('[data-part="timeToggle"]')!;
    expect(toggle.getAttribute('aria-label')).toBe('Aftur í dagatal');
    expect(document.querySelector('[role="grid"]')!.closest('[inert]')).not.toBeNull();
    expect(document.activeElement).toBe(byLabel('Klukkustund, 09'));
    expect(byLabel('Mínúta, 05')).not.toBeNull();
  });

  it('steps the hour and the minute with its buttons and the arrows, held until Apply', async () => {
    const wrapper = await openTime();
    await click(byLabel('Næsta klukkustund'));
    await click(byLabel('Fyrri mínúta'));
    await key('ArrowUp', byLabel('Mínúta, 04'));
    await key('ArrowUp', byLabel('Mínúta, 05'));
    expect(emitted(wrapper)).toBeUndefined();
    expect(panel()).not.toBeNull();
    await click(applyButton());
    expect(emitted(wrapper)).toEqual(['2026-12-13T10:06']);
    expect(panel()).toBeNull();
  });

  it('picks an hour from its grid with the keyboard; Escape closes only the grid', async () => {
    const wrapper = await openTime();
    await click(byLabel('Klukkustund, 09'));
    const grid = document.querySelector('[role="listbox"]')!;
    expect(grid.getAttribute('aria-label')).toBe('Klukkustund');
    expect(grid.querySelectorAll('[role="option"]')).toHaveLength(24);
    expect(document.activeElement?.textContent?.trim()).toBe('09');
    await key('ArrowDown');
    await key('ArrowRight');
    await key('Enter');
    expect(emitted(wrapper)).toBeUndefined();
    expect(document.querySelector('[role="listbox"]')).toBeNull();
    expect(document.activeElement).toBe(byLabel('Klukkustund, 13'));

    await click(byLabel('Mínúta, 05'));
    const event = await key('Escape');
    expect(event.defaultPrevented).toBe(true);
    expect(document.querySelector('[role="listbox"]')).toBeNull();
    expect(panel()).not.toBeNull();
    await click(applyButton());
    expect(emitted(wrapper)).toEqual(['2026-12-13T13:05']);
  });

  it('closes an hour or minute grid from the button under the panel, which draws the only one', async () => {
    await openTime();
    await click(byLabel('Mínúta, 05'));
    const toggle = document.querySelector('[data-part="timeToggle"]')!;
    expect(toggle.getAttribute('aria-label')).toBe('Aftur í tíma');
    expect(document.querySelector('[data-part="back"]')).toBeNull();
    await click(toggle);
    expect(document.querySelector('[role="listbox"]')).toBeNull();
    expect(document.querySelector('[data-part="time"]')).not.toBeNull();
    expect(document.activeElement).toBe(byLabel('Mínúta, 05'));
    expect(toggle.getAttribute('aria-label')).toBe('Aftur í dagatal');
  });

  it('offers the minutes in fives, or in minuteStep steps', async () => {
    await openTime();
    await click(byLabel('Mínúta, 05'));
    const minutes = () =>
      [...document.querySelectorAll('[role="option"]')].map((o) => o.textContent?.trim());
    expect(minutes()).toHaveLength(12);
    document.body.innerHTML = '';
    mounted.splice(0).forEach((w) => w.unmount());
    const wrapper = await openTime({ minuteStep: 15, modelValue: '2026-12-13T09:00' });
    await click(byLabel('Næsta mínúta'));
    expect(byLabel('Mínúta, 15')).not.toBeNull();
    await click(byLabel('Mínúta, 15'));
    expect(minutes()).toEqual(['00', '15', '30', '45']);
    expect(emitted(wrapper)).toBeUndefined();
  });

  it('goes back to the calendar from the button under it', async () => {
    await openTime();
    await click(document.querySelector('[data-part="timeToggle"]')!);
    expect(document.querySelector('[data-part="time"]')).toBeNull();
    expect((document.activeElement as HTMLElement).dataset.date).toBe('2026-12-13');
  });

  it('is axe clean with the time view and with the hour grid open', async () => {
    await openTime();
    expect(await axe(document.body)).toHaveNoViolations();
    await click(byLabel('Klukkustund, 09'));
    expect(await axe(document.body)).toHaveNoViolations();
  });
});

describe('DatePicker: time mode', () => {
  it('types and writes a time of day as HH:mm', async () => {
    const wrapper = mountPicker({ mode: 'time' });
    expect(input().placeholder).toBe('kk:mm');
    await focus();
    await typeKeys('0930');
    expect(emitted(wrapper)).toEqual(['09:30']);
  });

  it('opens the time view from a clock button, on its own', async () => {
    const wrapper = mountPicker({ mode: 'time', modelValue: '22:34' });
    const button = document.querySelector('[data-part="calendarButton"]')!;
    expect(button.getAttribute('aria-label')).toBe('Veldu tíma');
    await click(button);
    expect(panel()!.getAttribute('aria-label')).toBe('Tími');
    expect(document.querySelector('[role="grid"]')).toBeNull();
    expect(document.activeElement).toBe(byLabel('Klukkustund, 22'));
    await click(byLabel('Næsta mínúta'));
    expect(emitted(wrapper)).toBeUndefined();
    await click(applyButton());
    expect(emitted(wrapper)).toEqual(['22:35']);
    expect(input().value).toBe('22:35');
    expect(document.activeElement).toBe(input());
  });

  it('shows the time view alone inline', () => {
    mountPicker({ mode: 'time', inline: true, modelValue: '22:34' });
    expect(inputs()).toHaveLength(0);
    expect(byLabel('Klukkustund, 22')).not.toBeNull();
  });
});

describe('DatePicker: the action row', () => {
  it('applies the picked day and time only on Apply, and Cancel drops them', async () => {
    const wrapper = mountPicker({ time: true, autoApply: false, modelValue: '2026-12-13T09:05' });
    await click(document.querySelector('[data-part="calendarButton"]')!);
    const buttons = () => [...document.querySelectorAll('[data-part="actions"] button')];
    expect(buttons().map((b) => b.textContent?.trim())).toEqual(['Hætta við', 'Nota']);
    await click(document.querySelector('[data-date="2026-12-20"]')!);
    await click(document.querySelector('[data-part="timeToggle"]')!);
    await click(byLabel('Næsta klukkustund'));
    expect(emitted(wrapper)).toBeUndefined();
    await click(buttons()[1]!);
    expect(emitted(wrapper)).toEqual(['2026-12-20T10:05']);
    expect(panel()).toBeNull();

    await click(document.querySelector('[data-part="calendarButton"]')!);
    await click(document.querySelector('[data-date="2026-12-24"]')!);
    await click(buttons()[0]!);
    expect(emitted(wrapper)).toHaveLength(1);
  });

  it('opens on the current time when there is no value', async () => {
    mountPicker({ time: true, autoApply: false });
    await click(document.querySelector('[data-part="calendarButton"]')!);
    await click(document.querySelector('[data-part="timeToggle"]')!);
    expect(byLabel('Klukkustund, 12')).not.toBeNull();
    expect(byLabel('Mínúta, 07')).not.toBeNull();
  });
});

describe('DatePicker: inline', () => {
  it('renders the panel alone, with no field, labelled by the field wrapper or its own name', () => {
    mountPicker({ inline: true, modelValue: '2026-12-18' });
    expect(inputs()).toHaveLength(0);
    expect(panel()!.getAttribute('role')).toBe('group');
    expect(panel()!.getAttribute('aria-label')).toBe('Veldu dagsetningu');
  });

  it('shows the clock under the calendar with time', async () => {
    const wrapper = mountPicker({ inline: true, time: true, modelValue: '2026-12-18T14:30' });
    await click(document.querySelector('[data-part="timeToggle"]')!);
    await click(byLabel('Næsta klukkustund'));
    expect(emitted(wrapper)).toEqual(['2026-12-18T15:30']);
  });
});
