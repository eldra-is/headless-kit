import { computed, type ComputedRef } from 'vue';
import { useControllableModel } from '../../composables/useControllableModel';
import {
  compare,
  fromValue,
  timeFromValue,
  toDate,
  toIso,
  type CalendarDate,
  type TimeOfDay,
} from './dateMath';
import type { DateRangeValue, DateValue } from './types';

/** One end of the value as the picker works with it: a calendar date and, in `time` mode, a time. */
export interface PickedDate {
  date: CalendarDate;
  time?: TimeOfDay;
}

type ModelValue = DateValue | DateRangeValue | null | undefined;

const MIDNIGHT: TimeOfDay = { hour: 0, minute: 0 };
/** The day a time-only value is held on; never shown or written. */
export const TIME_ONLY_DAY: CalendarDate = { year: 2000, month: 1, day: 1 };
const pad = (n: number): string => String(n).padStart(2, '0');

/** A time of day, `HH:mm` (seconds ignored) or a `Date`'s own, as `time` mode reads it. */
export function readTime(v: DateValue | null | undefined): PickedDate | null {
  if (v instanceof Date) {
    return Number.isNaN(v.getTime())
      ? null
      : { date: TIME_ONLY_DAY, time: { hour: v.getHours(), minute: v.getMinutes() } };
  }
  const t = typeof v === 'string' ? /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(v.trim()) : null;
  if (!t) return null;
  const time = { hour: Number(t[1]), minute: Number(t[2]) };
  return time.hour > 23 || time.minute > 59 ? null : { date: TIME_ONLY_DAY, time };
}

export const timeText = (time: TimeOfDay): string => `${pad(time.hour)}:${pad(time.minute)}`;

export function readValue(v: DateValue | null | undefined, withTime: boolean): PickedDate | null {
  const date = fromValue(v);
  if (!date) return null;
  return withTime ? { date, time: timeFromValue(v) ?? MIDNIGHT } : { date };
}

/** A picked date in the type `like` has, else in `format`'s. */
export function writeValue(
  picked: PickedDate | null,
  like: DateValue | null | undefined,
  format: 'date' | 'iso',
  withTime: boolean
): DateValue | null {
  if (!picked) return null;
  const time = withTime ? (picked.time ?? MIDNIGHT) : undefined;
  const asString = typeof like === 'string' || (!(like instanceof Date) && format === 'iso');
  return asString ? toIso(picked.date, time) : toDate(picked.date, time);
}

export function samePicked(a: PickedDate | null, b: PickedDate | null): boolean {
  if (!a || !b) return a === b;
  return (
    compare(a.date, b.date) === 0 &&
    a.time?.hour === b.time?.hour &&
    a.time?.minute === b.time?.minute
  );
}

/** The ISO text a hidden form input posts. */
export const isoOf = (picked: PickedDate | null): string =>
  picked ? toIso(picked.date, picked.time) : '';

export interface DatePickerValueProps {
  modelValue?: ModelValue;
  mode: 'single' | 'range' | 'time';
  time: boolean;
  valueFormat: 'date' | 'iso';
}

export interface UseDatePickerValueReturn {
  /** The value's ends: one in `single` mode, two in `range` mode. */
  ends: ComputedRef<(PickedDate | null)[]>;
  /** Write the ends back, in the type the value already has; nothing is emitted for no change. */
  commit(next: (PickedDate | null)[]): void;
}

/**
 * `DatePicker`'s value: a `Date`, an ISO string or a pair of them, read into calendar dates and
 * written back in the type it was given.
 */
export function useDatePickerValue(
  props: DatePickerValueProps,
  emit: (event: 'update:modelValue', value: DateValue | DateRangeValue | null) => void
): UseDatePickerValueReturn {
  const model = useControllableModel<ModelValue>(props, emit as never, () =>
    props.mode === 'range' ? [null, null] : null
  );

  const raw = computed<(DateValue | null)[]>(() => {
    const value = model.value;
    if (props.mode !== 'range') return [Array.isArray(value) ? null : (value ?? null)];
    return Array.isArray(value) ? [value[0] ?? null, value[1] ?? null] : [null, null];
  });

  const ends = computed(() =>
    raw.value.map((v) => (props.mode === 'time' ? readTime(v) : readValue(v, props.time)))
  );

  function commit(next: (PickedDate | null)[]): void {
    if (next.every((end, i) => samePicked(end, ends.value[i] ?? null))) return;
    if (props.mode === 'time') {
      model.value = next[0] ? timeText(next[0].time ?? MIDNIGHT) : null;
      return;
    }
    const values = raw.value;
    const written = next.map((end, i) =>
      writeValue(end, values[i] ?? values.find((v) => v != null), props.valueFormat, props.time)
    );
    model.value =
      props.mode === 'range' ? [written[0] ?? null, written[1] ?? null] : (written[0] ?? null);
  }

  return { ends, commit };
}
