<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import Input from '../input/Input.vue';
import { compare, isWithin, today, type CalendarDate, type TimeOfDay } from './dateMath';
import {
  fieldLayout,
  formatText,
  needsNoSecondDigit,
  parseText,
  readSegments,
  segmentAt,
  segmentIndexAt,
  stepSegment,
  writeSegments,
  type FieldKind,
  type SegmentLetters,
  type TextSegment,
} from './dateText';
import type { DatePickerInvalidReason } from './types';
import { isoOf, TIME_ONLY_DAY, type PickedDate } from './useDatePickerValue';

/**
 * One typed date (or date and time, or time) of a `DatePicker`: the package's `Input`, split into
 * segments in the locale's order. Focus selects a segment; Left and Right move between them, Up and
 * Down step the one selected, digits fill it and move on, Backspace empties it. Text pasted or
 * filled in by the browser is read whole. A value is written once every segment is filled, or when
 * the field is left or Enter is pressed; text that is not a date, or is outside `min`/`max`, marks
 * the field invalid and changes nothing.
 */

defineOptions({ inheritAttrs: false });

const props = withDefaults(
  defineProps<{
    value: PickedDate | null;
    locale: string;
    kind: FieldKind;
    letters: SegmentLetters;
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
  /** The last segment was typed and the whole value read: the next field may take focus. */
  filled: [];
  /** Alt+Arrow Down. */
  openCalendar: [];
}>();

const MIDNIGHT: TimeOfDay = { hour: 0, minute: 0 };
const input = ref<InstanceType<typeof Input> | null>(null);
const element = (): HTMLInputElement | null =>
  (input.value?.control as HTMLInputElement | null | undefined) ?? null;

const layout = computed(() => fieldLayout(props.locale, props.kind, props.letters));
const widthOf = (i: number): number => {
  const segment = layout.value.segments[i]!;
  return segment.end - segment.start;
};
const pad = (n: number): string => String(n).padStart(2, '0');

function format(picked: PickedDate | null): string {
  if (!picked) return '';
  if (props.kind === 'time') {
    const time = picked.time ?? MIDNIGHT;
    return `${pad(time.hour)}:${pad(time.minute)}`;
  }
  return formatText(
    picked.date,
    props.locale,
    props.kind === 'datetime' ? (picked.time ?? MIDNIGHT) : undefined
  );
}

const focused = ref(false);
/** The segment selected, and whether the next digit replaces it rather than adding to it. */
const active = ref(-1);
let fresh = true;

const text = ref(format(props.value));
const typedInvalid = ref(false);
const reason = ref<DatePickerInvalidReason | null>(null);
function setTypedInvalid(next: false | DatePickerInvalidReason): void {
  reason.value = next || null;
  if (typedInvalid.value === (next !== false)) return;
  typedInvalid.value = next !== false;
  emit('unreadable', next !== false);
}

const valueText = (): string =>
  focused.value && !props.value && editable() ? layout.value.template : format(props.value);

watch(
  () => `${isoOf(props.value)}|${props.locale}|${props.kind}`,
  () => {
    text.value = valueText();
    setTypedInvalid(false);
    if (focused.value && active.value !== -1) select(active.value);
  }
);
/** Puts the value's own text back, dropping whatever was typed and the invalid mark with it. */
function sync(): void {
  text.value = valueText();
  setTypedInvalid(false);
}
/** A parent write: drops unreadable text, but never from the field being typed in. */
function syncUnreadable(): void {
  if (typedInvalid.value && !focused.value) sync();
}

function readTime(current: string): PickedDate | undefined {
  const t = /^(\d{1,2}):(\d{2})$/.exec(current);
  if (!t) return undefined;
  const time = { hour: Number(t[1]), minute: Number(t[2]) };
  if (time.hour > 23 || time.minute > 59) return undefined;
  return { date: props.value?.date ?? TIME_ONLY_DAY, time };
}

function read(current: string): PickedDate | undefined {
  if (props.kind === 'time') return readTime(current);
  const parsed = parseText(current, props.locale);
  if (!parsed) return undefined;
  if (props.kind === 'date') return { date: parsed.date };
  return { date: parsed.date, time: parsed.time ?? props.value?.time ?? MIDNIGHT };
}

watch(text, (next) => emit('draft', read(next.trim()) !== undefined), { immediate: true });

const editable = (): boolean => !props.readonly && !props.disabled;
const blank = (current: string): boolean => current === '' || current === layout.value.template;

/** Reads the text into a value. `false` when it is not a date or is out of bounds. */
function commit(): boolean {
  if (!editable()) return true;
  const current = text.value.trim();
  if (blank(current)) {
    setTypedInvalid(false);
    emit('commit', null);
    return true;
  }
  const next = read(current);
  if (!next || (props.kind !== 'time' && !isWithin(next.date, props.min, props.max))) {
    setTypedInvalid(next ? 'outOfRange' : 'notADate');
    return false;
  }
  setTypedInvalid(false);
  text.value = format(next);
  emit('commit', next);
  return true;
}

// --- segments ------------------------------------------------------------------------------------

/** The digits per segment for the text in the field: typed ones, or the date it reads as. */
function digitsNow(): string[] {
  const own = readSegments(text.value, layout.value);
  if (own) return own;
  const picked = read(text.value.trim());
  const filled = picked ? readSegments(format(picked), layout.value) : null;
  return filled ?? layout.value.segments.map(() => '');
}

/**
 * A segment selected and waiting for the next tick to be drawn. One chosen on focus yields to a
 * caret moved before then (`from`, the selection it found); one chosen by an edit never does.
 */
let pending: { from: string | null } | null = null;
const selectionOf = (el: HTMLInputElement | null): string =>
  `${el?.selectionStart ?? ''}:${el?.selectionEnd ?? ''}`;

function select(index: number, yieldToCaret = false): void {
  const segment = layout.value.segments[index];
  if (!segment) return;
  active.value = index;
  const el = element();
  const mine = { from: yieldToCaret ? selectionOf(el) : null };
  pending = mine;
  void nextTick(() => {
    if (pending !== mine) return;
    pending = null;
    if (!el || document.activeElement !== el) return;
    if (mine.from !== null && selectionOf(el) !== mine.from) return;
    el.setSelectionRange(segment.start, segment.end);
  });
}

function firstIncomplete(digits: string[]): number {
  const index = layout.value.segments.findIndex((_, i) => (digits[i] ?? '').length < widthOf(i));
  return index === -1 ? 0 : index;
}

/** An empty field just filled with its letters on focus: the click that focused it lands nowhere. */
let filledOnFocus = false;
/**
 * Focus is arriving from a press on the field. The browser places the caret after the `focus`
 * event, so a segment chosen there was chosen against the old caret and won over the click: the
 * segment under the pointer is the mouseup's to select.
 */
let pressing = false;

function onPointerDown(): void {
  pressing = document.activeElement !== element();
}

function onFocus(): void {
  focused.value = true;
  const byPointer = pressing;
  pressing = false;
  if (!editable()) return;
  filledOnFocus = text.value === '';
  if (filledOnFocus) text.value = layout.value.template;
  if (!readSegments(text.value, layout.value)) return;
  fresh = true;
  if (!byPointer) select(firstIncomplete(digitsNow()), !filledOnFocus);
}

function onBlur(): void {
  focused.value = false;
  active.value = -1;
  if (text.value === layout.value.template) text.value = '';
  commit();
}

function onPointerUp(event: MouseEvent): void {
  const filled = filledOnFocus;
  filledOnFocus = false;
  if (!editable() || !readSegments(text.value, layout.value)) return;
  fresh = true;
  // The letters just written moved the caret to their end; every segment is empty, so the first.
  if (filled) select(firstIncomplete(digitsNow()));
  else select(segmentIndexAt(layout.value, (event.target as HTMLInputElement).selectionStart ?? 0));
}

/** The segment being edited: the one just selected, else the one the caret was moved into. */
function activeIndex(el: HTMLInputElement): number {
  if (pending && (pending.from === null || selectionOf(el) === pending.from)) return active.value;
  pending = null;
  const at = segmentIndexAt(layout.value, el.selectionStart ?? 0);
  if (at !== active.value) {
    active.value = at;
    fresh = true;
  }
  return at;
}

function write(digits: string[], index: number): void {
  text.value = writeSegments(digits, layout.value);
  select(index);
}

function typeDigit(digit: string, el: HTMLInputElement): void {
  const digits = digitsNow();
  const index = activeIndex(el);
  const segment = layout.value.segments[index]!;
  const width = widthOf(index);
  let typed = fresh || digits[index]!.length >= width ? digit : digits[index] + digit;
  if (typed.length === 1 && needsNoSecondDigit(segment.key, Number(digit))) typed = `0${digit}`;
  digits[index] = typed;
  const full = typed.length === width;
  const last = index === layout.value.segments.length - 1;
  fresh = full;
  write(digits, full && !last ? index + 1 : index);
  if (full && digits.every((d, i) => d.length === widthOf(i)) && commit() && last) {
    emit('filled');
  }
}

function typeSeparator(el: HTMLInputElement): void {
  const digits = digitsNow();
  const index = activeIndex(el);
  const typed = digits[index]!;
  if (typed === '' || index === layout.value.segments.length - 1) return;
  if (typed.length === 1 && widthOf(index) === 2) digits[index] = `0${typed}`;
  fresh = true;
  write(digits, index + 1);
}

function erase(el: HTMLInputElement): void {
  const digits = digitsNow();
  const index = activeIndex(el);
  fresh = true;
  if (digits[index] === '' && index > 0) {
    write(digits, index - 1);
    return;
  }
  digits[index] = '';
  write(digits, index);
}

function onBeforeInput(event: InputEvent): void {
  if (!editable()) return;
  const el = event.target as HTMLInputElement;
  if (event.inputType.startsWith('delete')) {
    event.preventDefault();
    erase(el);
    return;
  }
  if (event.inputType !== 'insertText' || event.data == null) return;
  event.preventDefault();
  for (const char of event.data) {
    if (/\d/.test(char)) typeDigit(char, el);
    else if (/[./\-:\s,]/.test(char)) typeSeparator(el);
  }
}

function onPaste(event: ClipboardEvent): void {
  if (!editable()) return;
  const pasted = event.clipboardData?.getData('text')?.trim();
  if (!pasted) return;
  event.preventDefault();
  const picked = read(pasted);
  text.value = picked ? format(picked) : pasted;
  active.value = -1;
  commit();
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

function onArrow(event: KeyboardEvent, delta: number): void {
  event.preventDefault();
  if (!editable()) return;
  const el = event.target as HTMLInputElement;
  const current = text.value.trim();
  let index = activeIndex(el);
  let next: PickedDate;
  if (blank(current)) {
    next = {
      date: props.kind === 'time' ? TIME_ONLY_DAY : withinBounds(today()),
      time: props.kind === 'date' ? undefined : MIDNIGHT,
    };
  } else {
    const picked = read(current) ?? props.value;
    if (!picked) return;
    if (!readSegments(text.value, layout.value)) {
      const key = segmentAt(current, el.selectionStart ?? 0, props.locale);
      const found = layout.value.segments.findIndex((s) => s.key === key);
      if (found !== -1) index = found;
    }
    const segment = layout.value.segments[index]?.key;
    if (!segment) return;
    next = step(picked, segment, delta);
  }
  if (props.kind !== 'time') next = { ...next, date: withinBounds(next.date) };
  text.value = format(next);
  commit();
  fresh = true;
  select(index);
}

function onKeydown(event: KeyboardEvent): void {
  if (event.ctrlKey || event.metaKey) return;
  if (event.key === 'ArrowDown' && event.altKey) {
    event.preventDefault();
    emit('openCalendar');
    return;
  }
  if (event.altKey) return;
  const el = event.target as HTMLInputElement;
  const count = layout.value.segments.length;
  const segmented = editable() && readSegments(text.value, layout.value) !== null;
  if (event.key === 'ArrowUp') onArrow(event, 1);
  else if (event.key === 'ArrowDown') onArrow(event, -1);
  else if ((event.key === 'ArrowLeft' || event.key === 'ArrowRight') && segmented) {
    event.preventDefault();
    fresh = true;
    const move = event.key === 'ArrowLeft' ? -1 : 1;
    select(Math.min(count - 1, Math.max(0, activeIndex(el) + move)));
  } else if ((event.key === 'Home' || event.key === 'End') && segmented) {
    event.preventDefault();
    fresh = true;
    select(event.key === 'Home' ? 0 : count - 1);
  } else if ((event.key === 'Backspace' || event.key === 'Delete') && segmented) {
    event.preventDefault();
    erase(el);
  } else if (event.key === 'Enter' && commit()) emit('enter', event);
}

const classes = computed(() => ({
  control: props.controlClass ? `eldra:tabular-nums ${props.controlClass}` : 'eldra:tabular-nums',
}));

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
    inputmode="numeric"
    spellcheck="false"
    :placeholder="layout.template"
    :size="size"
    :invalid="invalid || typedInvalid"
    :required="required"
    :disabled="disabled"
    :readonly="readonly"
    :described-by="describedBy"
    :clearable="false"
    :classes="classes"
    @keydown="onKeydown"
    @beforeinput="onBeforeInput"
    @paste="onPaste"
    @input="active = -1"
    @mousedown="onPointerDown"
    @mouseup="onPointerUp"
    @focus="onFocus"
    @blur="onBlur"
  >
    <template v-if="$slots.prefix" #prefix><slot name="prefix" /></template>
    <template v-if="$slots.suffix" #suffix><slot name="suffix" /></template>
  </Input>
</template>
