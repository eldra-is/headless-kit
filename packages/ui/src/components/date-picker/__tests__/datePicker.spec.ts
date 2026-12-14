import { flushPromises, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import { axe } from '../../../test/axe';
import { mountWith } from '../../../test/mount';
import { isIS } from '../../../messages/is-IS';
import FieldWrapper from '../../field-wrapper/FieldWrapper.vue';
import DatePicker from '../DatePicker.vue';
import type { DateRangeValue, DateValue } from '../types';

type Wrapper = VueWrapper<InstanceType<typeof DatePicker>>;
const mounted: VueWrapper[] = [];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 13, 12));
});

afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  vi.useRealTimers();
  document.body.innerHTML = '';
});

function mountPicker(props: Record<string, unknown> = {}, attrs: Record<string, unknown> = {}) {
  const wrapper = mountWith(DatePicker, {
    props: { locale: 'is-IS', messages: isIS, ...props },
    attrs: { 'aria-label': 'Delivery date', ...attrs },
  }) as Wrapper;
  mounted.push(wrapper as unknown as VueWrapper);
  return wrapper;
}

const inputs = () => [...document.querySelectorAll<HTMLInputElement>('input[data-part="control"]')];
const startInput = () => inputs()[0]!;
const endInput = () => inputs()[1]!;
const calendarButton = () =>
  document.querySelector<HTMLButtonElement>('[data-part="calendarButton"]');
const clearButton = () => document.querySelector<HTMLButtonElement>('[data-part="clearButton"]');
const panel = () => document.querySelector<HTMLElement>('[data-part="panel"]');
const day = (iso: string) => document.querySelector<HTMLButtonElement>(`[data-date="${iso}"]`)!;
const emitted = (wrapper: Wrapper) => wrapper.emitted('update:modelValue')?.map((e) => e[0]);

async function type(input: HTMLInputElement, text: string): Promise<void> {
  input.focus();
  input.value = text;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  await nextTick();
}

/**
 * Moves the faked clock on before an event. Vue skips a handler attached at or after the moment an
 * event was first handled (its `_vts` check), and with `Date` frozen every handler looks attached in
 * that same moment, so a keydown would reach only the innermost Vue listener.
 */
const tick = () => vi.setSystemTime(Date.now() + 1000);

async function key(target: Element, name: string, init: KeyboardEventInit = {}) {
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

async function blur(input: HTMLInputElement): Promise<void> {
  if (document.activeElement === input) input.blur();
  else input.dispatchEvent(new FocusEvent('blur'));
  await nextTick();
}

async function clickAction(label: string): Promise<void> {
  [...panel()!.querySelectorAll('button')].find((b) => b.textContent?.trim() === label)!.click();
  await flushPromises();
}

async function openCalendar(): Promise<void> {
  calendarButton()!.click();
  await flushPromises();
  await nextTick();
  await nextTick();
}

describe('DatePicker: typing a date', () => {
  it('reads 13.12.2026 in Icelandic and emits an ISO date with valueFormat iso', async () => {
    const wrapper = mountPicker({ valueFormat: 'iso' });
    await type(startInput(), '13.12.2026');
    expect(emitted(wrapper)).toBeUndefined();
    await blur(startInput());
    expect(emitted(wrapper)).toEqual(['2026-12-13']);
  });

  it('reads on Enter too, and in the locale order', async () => {
    const wrapper = mountPicker({ valueFormat: 'iso', locale: 'en-US' });
    await type(startInput(), '12/13/2026');
    await key(startInput(), 'Enter');
    expect(emitted(wrapper)).toEqual(['2026-12-13']);
  });

  it('writes the value in the locale order', () => {
    mountPicker({ modelValue: '2026-12-03' });
    expect(startInput().value).toBe('03.12.2026');
  });

  it('writes and reads dates in the region, and names months in the locale', async () => {
    const wrapper = mountPicker({
      modelValue: '2026-12-03',
      locale: 'en-US',
      region: 'is-IS',
      messages: {},
    });
    expect(startInput().value).toBe('03.12.2026');
    await type(startInput(), '14.12.2026');
    await blur(startInput());
    expect(emitted(wrapper)).toEqual(['2026-12-14']);
    await openCalendar();
    expect(document.querySelector('[data-part="title"]')?.textContent).toContain('December 2026');
  });

  it('takes the region from the locale when none is set', () => {
    mountPicker({ modelValue: '2026-12-03', locale: 'en-US', messages: {} });
    expect(startInput().value).toBe('12/03/2026');
  });

  it('reads a pasted ISO date', async () => {
    const wrapper = mountPicker({ valueFormat: 'iso', locale: 'en-US' });
    await type(startInput(), '2026-12-13');
    await blur(startInput());
    expect(emitted(wrapper)).toEqual(['2026-12-13']);
    expect(startInput().value).toBe('12/13/2026');
  });

  it('keeps the type it was given: a Date in, a Date out; a string in, a string out', async () => {
    const asDate = mountPicker({ modelValue: new Date(2026, 0, 1) });
    await type(startInput(), '13.12.2026');
    await blur(startInput());
    const out = emitted(asDate)![0] as Date;
    expect(out).toBeInstanceOf(Date);
    expect([out.getFullYear(), out.getMonth(), out.getDate()]).toEqual([2026, 11, 13]);
    asDate.unmount();
    mounted.length = 0;
    document.body.innerHTML = '';

    const asString = mountPicker({ modelValue: '2026-01-01', valueFormat: 'date' });
    await type(startInput(), '13.12.2026');
    await blur(startInput());
    expect(emitted(asString)).toEqual(['2026-12-13']);
  });

  it('gives a Date with no value and the default valueFormat', async () => {
    const wrapper = mountPicker();
    await type(startInput(), '13.12.2026');
    await blur(startInput());
    expect(emitted(wrapper)![0]).toBeInstanceOf(Date);
  });

  it('marks text that is not a date invalid and emits nothing', async () => {
    const wrapper = mountPicker({ valueFormat: 'iso' });
    await type(startInput(), '31.02.2026');
    await blur(startInput());
    expect(startInput().getAttribute('aria-invalid')).toBe('true');
    expect(emitted(wrapper)).toBeUndefined();
    await type(startInput(), '28.02.2026');
    await blur(startInput());
    expect(startInput().hasAttribute('aria-invalid')).toBe(false);
    expect(emitted(wrapper)).toEqual(['2026-02-28']);
  });

  it('tells the parent when typed text cannot be read, and when it can again', async () => {
    const wrapper = mountPicker({ valueFormat: 'iso' });
    await type(startInput(), '31.02.2026');
    await blur(startInput());
    expect(wrapper.emitted('update:valid')).toEqual([[true], [false]]);
    await type(startInput(), '28.02.2026');
    await blur(startInput());
    expect(wrapper.emitted('update:valid')).toEqual([[true], [false], [true]]);
  });

  it('says whether its text is valid once on mount, and exposes why it is not', async () => {
    const wrapper = mountPicker({ valueFormat: 'iso', min: '2026-12-05' });
    expect(wrapper.emitted('update:valid')).toEqual([[true]]);
    const vm = wrapper.vm as unknown as { isValid: boolean; invalidReason: string | null };
    expect(vm.isValid).toBe(true);
    expect(vm.invalidReason).toBeNull();
    await type(startInput(), 'abc');
    await blur(startInput());
    expect(vm.isValid).toBe(false);
    expect(vm.invalidReason).toBe('notADate');
    await type(startInput(), '01.12.2026');
    await blur(startInput());
    expect(vm.invalidReason).toBe('outOfRange');
    expect(wrapper.emitted('textInvalid')).toBeUndefined();
  });

  it('reports a range as unreadable while either end is', async () => {
    const wrapper = mountPicker({ mode: 'range', modelValue: ['2026-12-10', null] });
    await type(endInput(), '09.12.2026');
    await blur(endInput());
    expect(wrapper.emitted('update:valid')).toEqual([[true], [false]]);
    await type(endInput(), '15.12.2026');
    await blur(endInput());
    expect(wrapper.emitted('update:valid')).toEqual([[true], [false], [true]]);
  });

  it('emits null when the text is emptied', async () => {
    const wrapper = mountPicker({ modelValue: '2026-12-13' });
    await type(startInput(), '');
    await blur(startInput());
    expect(emitted(wrapper)).toEqual([null]);
  });

  it('emits nothing when the text is left as it was', async () => {
    const wrapper = mountPicker({ modelValue: '2026-12-13' });
    startInput().focus();
    await blur(startInput());
    expect(emitted(wrapper)).toBeUndefined();
  });
});

describe('DatePicker: min and max', () => {
  it('refuses a typed date outside them: the field shows invalid and nothing is emitted', async () => {
    const wrapper = mountPicker({ valueFormat: 'iso', min: '2026-12-05', max: '2026-12-20' });
    await type(startInput(), '04.12.2026');
    await blur(startInput());
    expect(startInput().getAttribute('aria-invalid')).toBe('true');
    await type(startInput(), '21.12.2026');
    await key(startInput(), 'Enter');
    expect(startInput().getAttribute('aria-invalid')).toBe('true');
    expect(emitted(wrapper)).toBeUndefined();
    await type(startInput(), '20.12.2026');
    await blur(startInput());
    expect(emitted(wrapper)).toEqual(['2026-12-20']);
  });
});

describe('DatePicker: unreadable text and a value that does not change', () => {
  it('drops the typed text when the same date is picked in the calendar', async () => {
    const wrapper = mountPicker({ modelValue: '2026-12-18' });
    await type(startInput(), 'abc');
    await blur(startInput());
    expect(startInput().getAttribute('aria-invalid')).toBe('true');
    await openCalendar();
    day('2026-12-18').click();
    await flushPromises();
    expect(startInput().value).toBe('18.12.2026');
    expect(startInput().hasAttribute('aria-invalid')).toBe(false);
    expect(wrapper.emitted('update:valid')).toEqual([[true], [false], [true]]);
  });

  it('drops the typed text when Apply keeps the same date', async () => {
    const wrapper = mountPicker({ modelValue: '2026-12-18', autoApply: false });
    await type(startInput(), 'abc');
    await blur(startInput());
    await openCalendar();
    day('2026-12-18').click();
    await flushPromises();
    document.querySelector<HTMLButtonElement>('[data-part="actions"] button:last-child')!.click();
    await flushPromises();
    expect(startInput().value).toBe('18.12.2026');
    expect(wrapper.emitted('update:valid')).toEqual([[true], [false], [true]]);
  });

  it('drops the typed text when the parent writes the same date again', async () => {
    const wrapper = mountPicker({ modelValue: new Date(2026, 11, 18) });
    await type(startInput(), 'abc');
    await blur(startInput());
    await wrapper.setProps({ modelValue: new Date(2026, 11, 18) });
    expect(startInput().value).toBe('18.12.2026');
    expect(startInput().hasAttribute('aria-invalid')).toBe(false);
    expect(wrapper.emitted('update:valid')).toEqual([[true], [false], [true]]);
  });

  it('keeps text being typed when the parent re-renders with an equal new array', async () => {
    const wrapper = mountPicker({ mode: 'range', modelValue: ['2026-12-10', '2026-12-15'] });
    await type(startInput(), '13.1');
    await wrapper.setProps({ modelValue: ['2026-12-10', '2026-12-15'] });
    expect(startInput().value).toBe('13.1');
  });

  it("keeps the other end's unreadable text when its own commit comes back from the parent", async () => {
    const wrapper = mountPicker({
      mode: 'range',
      modelValue: ['2026-12-10', '2026-12-15'],
      'onUpdate:modelValue': (value: DateValue | DateRangeValue | null) =>
        void wrapper.setProps({ modelValue: value }),
    });
    await type(endInput(), 'abc');
    await blur(endInput());
    await type(startInput(), '11.12.2026');
    await blur(startInput());
    await flushPromises();
    expect(emitted(wrapper)).toEqual([['2026-12-11', '2026-12-15']]);
    expect(endInput().value).toBe('abc');
    expect(endInput().getAttribute('aria-invalid')).toBe('true');
    expect(wrapper.emitted('update:valid')).toEqual([[true], [false]]);
  });

  it('drops the typed text on reset()', async () => {
    const wrapper = mountPicker({ modelValue: '2026-12-18' });
    await type(startInput(), 'abc');
    await blur(startInput());
    (wrapper.vm as unknown as { reset(): void }).reset();
    await nextTick();
    expect(startInput().value).toBe('18.12.2026');
    expect(wrapper.emitted('update:valid')).toEqual([[true], [false], [true]]);
  });

  it('clearing empties unreadable text too', async () => {
    const wrapper = mountPicker({
      clearable: true,
      modelValue: '2026-12-18',
      'onUpdate:modelValue': (value: DateValue | DateRangeValue | null) =>
        void wrapper.setProps({ modelValue: value }),
    });
    await type(startInput(), 'abc');
    await blur(startInput());
    clearButton()!.click();
    await flushPromises();
    // Focus is back in the field, which shows its empty segments until it is left.
    expect(startInput().value).toBe('dd.mm.áááá');
    expect(startInput().hasAttribute('aria-invalid')).toBe(false);
    await blur(startInput());
    expect(startInput().value).toBe('');
  });

  it('does not step an arrow past min or max', async () => {
    const wrapper = mountPicker({
      modelValue: '2026-12-10',
      min: '2026-12-10',
      max: '2026-12-12',
      valueFormat: 'iso',
    });
    const input = startInput();
    input.focus();
    input.setSelectionRange(0, 0);
    await key(input, 'ArrowDown');
    expect(input.value).toBe('10.12.2026');
    input.value = '12.12.2026';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await blur(input);
    input.focus();
    input.setSelectionRange(0, 0);
    await key(input, 'ArrowUp');
    expect(input.value).toBe('12.12.2026');
    const values = emitted(wrapper) as string[];
    expect(values.every((v) => v >= '2026-12-10' && v <= '2026-12-12')).toBe(true);
  });
});

describe('DatePicker: arrow keys', () => {
  it('step the segment under the caret and keep it selected', async () => {
    const wrapper = mountPicker({ modelValue: '2026-12-13', valueFormat: 'iso' });
    const input = startInput();
    input.focus();
    input.setSelectionRange(4, 4); // in the month
    await key(input, 'ArrowUp');
    expect(input.value).toBe('13.01.2026');
    expect([input.selectionStart, input.selectionEnd]).toEqual([3, 5]);
    input.setSelectionRange(0, 0); // in the day
    await key(input, 'ArrowDown');
    expect(input.value).toBe('12.01.2026');
    expect(emitted(wrapper)).toEqual(['2026-01-13', '2026-01-12']);
  });

  it('fill in today on an empty field', async () => {
    const wrapper = mountPicker({ valueFormat: 'iso' });
    await key(startInput(), 'ArrowUp');
    expect(startInput().value).toBe('13.12.2026');
    expect(emitted(wrapper)).toEqual(['2026-12-13']);
  });

  it('step the hour and minute with time', async () => {
    const wrapper = mountPicker({ modelValue: '2026-12-13T09:05', time: true });
    const input = startInput();
    expect(input.value).toBe('13.12.2026 09:05');
    input.setSelectionRange(16, 16);
    await key(input, 'ArrowDown');
    expect(input.value).toBe('13.12.2026 09:04');
    input.setSelectionRange(12, 12);
    await key(input, 'ArrowUp');
    expect(emitted(wrapper)).toEqual(['2026-12-13T09:04', '2026-12-13T10:04']);
  });

  it('do nothing when read-only', async () => {
    const wrapper = mountPicker({ modelValue: '2026-12-13', readonly: true });
    await key(startInput(), 'ArrowUp');
    expect(startInput().value).toBe('13.12.2026');
    expect(emitted(wrapper)).toBeUndefined();
  });
});

describe('DatePicker: the calendar popup', () => {
  it('opens a labelled dialog from the calendar button, with focus on the chosen day', async () => {
    const wrapper = mountPicker({ modelValue: '2026-12-20' });
    const button = calendarButton()!;
    expect(button.getAttribute('aria-label')).toBe('Opna dagatal');
    expect(button.getAttribute('aria-haspopup')).toBe('dialog');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    await openCalendar();
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(panel()!.getAttribute('role')).toBe('dialog');
    expect(panel()!.getAttribute('aria-label')).toBe('Veldu dagsetningu');
    expect(panel()!.parentElement).toBe(document.body);
    expect((document.activeElement as HTMLElement).dataset.date).toBe('2026-12-20');
    expect(wrapper.emitted('open')).toHaveLength(1);
  });

  it('applies a picked day at once, closes, and returns focus to the field', async () => {
    const wrapper = mountPicker({ valueFormat: 'iso' });
    await openCalendar();
    day('2026-12-24').click();
    await flushPromises();
    expect(emitted(wrapper)).toEqual(['2026-12-24']);
    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(startInput());
    expect(startInput().value).toBe('24.12.2026');
    expect(wrapper.emitted('close')).toHaveLength(1);
  });

  it('closes once on Escape, consumes the key, and returns focus to the field', async () => {
    const wrapper = mountPicker();
    await openCalendar();
    const event = await key(document.activeElement!, 'Escape');
    expect(event.defaultPrevented).toBe(true);
    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(startInput());
    expect(wrapper.emitted('close')).toHaveLength(1);
    expect(emitted(wrapper)).toBeUndefined();
  });

  it('draws its calendar button as a plain icon: no tile on hover, a focus ring', () => {
    mountPicker();
    const classes = calendarButton()!.className.split(/\s+/);
    expect(classes.filter((c) => c.includes('bg-'))).toEqual([]);
    expect(classes).toContain('eldra:eldra-focus');
  });

  it('opens on Alt+Arrow Down in the field', async () => {
    mountPicker();
    await key(startInput(), 'ArrowDown', { altKey: true });
    await flushPromises();
    expect(panel()).not.toBeNull();
  });

  it('keeps the time of day when a day is picked', async () => {
    const wrapper = mountPicker({ modelValue: '2026-12-13T09:05', time: true });
    await openCalendar();
    day('2026-12-14').click();
    await flushPromises();
    expect(emitted(wrapper)).toBeUndefined();
    panel()!.querySelector<HTMLButtonElement>('[data-part="actions"] button:last-child')!.click();
    await flushPromises();
    expect(emitted(wrapper)).toEqual(['2026-12-14T09:05']);
  });

  it('gives a Date for a Date when a day is picked', async () => {
    const wrapper = mountPicker({ modelValue: new Date(2026, 11, 1) });
    await openCalendar();
    day('2026-12-14').click();
    await flushPromises();
    expect(emitted(wrapper)![0]).toEqual(new Date(2026, 11, 14));
  });

  it('exposes open, close and isOpen', async () => {
    const wrapper = mountPicker();
    await wrapper.vm.open();
    expect(wrapper.vm.isOpen).toBe(true);
    expect((document.activeElement as HTMLElement).dataset.date).toBe('2026-12-13');
    wrapper.vm.close();
    await nextTick();
    expect(panel()).toBeNull();
  });
});

describe('DatePicker: Apply and Cancel', () => {
  const MODES = {
    single: {},
    range: { mode: 'range' },
    dateTime: { time: true },
    time: { mode: 'time' },
  } as const;
  const cases = (Object.keys(MODES) as (keyof typeof MODES)[]).flatMap((mode) =>
    [true, false].flatMap((autoApply) =>
      [false, true].map((inline) => ({
        mode,
        autoApply,
        inline,
        shows: inline ? !autoApply : !autoApply || mode === 'dateTime' || mode === 'time',
      }))
    )
  );

  it.each(cases)(
    '$mode, autoApply $autoApply, inline $inline: the row shows $shows',
    async ({ mode, autoApply, inline, shows }) => {
      mountPicker({ ...MODES[mode], autoApply, inline });
      if (!inline) await openCalendar();
      expect(panel()).not.toBeNull();
      expect(document.querySelector('[data-part="actions"]') !== null).toBe(shows);
    }
  );

  it.each([
    ['Cancel', async () => clickAction('Hætta við')],
    ['Escape', async () => void (await key(document.activeElement!, 'Escape'))],
  ])('%s drops the pick and leaves the value as the panel found it', async (_, leave) => {
    const wrapper = mountPicker({ valueFormat: 'iso', modelValue: '2026-12-13T09:05', time: true });
    await openCalendar();
    day('2026-12-24').click();
    await flushPromises();
    await leave();
    expect(panel()).toBeNull();
    expect(emitted(wrapper)).toBeUndefined();
    expect(startInput().value).toBe('13.12.2026 09:05');
    expect(document.activeElement).toBe(startInput());
    await openCalendar();
    expect(day('2026-12-13').parentElement!.getAttribute('aria-selected')).toBe('true');
  });

  it('holds a pick until Apply', async () => {
    const wrapper = mountPicker({ valueFormat: 'iso', autoApply: false });
    await openCalendar();
    day('2026-12-24').click();
    await flushPromises();
    expect(emitted(wrapper)).toBeUndefined();
    expect(panel()).not.toBeNull();
    const apply = [...panel()!.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === 'Nota'
    )!;
    apply.click();
    await flushPromises();
    expect(emitted(wrapper)).toEqual(['2026-12-24']);
    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(startInput());
  });

  it('drops a pick on Cancel', async () => {
    const wrapper = mountPicker({ valueFormat: 'iso', autoApply: false });
    await openCalendar();
    day('2026-12-24').click();
    await flushPromises();
    const cancel = [...panel()!.querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === 'Hætta við'
    )!;
    cancel.click();
    await flushPromises();
    expect(emitted(wrapper)).toBeUndefined();
    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(startInput());
  });

  it('puts the buttons in the actions part', async () => {
    mountPicker({ autoApply: false });
    await openCalendar();
    expect(
      panel()!.querySelector('[data-part="actions"]')!.querySelectorAll('button')
    ).toHaveLength(2);
  });
});

describe('DatePicker: clearable', () => {
  it('shows a clear button only with a value, which empties it and returns to the field', async () => {
    const empty = mountPicker({ clearable: true });
    expect(clearButton()).toBeNull();
    empty.unmount();
    mounted.length = 0;

    const wrapper = mountPicker({ clearable: true, modelValue: '2026-12-13' });
    expect(clearButton()!.getAttribute('aria-label')).toBe('Hreinsa');
    clearButton()!.click();
    await nextTick();
    expect(emitted(wrapper)).toEqual([null]);
    expect(document.activeElement).toBe(startInput());
  });

  it('shows none when disabled or read-only', () => {
    mountPicker({ clearable: true, modelValue: '2026-12-13', readonly: true });
    expect(clearButton()).toBeNull();
  });
});

describe('DatePicker: a range', () => {
  it('labels the two fields and disables the end until there is a start', async () => {
    mountPicker({ mode: 'range' });
    expect(inputs()).toHaveLength(2);
    const label = (input: HTMLInputElement) =>
      document.querySelector(`label[for="${input.id}"]`)?.textContent?.trim();
    expect(label(startInput())).toBe('Upphafsdagur');
    expect(label(endInput())).toBe('Lokadagur');
    expect(endInput().disabled).toBe(true);
    // The end opens as soon as the start reads as a date, so Tab reaches it.
    await type(startInput(), '10.12.2026');
    expect(endInput().disabled).toBe(false);
  });

  it('emits a partial range as [start, null] and moves to the end on Enter', async () => {
    const wrapper = mountPicker({ mode: 'range', valueFormat: 'iso' });
    await type(startInput(), '10.12.2026');
    await key(startInput(), 'Enter');
    expect(emitted(wrapper)).toEqual([['2026-12-10', null]]);
    expect(document.activeElement).toBe(endInput());
    await type(endInput(), '15.12.2026');
    await blur(endInput());
    expect(emitted(wrapper)!.at(-1)).toEqual(['2026-12-10', '2026-12-15']);
  });

  it('refuses a typed end before the start', async () => {
    const wrapper = mountPicker({ mode: 'range', modelValue: ['2026-12-10', null] });
    await type(endInput(), '09.12.2026');
    await blur(endInput());
    expect(endInput().getAttribute('aria-invalid')).toBe('true');
    expect(emitted(wrapper)).toBeUndefined();
  });

  it('picks a start and then an end in the calendar, then closes', async () => {
    const wrapper = mountPicker({ mode: 'range', valueFormat: 'iso' });
    await openCalendar();
    day('2026-12-10').click();
    await flushPromises();
    expect(emitted(wrapper)).toEqual([['2026-12-10', null]]);
    expect(panel()).not.toBeNull();
    day('2026-12-15').click();
    await flushPromises();
    expect(emitted(wrapper)!.at(-1)).toEqual(['2026-12-10', '2026-12-15']);
    expect(panel()).toBeNull();
    expect(endInput().value).toBe('15.12.2026');
  });

  it('keeps each end as the type it was given', async () => {
    const wrapper = mountPicker({ mode: 'range', modelValue: [new Date(2026, 11, 10), null] });
    await type(endInput(), '15.12.2026');
    await blur(endInput());
    const [start, end] = emitted(wrapper)![0] as [Date, Date];
    expect(start).toEqual(new Date(2026, 11, 10));
    expect(end).toEqual(new Date(2026, 11, 15));
  });

  it('clears both ends', async () => {
    const wrapper = mountPicker({
      mode: 'range',
      clearable: true,
      modelValue: ['2026-12-10', '2026-12-15'],
    });
    clearButton()!.click();
    await nextTick();
    expect(emitted(wrapper)).toEqual([[null, null]]);
  });

  it('is a group named by its label', () => {
    mountPicker({ mode: 'range' });
    const group = document.querySelector('[role="group"]')!;
    expect(group.getAttribute('aria-label')).toBe('Delivery date');
  });
});

describe('DatePicker: inline', () => {
  it('shows the calendar with no popup and no button, and applies a pick', async () => {
    const wrapper = mountPicker({ inline: true, valueFormat: 'iso' });
    await nextTick();
    expect(calendarButton()).toBeNull();
    expect(document.querySelector('[role="grid"]')).not.toBeNull();
    day('2026-12-24').click();
    await flushPromises();
    expect(emitted(wrapper)).toEqual(['2026-12-24']);
    expect(document.querySelector('[role="grid"]')).not.toBeNull();
  });

  it('ignores picks when read-only', async () => {
    const wrapper = mountPicker({ inline: true, readonly: true });
    await nextTick();
    day('2026-12-24').click();
    await flushPromises();
    expect(emitted(wrapper)).toBeUndefined();
  });
});

describe('DatePicker: states', () => {
  it('disables every part', () => {
    mountPicker({ disabled: true, mode: 'range', modelValue: ['2026-12-10', null] });
    expect(inputs().every((input) => input.disabled)).toBe(true);
    expect(calendarButton()!.disabled).toBe(true);
  });

  it('read-only: no calendar button, the value can be selected', () => {
    mountPicker({ readonly: true, modelValue: '2026-12-10' });
    expect(calendarButton()).toBeNull();
    expect(startInput().readOnly).toBe(true);
  });

  it('loading sets aria-busy', () => {
    const wrapper = mountPicker({ loading: true });
    expect(wrapper.element.getAttribute('aria-busy')).toBe('true');
  });

  it('posts the ISO value under name', () => {
    mountPicker({ name: 'delivery', modelValue: new Date(2026, 11, 13) });
    const hidden = document.querySelector<HTMLInputElement>('input[type="hidden"]')!;
    expect(hidden.name).toBe('delivery');
    expect(hidden.value).toBe('2026-12-13');
  });

  it('emits focus once on the way in and blur once on the way out', async () => {
    const wrapper = mountPicker();
    tick();
    startInput().focus();
    await flushPromises();
    calendarButton()!.focus();
    await flushPromises();
    expect(wrapper.emitted('focus')).toHaveLength(1);
    expect(wrapper.emitted('blur')).toBeUndefined();
    calendarButton()!.blur();
    await flushPromises();
    expect(wrapper.emitted('blur')).toHaveLength(1);
  });
});

describe('DatePicker: in a FieldWrapper', () => {
  it('takes its id, description, invalid and required state from the wrapper', () => {
    const wrapper = mountWith(FieldWrapper, {
      props: { label: 'Delivery date', error: 'Choose a date', required: true },
      slots: { default: '<DatePicker locale="is-IS" />' },
      global: { components: { DatePicker } },
    });
    mounted.push(wrapper as unknown as VueWrapper);
    const input = startInput();
    expect(wrapper.find('label').attributes('for')).toBe(input.id);
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.required).toBe(true);
    expect(input.getAttribute('aria-describedby')).toContain(`${input.id}-error`);
    expect(document.querySelectorAll(`[id="${input.id}"]`)).toHaveLength(1);
  });

  it('names a range group after the label, and gives the end an id of its own', () => {
    const wrapper = mountWith(FieldWrapper, {
      props: { label: 'Stay' },
      slots: { default: '<DatePicker locale="is-IS" mode="range" />' },
      global: { components: { DatePicker } },
    });
    mounted.push(wrapper as unknown as VueWrapper);
    const labelId = wrapper.find('label').attributes('id');
    expect(document.querySelector('[role="group"]')!.getAttribute('aria-labelledby')).toBe(labelId);
    expect(endInput().id).not.toBe(startInput().id);
  });
});

describe('DatePicker: accessibility', () => {
  it('is axe clean closed', async () => {
    mountPicker({ modelValue: '2026-12-13', clearable: true });
    expect(await axe(document.body)).toHaveNoViolations();
  });

  it('is axe clean open', async () => {
    mountPicker({ modelValue: '2026-12-13', autoApply: false });
    await openCalendar();
    expect(await axe(document.body)).toHaveNoViolations();
  });

  it('is axe clean as a range', async () => {
    mountPicker({ mode: 'range', modelValue: ['2026-12-10', '2026-12-15'], clearable: true });
    expect(await axe(document.body)).toHaveNoViolations();
    await openCalendar();
    expect(await axe(document.body)).toHaveNoViolations();
  });

  it('is axe clean inline', async () => {
    mountPicker({ inline: true, modelValue: '2026-12-13' });
    expect(await axe(document.body)).toHaveNoViolations();
  });
});

describe('DatePicker: the keyboard way into the panel', () => {
  const activeDay = () => (document.activeElement as HTMLElement | null)?.dataset.date;

  it('Alt+Arrow Down opens a closed panel and moves focus onto the chosen day', async () => {
    mountPicker({ modelValue: '2026-12-18', openOnFocus: false });
    startInput().focus();
    await key(startInput(), 'ArrowDown', { altKey: true });
    expect(panel()).not.toBeNull();
    expect(activeDay()).toBe('2026-12-18');
  });

  it('Alt+Arrow Down moves focus in when focusing the field already opened the panel', async () => {
    mountPicker({ modelValue: '2026-12-18' });
    tick();
    startInput().focus();
    await flushPromises();
    expect(panel()).not.toBeNull();
    expect(document.activeElement).toBe(startInput());
    await key(startInput(), 'ArrowDown', { altKey: true });
    expect(activeDay()).toBe('2026-12-18');
  });

  it('lands on today with no date, and on the first day allowed when today is not', async () => {
    mountPicker({ openOnFocus: false });
    await key(startInput(), 'ArrowDown', { altKey: true });
    expect(activeDay()).toBe('2026-12-13');
    mounted.splice(0).forEach((w) => w.unmount());
    mountPicker({ openOnFocus: false, min: '2027-01-05' });
    await key(startInput(), 'ArrowDown', { altKey: true });
    expect(activeDay()).toBe('2027-01-05');
  });

  it('lands on the hour in time mode', async () => {
    mountPicker({ mode: 'time', modelValue: '09:30', openOnFocus: false });
    await key(startInput(), 'ArrowDown', { altKey: true });
    expect(document.activeElement?.getAttribute('data-time-number')).toBe('hour');
  });

  it('Arrow Down without Alt steps the segment and opens nothing', async () => {
    const wrapper = mountPicker({
      modelValue: '2026-12-18',
      valueFormat: 'iso',
      openOnFocus: false,
    });
    startInput().focus();
    await flushPromises();
    await key(startInput(), 'ArrowDown');
    expect(panel()).toBeNull();
    expect(emitted(wrapper)).toEqual(['2026-12-17']);
  });

  it('Alt+Arrow Up in the panel closes it with focus on the field, dropping a held pick', async () => {
    const wrapper = mountPicker({ modelValue: '2026-12-13T09:05', time: true, openOnFocus: false });
    await key(startInput(), 'ArrowDown', { altKey: true });
    day('2026-12-24').click();
    await flushPromises();
    const event = await key(day('2026-12-24'), 'ArrowUp', { altKey: true });
    expect(event.defaultPrevented).toBe(true);
    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(startInput());
    expect(emitted(wrapper)).toBeUndefined();
  });

  it('describes the way in on every field, in the locale, without showing it', () => {
    mountPicker({ mode: 'range' });
    for (const field of inputs()) {
      const ids = (field.getAttribute('aria-describedby') ?? '').split(/\s+/);
      const hint = ids
        .map((id) => document.getElementById(id))
        .find((el) => el?.dataset.part === 'keyboardHint');
      expect(hint?.textContent?.trim()).toBe('Alt+ör niður til að velja úr dagatalinu.');
      expect(hint!.className).toContain('eldra:sr-only');
    }
  });

  it('says a time is chosen in time mode, in English too', () => {
    const wrapper = mountWith(DatePicker, {
      props: { mode: 'time', locale: 'en-US' },
      attrs: { 'aria-label': 'Time' },
    });
    mounted.push(wrapper as unknown as VueWrapper);
    const ids = (startInput().getAttribute('aria-describedby') ?? '').split(/\s+/);
    const texts = ids.map((id) => document.getElementById(id)?.textContent?.trim());
    expect(texts).toContain('Alt+Down arrow to choose a time.');
  });
});
