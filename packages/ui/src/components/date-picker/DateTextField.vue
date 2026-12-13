<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import Input from '../input/Input.vue';
import { compare, isWithin, today, type CalendarDate, type TimeOfDay } from './dateMath';
import {
  dateOrder,
  formatText,
  parseText,
  segmentAt,
  stepSegment,
  type TextSegment,
} from './dateText';
import type { DatePickerInvalidReason } from './types';
import { isoOf, type PickedDate } from './useDatePickerValue';

/**
 * One typed date of a `DatePicker`: the package's `Input`, written and read in the locale's order.
 * The text is read when the field is left or Enter is pressed, never on every keystroke, so a
 * half-typed year never becomes a value; text that is not a date, or is outside `min`/`max`, marks
 * the field invalid and changes nothing. Arrow Up and Down step the segment under the caret.
 */

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    value: PickedDate | null;
    locale: string;
    time: boolean;
    min: CalendarDate | null;
    max: CalendarDate | null;
    id: string;
    size: 'sm' | 'md' | 'lg';
    invalid: boolean;
    required: boolean;
    disabled: boolean;
    readonly: boolean;
    describedBy?: string;
    controlClass?: string;
  }>(),
  { describedBy: undefined, controlClass: undefined }
);

const emit = defineEmits<{
  /** A date was typed (or the field emptied, `null`); the parent ignores one that changes nothing. */
  commit: [value: PickedDate | null];
  /** Whether the text in the field reads as a date right now. */
  draft: [parses: boolean];
  /** The typed text became unreadable (or out of bounds), or readable again. */
  unreadable: [value: boolean];
  /** Enter, after a successful read. */
  enter: [event: KeyboardEvent];
  /** Alt+Arrow Down. */
  openCalendar: [];
}>();

const MIDNIGHT: TimeOfDay = { hour: 0, minute: 0 };
const input = ref<InstanceType<typeof Input> | null>(null);

const format = (picked: PickedDate | null): string =>
  formatText(
    picked?.date ?? null,
    props.locale,
    props.time ? (picked?.time ?? MIDNIGHT) : undefined
  );

const text = ref(format(props.value));
const typedInvalid = ref(false);
const reason = ref<DatePickerInvalidReason | null>(null);
function setTypedInvalid(next: false | DatePickerInvalidReason): void {
  reason.value = next || null;
  if (typedInvalid.value === (next !== false)) return;
  typedInvalid.value = next !== false;
  emit('unreadable', next !== false);
}
const focused = ref(false);

watch(
  () => `${isoOf(props.value)}|${props.locale}|${props.time}`,
  () => {
    text.value = format(props.value);
    setTypedInvalid(false);
  }
);
/** Puts the value's own text back, dropping whatever was typed and the invalid mark with it. */
function sync(): void {
  text.value = format(props.value);
  setTypedInvalid(false);
}
/** A parent write: drops unreadable text, but never from the field being typed in. */
function syncUnreadable(): void {
  if (typedInvalid.value && !focused.value) sync();
}
watch(text, (next) => emit('draft', parseText(next, props.locale) !== null), { immediate: true });

function read(current: string): PickedDate | null | undefined {
  const parsed = parseText(current, props.locale);
  if (!parsed) return undefined;
  if (!props.time) return { date: parsed.date };
  return { date: parsed.date, time: parsed.time ?? props.value?.time ?? MIDNIGHT };
}

/** Reads the text into a value. `false` when it is not a date or is out of bounds. */
function commit(): boolean {
  if (props.readonly || props.disabled) return true;
  const current = text.value.trim();
  if (current === '') {
    setTypedInvalid(false);
    emit('commit', null);
    return true;
  }
  const next = read(current);
  if (!next || !isWithin(next.date, props.min, props.max)) {
    setTypedInvalid(next ? 'outOfRange' : 'notADate');
    return false;
  }
  setTypedInvalid(false);
  text.value = format(next);
  emit('commit', next);
  return true;
}

function withinBounds(d: CalendarDate): CalendarDate {
  if (props.min && compare(d, props.min) < 0) return props.min;
  if (props.max && compare(d, props.max) > 0) return props.max;
  return d;
}

function step(picked: PickedDate, segment: TextSegment, delta: number): PickedDate {
  const time = picked.time ?? MIDNIGHT;
  if (segment === 'hour')
    return { ...picked, time: { ...time, hour: (time.hour + delta + 24) % 24 } };
  if (segment === 'minute') {
    return { ...picked, time: { ...time, minute: (time.minute + delta + 60) % 60 } };
  }
  return { ...picked, date: stepSegment(picked.date, segment, delta) };
}

/** Selects the digits of `segment`, so the next arrow steps the same one. */
function selectSegment(element: HTMLInputElement, segment: TextSegment): void {
  const order: TextSegment[] = [...dateOrder(props.locale), 'hour', 'minute'];
  const run = [...element.value.matchAll(/\d+/g)][order.indexOf(segment)];
  if (run) element.setSelectionRange(run.index, run.index + run[0].length);
}

function onArrow(event: KeyboardEvent, delta: number): void {
  event.preventDefault();
  if (props.readonly || props.disabled) return;
  const element = event.target as HTMLInputElement;
  const current = text.value.trim();
  const first = dateOrder(props.locale)[0]!;
  let segment: TextSegment = first;
  let next: PickedDate;
  if (current === '') {
    next = { date: withinBounds(today()), time: props.time ? MIDNIGHT : undefined };
  } else {
    const picked = read(current);
    if (!picked) return;
    segment = segmentAt(current, element.selectionStart ?? 0, props.locale) ?? first;
    if (!props.time && (segment === 'hour' || segment === 'minute')) return;
    next = step(picked, segment, delta);
  }
  text.value = format({ ...next, date: withinBounds(next.date) });
  commit();
  void nextTick(() => selectSegment(element, segment));
}

function onKeydown(event: KeyboardEvent): void {
  if (event.ctrlKey || event.metaKey) return;
  if (event.key === 'ArrowDown' && event.altKey) {
    event.preventDefault();
    emit('openCalendar');
    return;
  }
  if (event.altKey) return;
  if (event.key === 'ArrowUp') onArrow(event, 1);
  else if (event.key === 'ArrowDown') onArrow(event, -1);
  else if (event.key === 'Enter' && commit()) emit('enter', event);
}

const classes = computed(() => ({ control: props.controlClass }));

defineExpose({ focus: () => input.value?.focus(), commit, sync, syncUnreadable, reason });
</script>

<template>
  <Input
    ref="input"
    v-bind="$attrs"
    v-model="text"
    :id="id"
    type="text"
    autocomplete="off"
    :size="size"
    :invalid="invalid || typedInvalid"
    :required="required"
    :disabled="disabled"
    :readonly="readonly"
    :described-by="describedBy"
    :clearable="false"
    :classes="classes"
    @keydown="onKeydown"
    @focus="focused = true"
    @blur="
      focused = false;
      commit();
    "
  >
    <template v-if="$slots.suffix" #suffix><slot name="suffix" /></template>
  </Input>
</template>
