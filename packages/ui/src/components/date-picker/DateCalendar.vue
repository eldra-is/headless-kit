<script setup lang="ts">
import { dateTimeFormat } from '@eldrajs/sdk/format/date';
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { useEldraScope } from '../../composables/useEldraScope';
import { useEldraUiLocale } from '../../composables/useLocale';
import { useMessages } from '../../composables/useMessages';
import { CHEVRON_LEFT_PATHS, CHEVRON_RIGHT_PATHS } from '../../icons/paths';
import { useUiId } from '../../utils/id';
import Button from '../button/Button.vue';
import {
  addDays,
  addMonths,
  compare,
  isWithin,
  monthGrid,
  toIso,
  today,
  type CalendarDate,
} from './dateMath';
import type { DateCalendarProps, CalendarDateRange } from './types';

/**
 * A month grid to pick a date or a range from: the WAI-ARIA date picker grid. One day holds the
 * tab stop; the arrows move it a day or a week, Page Up and Page Down a month (with Shift a year),
 * Home and End to the week's ends, and Enter or Space picks it. It reports picks and never holds
 * the value: `v-model` (single) or `v-model:range` (range) binds it, as `DatePicker` does.
 */

const eldra = useEldraScope();

const props = withDefaults(defineProps<DateCalendarProps>(), {
  modelValue: null,
  range: null,
  mode: 'single',
  months: 1,
  min: null,
  max: null,
  weekStart: 1,
  locale: undefined,
  focusDate: undefined,
  messages: undefined,
  classes: undefined,
});

const emit = defineEmits<{
  /** A day was picked, in `single` mode: `v-model`. */
  'update:modelValue': [date: CalendarDate];
  /** A range's start (the end `null`) or its end was picked, in `range` mode: `v-model:range`. */
  'update:range': [range: CalendarDateRange];
  /** A day was picked, in `single` mode. */
  select: [date: CalendarDate];
  /** A range's start (the end `null`) or its end was picked, in `range` mode. */
  rangeSelect: [range: [CalendarDate, CalendarDate | null]];
  /** Escape was pressed inside the calendar. */
  escape: [];
}>();

const m = useMessages(() => props.messages);
const ambientLocale = useEldraUiLocale();
const locale = computed(() => props.locale ?? ambientLocale.value);
const baseId = useUiId('date-calendar');
const root = ref<HTMLElement | null>(null);

// Built in UTC so the name of a day never depends on the visitor's time zone.
const utc = (d: CalendarDate): number => {
  const date = new Date(0);
  date.setUTCFullYear(d.year, d.month - 1, d.day);
  return date.getTime();
};
const monthIndex = (d: { year: number; month: number }): number => d.year * 12 + d.month - 1;
const same = (a: CalendarDate | null | undefined, b: CalendarDate): boolean =>
  !!a && compare(a, b) === 0;

function clamp(d: CalendarDate): CalendarDate {
  if (props.min && compare(d, props.min) < 0) return props.min;
  if (props.max && compare(d, props.max) > 0) return props.max;
  return d;
}

// Today is the browser's, never the server's: a page rendered on one day is hydrated on another.
const todayDate = ref<CalendarDate | null>(null);
const startDate = props.focusDate ?? props.modelValue ?? props.range?.[0] ?? null;
/** Whether the month to show is known. With no date given it is today's, so not before mount. */
const ready = ref(startDate !== null);
const active = ref<CalendarDate>(clamp(startDate ?? { year: 1970, month: 1, day: 1 }));
/** The first month shown. */
const view = ref({ year: active.value.year, month: active.value.month });

onMounted(() => {
  todayDate.value = today();
  if (ready.value) return;
  active.value = clamp(todayDate.value);
  view.value = { year: active.value.year, month: active.value.month };
  ready.value = true;
});

function ensureVisible(d: CalendarDate): void {
  const first = monthIndex(view.value);
  const at = monthIndex(d);
  const shift = at < first ? at - first : Math.max(0, at - (first + props.months - 1));
  if (shift !== 0) view.value = addMonths({ ...view.value, day: 1 }, shift);
}

function focusActive(): void {
  void nextTick(() =>
    root.value?.querySelector<HTMLElement>(`[data-date="${toIso(active.value)}"]`)?.focus()
  );
}

function setActive(d: CalendarDate, focus = false): void {
  active.value = clamp(d);
  ensureVisible(active.value);
  if (focus) focusActive();
}

watch(
  () => props.focusDate,
  (d) => {
    if (d) setActive(d);
  }
);
watch([() => props.min, () => props.max, () => props.months], () => setActive(active.value));

function shiftView(n: number): void {
  view.value = addMonths({ ...view.value, day: 1 }, n);
  setActive(addMonths(active.value, n));
}

const prevDisabled = computed(() => !!props.min && monthIndex(view.value) <= monthIndex(props.min));
const nextDisabled = computed(
  () => !!props.max && monthIndex(view.value) + props.months - 1 >= monthIndex(props.max)
);

// --- the range being picked ----------------------------------------------------------------------

const picked = ref<CalendarDateRange>(props.range ?? [null, null]);
watch(
  () => props.range,
  (range) => {
    picked.value = range ?? [null, null];
  }
);
/** The start of a range whose end is still to be picked. */
const anchor = computed(() => (picked.value[0] && !picked.value[1] ? picked.value[0] : null));
const hovered = ref<CalendarDate | null>(null);
const keyboardInGrid = ref(false);

const shownRange = computed<CalendarDateRange>(() => {
  if (!anchor.value) return picked.value;
  const end = hovered.value ?? (keyboardInGrid.value ? active.value : null);
  return [anchor.value, end && compare(end, anchor.value) >= 0 ? end : null];
});

function pick(d: CalendarDate): void {
  if (!isWithin(d, props.min, props.max)) return;
  if (props.mode === 'single') {
    emit('update:modelValue', d);
    emit('select', d);
    return;
  }
  const start = anchor.value;
  if (!start || compare(d, start) < 0) {
    picked.value = [d, null];
    emit('update:range', [d, null]);
    emit('rangeSelect', [d, null]);
    return;
  }
  picked.value = [start, d];
  hovered.value = null;
  emit('update:range', [start, d]);
  emit('rangeSelect', [start, d]);
}

function onDayClick(d: CalendarDate): void {
  setActive(d, true);
  pick(d);
}

const todayDisabled = computed(
  () => !todayDate.value || !isWithin(todayDate.value, props.min, props.max)
);

function onToday(): void {
  if (!todayDate.value) return;
  setActive(todayDate.value, true);
  pick(todayDate.value);
}

// --- the keyboard --------------------------------------------------------------------------------

function onGridKeydown(event: KeyboardEvent): void {
  const a = active.value;
  const offset = (new Date(utc(a)).getUTCDay() - props.weekStart + 7) % 7;
  const moves: Record<string, () => CalendarDate> = {
    ArrowLeft: () => addDays(a, -1),
    ArrowRight: () => addDays(a, 1),
    ArrowUp: () => addDays(a, -7),
    ArrowDown: () => addDays(a, 7),
    PageUp: () => addMonths(a, event.shiftKey ? -12 : -1),
    PageDown: () => addMonths(a, event.shiftKey ? 12 : 1),
    Home: () => addDays(a, -offset),
    End: () => addDays(a, 6 - offset),
  };
  if (event.key === 'Enter' || event.key === ' ') {
    // Prevented so the button's own activation does not pick a second time.
    event.preventDefault();
    pick(a);
    return;
  }
  const move = moves[event.key];
  if (!move) return;
  event.preventDefault();
  setActive(move(), true);
}

function onRootKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape') return;
  // Escape on a month or year select dismisses its own list, not the calendar.
  if ((event.target as Element | null)?.tagName === 'SELECT') return;
  emit('escape');
}

// --- names ---------------------------------------------------------------------------------------

const SUNDAY = { year: 2026, month: 12, day: 13 };

const weekdays = computed(() =>
  Array.from({ length: 7 }, (_, i) => {
    const date = utc(addDays(SUNDAY, (props.weekStart + i) % 7));
    const short = dateTimeFormat(locale.value, { weekday: 'short' })
      .formatToParts(date)
      .find((p) => p.type === 'weekday')?.value;
    const long = dateTimeFormat(locale.value, { weekday: 'long' }).format(date);
    return { short: short ?? long, long };
  })
);

const monthNames = computed(() =>
  Array.from({ length: 12 }, (_, i) => {
    const parts = dateTimeFormat(locale.value, { month: 'long' }).formatToParts(
      utc({ year: 2026, month: i + 1, day: 1 })
    );
    return parts.find((p) => p.type === 'month')?.value ?? String(i + 1);
  })
);

const dayLabel = (d: CalendarDate): string =>
  dateTimeFormat(locale.value, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(utc(d));

const monthOptions = computed(() =>
  monthNames.value.map((name, i) => {
    const at = monthIndex({ year: view.value.year, month: i + 1 });
    const disabled =
      (!!props.min && at < monthIndex(props.min)) || (!!props.max && at > monthIndex(props.max));
    return { value: i + 1, name, disabled };
  })
);

const yearOptions = computed(() => {
  const anchorYear = todayDate.value?.year ?? view.value.year;
  const from = props.min?.year ?? Math.min(anchorYear, view.value.year) - 100;
  const to = props.max?.year ?? Math.max(anchorYear, view.value.year) + 20;
  return Array.from({ length: to - from + 1 }, (_, i) => from + i);
});

function onMonthChange(event: Event): void {
  const month = Number((event.target as HTMLSelectElement).value);
  shiftView(month - view.value.month);
}

function onYearChange(event: Event): void {
  const year = Number((event.target as HTMLSelectElement).value);
  shiftView((year - view.value.year) * 12);
}

// --- the grids -----------------------------------------------------------------------------------

interface Cell {
  key: string;
  date: CalendarDate | null;
}

const grids = computed(() =>
  Array.from({ length: props.months }, (_, i) => {
    const { year, month } = addMonths({ ...view.value, day: 1 }, i);
    const weeks = monthGrid(year, month, props.weekStart).map((week) =>
      week.map<Cell>((date) => ({
        key: toIso(date),
        date: date.month === month ? date : null,
      }))
    );
    return {
      key: `${year}-${month}`,
      titleId: `${baseId.value}-title-${i}`,
      title: dateTimeFormat(locale.value, { month: 'long', year: 'numeric' }).format(
        utc({ year, month, day: 1 })
      ),
      weeks,
    };
  })
);

const inRange = (d: CalendarDate, [start, end]: CalendarDateRange): boolean =>
  !!start && !!end && compare(d, start) > 0 && compare(d, end) < 0;

function isSelected(d: CalendarDate): boolean {
  if (props.mode === 'single') return same(props.modelValue, d);
  const [start, end] = picked.value;
  if (start && end) return compare(d, start) >= 0 && compare(d, end) <= 0;
  return same(start, d);
}

function dayState(d: CalendarDate) {
  const disabled = !isWithin(d, props.min, props.max);
  const range = shownRange.value;
  const endpoint =
    props.mode === 'range' ? same(range[0], d) || same(range[1], d) : same(props.modelValue, d);
  return {
    disabled,
    endpoint,
    between: props.mode === 'range' && inRange(d, range),
    today: same(todayDate.value, d),
  };
}

function onDayEnter(d: CalendarDate): void {
  hovered.value = isWithin(d, props.min, props.max) ? d : null;
}

// --- classes -------------------------------------------------------------------------------------

const rootClass = computed(() => [
  'eldra:inline-flex eldra:flex-col eldra:gap-3 eldra:text-text',
  props.classes?.root,
]);
const headerClass = computed(() => [
  'eldra:flex eldra:items-center eldra:justify-between eldra:gap-2',
  props.classes?.header,
]);
const navClass = computed(() => [
  'eldra:inline-flex eldra:size-10 eldra:shrink-0 eldra:items-center eldra:justify-center eldra:rounded-md',
  'eldra:text-text eldra:eldra-focus eldra:cursor-pointer',
  'eldra:hover:bg-[color-mix(in_oklab,var(--eldra-color-text),transparent_94%)]',
  'eldra:disabled:cursor-not-allowed eldra:disabled:text-muted/60 eldra:disabled:hover:bg-transparent',
  props.classes?.nav,
]);
const selectClass = [
  'eldra:control-h-sm eldra:min-w-0 eldra:cursor-pointer eldra:rounded-md eldra:border eldra:border-border',
  'eldra:bg-background eldra:px-2 eldra:text-control-sm eldra:text-text eldra:eldra-focus',
];
const titleClass = computed(() => [
  props.months === 1
    ? 'eldra:sr-only'
    : 'eldra:text-label eldra:text-center eldra:text-text eldra:pb-1',
  props.classes?.title,
]);
const gridClass = computed(() => ['eldra:border-collapse', props.classes?.grid]);
const weekdayClass = computed(() => [
  'eldra:size-10 eldra:text-caption eldra:text-muted eldra:text-center',
  props.classes?.weekday,
]);
const footerClass = computed(() => [
  'eldra:flex eldra:justify-end eldra:border-t eldra:border-border eldra:pt-2',
  props.classes?.footer,
]);

const DAY_BASE =
  'eldra:inline-flex eldra:size-10 eldra:items-center eldra:justify-center eldra:rounded-md eldra:text-body-sm eldra:tabular-nums eldra:eldra-focus';
const DAY_DISABLED = 'eldra:text-muted/60 eldra:cursor-not-allowed';
const DAY_ENDPOINT =
  'eldra:bg-primary eldra:text-primary-contrast eldra:font-semibold eldra:cursor-pointer';
const DAY_BETWEEN =
  'eldra:bg-[color-mix(in_oklab,var(--eldra-color-primary),transparent_88%)] eldra:text-text eldra:cursor-pointer';
const DAY_PLAIN =
  'eldra:text-text eldra:cursor-pointer eldra:hover:bg-[color-mix(in_oklab,var(--eldra-color-text),transparent_94%)]';

function dayClass(d: CalendarDate) {
  const state = dayState(d);
  const fill = state.disabled
    ? DAY_DISABLED
    : state.endpoint
      ? DAY_ENDPOINT
      : state.between
        ? DAY_BETWEEN
        : DAY_PLAIN;
  return [DAY_BASE, fill, state.today && 'eldra:border eldra:border-current', props.classes?.day];
}

defineExpose({ focusActive });
</script>

<template>
  <div
    ref="root"
    data-eldra-ui
    :data-eldra-scope="eldra.scope"
    data-part="root"
    :class="rootClass"
    @keydown="onRootKeydown"
  >
    <div data-part="header" :class="headerClass">
      <button
        type="button"
        data-part="nav"
        :class="navClass"
        :aria-label="m.datePickerPreviousMonth"
        :disabled="!ready || prevDisabled"
        @click="shiftView(-1)"
      >
        <svg
          class="eldra:size-4 eldra:shrink-0"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.75"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
          focusable="false"
        >
          <path v-for="d in CHEVRON_LEFT_PATHS" :key="d" :d="d" />
        </svg>
      </button>
      <div class="eldra:flex eldra:min-w-0 eldra:items-center eldra:gap-2">
        <template v-if="ready">
          <select
            data-part="month"
            :class="selectClass"
            :aria-label="m.datePickerChooseMonth"
            :value="String(view.month)"
            @change="onMonthChange"
          >
            <option
              v-for="option in monthOptions"
              :key="option.value"
              :value="String(option.value)"
              :disabled="option.disabled"
            >
              {{ option.name }}
            </option>
          </select>
          <select
            data-part="year"
            :class="selectClass"
            :aria-label="m.datePickerChooseYear"
            :value="String(view.year)"
            @change="onYearChange"
          >
            <option v-for="year in yearOptions" :key="year" :value="String(year)">
              {{ year }}
            </option>
          </select>
        </template>
      </div>
      <button
        type="button"
        data-part="nav"
        :class="navClass"
        :aria-label="m.datePickerNextMonth"
        :disabled="!ready || nextDisabled"
        @click="shiftView(1)"
      >
        <svg
          class="eldra:size-4 eldra:shrink-0"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="1.75"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
          focusable="false"
        >
          <path v-for="d in CHEVRON_RIGHT_PATHS" :key="d" :d="d" />
        </svg>
      </button>
    </div>

    <div
      class="eldra:flex eldra:flex-wrap eldra:gap-6"
      @keydown="onGridKeydown"
      @focusin="keyboardInGrid = true"
      @focusout="keyboardInGrid = false"
      @mouseleave="hovered = null"
    >
      <template v-if="!ready">
        <div
          v-for="i in months"
          :key="i"
          data-part="placeholder"
          class="eldra:flex eldra:flex-col"
          aria-hidden="true"
        >
          <div :class="titleClass">&nbsp;</div>
          <table :class="gridClass">
            <thead>
              <tr>
                <th v-for="weekday in weekdays" :key="weekday.long" :class="weekdayClass">
                  {{ weekday.short }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="w in 5" :key="w">
                <td v-for="c in 7" :key="c" class="eldra:p-0">
                  <span class="eldra:inline-flex eldra:size-10" />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
      <div v-for="grid in grids" v-else :key="grid.key" class="eldra:flex eldra:flex-col">
        <div :id="grid.titleId" data-part="title" :class="titleClass">{{ grid.title }}</div>
        <table role="grid" :aria-labelledby="grid.titleId" data-part="grid" :class="gridClass">
          <thead>
            <tr>
              <th
                v-for="weekday in weekdays"
                :key="weekday.long"
                scope="col"
                :abbr="weekday.long"
                data-part="weekday"
                :class="weekdayClass"
              >
                {{ weekday.short }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(week, w) in grid.weeks" :key="w">
              <td
                v-for="cell in week"
                :key="cell.key"
                role="gridcell"
                class="eldra:p-0 eldra:text-center"
                :aria-selected="cell.date ? (isSelected(cell.date) ? 'true' : 'false') : undefined"
              >
                <button
                  v-if="cell.date"
                  type="button"
                  data-part="day"
                  :data-date="cell.key"
                  :data-in-range="dayState(cell.date).between ? '' : undefined"
                  :class="dayClass(cell.date)"
                  :tabindex="same(active, cell.date) ? 0 : -1"
                  :aria-label="dayLabel(cell.date)"
                  :aria-current="dayState(cell.date).today ? 'date' : undefined"
                  :aria-disabled="dayState(cell.date).disabled ? 'true' : undefined"
                  @click="!dayState(cell.date).disabled && onDayClick(cell.date)"
                  @mouseenter="onDayEnter(cell.date)"
                >
                  {{ cell.date.day }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div data-part="footer" :class="footerClass">
      <Button variant="ghost" size="sm" type="button" :disabled="todayDisabled" @click="onToday">
        {{ m.datePickerToday }}
      </Button>
    </div>
  </div>
</template>
