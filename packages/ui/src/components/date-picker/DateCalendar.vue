<script setup lang="ts">
import { dateTimeFormat } from '@eldrajs/sdk/format/date';
import { computed, inject, nextTick, onMounted, ref, watch } from 'vue';
import { useEldraScope } from '../../composables/useEldraScope';
import { useEldraUiLocale } from '../../composables/useLocale';
import { useMessages } from '../../composables/useMessages';
import { CALENDAR_UP_PATHS, CHEVRON_LEFT_PATHS, CHEVRON_RIGHT_PATHS } from '../../icons/paths';
import { useUiId } from '../../utils/id';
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
import { CALENDAR_HOST } from './host';
import PickerGrid, { type PickerGridItem } from './PickerGrid.vue';
import PickerIcon from './PickerIcon.vue';
import type { DateCalendarProps, CalendarDateRange } from './types';

/**
 * A month grid to pick a date or a range from: the WAI-ARIA date picker grid. One day holds the
 * tab stop; the arrows move it a day or a week, Page Up and Page Down a month (with Shift a year),
 * Home and End to the week's ends, and Enter or Space picks it. The month and the year over the
 * grid are buttons that lay a month grid or a year grid over it. It reports picks and never holds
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
  /** Escape was pressed inside the calendar, with no month or year grid open. */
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
  emit('escape');
}

// --- names ---------------------------------------------------------------------------------------

const SUNDAY = { year: 2026, month: 12, day: 13 };
const capitalise = (text: string): string =>
  text.charAt(0).toLocaleUpperCase(locale.value) + text.slice(1);

const weekdays = computed(() =>
  Array.from({ length: 7 }, (_, i) => {
    const date = utc(addDays(SUNDAY, (props.weekStart + i) % 7));
    const short =
      dateTimeFormat(locale.value, { weekday: 'short' })
        .formatToParts(date)
        .find((p) => p.type === 'weekday')?.value ?? '';
    const long = dateTimeFormat(locale.value, { weekday: 'long' }).format(date);
    return { short: capitalise(short.replace(/\.$/, '').slice(0, 2)), long };
  })
);

const monthName = (month: number, style: 'short' | 'long'): string => {
  const parts = dateTimeFormat(locale.value, { month: style }).formatToParts(
    utc({ year: 2026, month, day: 1 })
  );
  return (parts.find((p) => p.type === 'month')?.value ?? String(month)).replace(/\.$/, '');
};

const dayLabel = (d: CalendarDate): string =>
  dateTimeFormat(locale.value, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(utc(d));

// --- the month and year grids --------------------------------------------------------------------

type Overlay = { kind: 'month' | 'year'; grid: number };
const overlay = ref<Overlay | null>(null);
const host = inject(CALENDAR_HOST, null);
watch(overlay, (open) => {
  if (host) host.gridOpen.value = open !== null;
});

const gridMonth = (i: number) => addMonths({ ...view.value, day: 1 }, i);

const overlayItems = computed<PickerGridItem[]>(() => {
  const open = overlay.value;
  if (!open) return [];
  const { year } = gridMonth(open.grid);
  if (open.kind === 'month') {
    return Array.from({ length: 12 }, (_, i) => {
      const at = monthIndex({ year, month: i + 1 });
      return {
        value: i + 1,
        label: monthName(i + 1, 'short'),
        name: `${monthName(i + 1, 'long')} ${year}`,
        disabled:
          (!!props.min && at < monthIndex(props.min)) ||
          (!!props.max && at > monthIndex(props.max)),
      };
    });
  }
  const anchorYear = todayDate.value?.year ?? year;
  const from = props.min?.year ?? Math.min(anchorYear, year) - 100;
  const to = props.max?.year ?? Math.max(anchorYear, year) + 50;
  return Array.from({ length: to - from + 1 }, (_, i) => ({
    value: from + i,
    label: String(from + i),
  }));
});

const overlaySelected = computed(() => {
  const open = overlay.value;
  if (!open) return null;
  const shown = gridMonth(open.grid);
  return open.kind === 'month' ? shown.month : shown.year;
});

function openOverlay(kind: Overlay['kind'], grid: number): void {
  overlay.value = { kind, grid };
}

function closeOverlay(): void {
  const open = overlay.value;
  overlay.value = null;
  if (!open) return;
  void nextTick(() =>
    root.value?.querySelector<HTMLElement>(`[data-title="${open.kind}-${open.grid}"]`)?.focus()
  );
}

function onOverlayPick(value: number): void {
  const open = overlay.value;
  if (!open) return;
  const shown = gridMonth(open.grid);
  const target =
    open.kind === 'month'
      ? { year: shown.year, month: value }
      : { year: value, month: shown.month };
  shiftView(monthIndex(target) - monthIndex(shown));
  closeOverlay();
}

// --- the grids -----------------------------------------------------------------------------------

interface Cell {
  key: string;
  date: CalendarDate;
  inMonth: boolean;
}

const grids = computed(() =>
  Array.from({ length: props.months }, (_, i) => {
    const { year, month } = gridMonth(i);
    const weeks = monthGrid(year, month, props.weekStart)
      .filter((week) => week.some((date) => date.month === month))
      .map((week) =>
        week.map<Cell>((date) => ({ key: toIso(date), date, inMonth: date.month === month }))
      );
    return {
      key: `${year}-${month}`,
      index: i,
      titleId: `${baseId.value}-title-${i}`,
      title: dateTimeFormat(locale.value, { month: 'long', year: 'numeric' }).format(
        utc({ year, month, day: 1 })
      ),
      monthShort: monthName(month, 'short'),
      year,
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

/** The months in view, said politely when they change (4.1.3); empty until then, and on the server. */
const announcement = ref('');
watch(
  () => grids.value.map((grid) => grid.title).join(', '),
  (titles, before) => {
    if (before) announcement.value = titles;
  }
);

function dayState(d: CalendarDate) {
  const disabled = !isWithin(d, props.min, props.max);
  const range = shownRange.value;
  const isRange = props.mode === 'range';
  const start = isRange && same(range[0], d);
  const end = isRange && same(range[1], d);
  const span = isRange && !!range[0] && !!range[1] && compare(range[0], range[1]) !== 0;
  return {
    disabled,
    endpoint: isRange ? start || end : same(props.modelValue, d),
    start: start && span,
    end: end && span,
    between: isRange && inRange(d, range),
    today: same(todayDate.value, d),
  };
}

function onDayEnter(d: CalendarDate): void {
  hovered.value = isWithin(d, props.min, props.max) ? d : null;
}

// --- classes -------------------------------------------------------------------------------------

const rootClass = computed(() => [
  'eldra:relative eldra:inline-flex eldra:flex-col eldra:text-text',
  props.classes?.root,
]);
const headerClass = computed(() => [
  'eldra:flex eldra:items-center eldra:gap-2 eldra:pb-4',
  props.classes?.header,
]);
const navClass = computed(() => [
  'eldra:inline-flex eldra:size-9 eldra:shrink-0 eldra:items-center eldra:justify-center eldra:rounded-md',
  'eldra:border eldra:border-border-strong eldra:text-muted eldra:eldra-focus',
  'eldra:enabled:cursor-pointer eldra:enabled:hover:bg-surface eldra:enabled:hover:text-text',
  'eldra:disabled:cursor-not-allowed eldra:disabled:opacity-50',
  props.classes?.nav,
]);
const titleClass = computed(() => [
  'eldra:flex eldra:min-w-0 eldra:flex-1 eldra:items-center eldra:justify-evenly eldra:gap-4',
  props.classes?.title,
]);
const TITLE_BUTTON =
  'eldra:inline-flex eldra:h-9 eldra:min-w-0 eldra:items-center eldra:justify-center eldra:rounded-md eldra:px-3 eldra:text-body eldra:text-text eldra:eldra-focus eldra:enabled:cursor-pointer eldra:enabled:hover:bg-surface';
const gridClass = computed(() => [
  'eldra:w-full eldra:border-separate eldra:border-spacing-x-0 eldra:border-spacing-y-1.25',
  props.classes?.grid,
]);
const weekdayClass = computed(() => [
  'eldra:h-10 eldra:p-0 eldra:text-body eldra:font-bold eldra:text-muted eldra:text-center',
  props.classes?.weekday,
]);

const DAY_BASE =
  'eldra:inline-flex eldra:h-10 eldra:w-full eldra:min-w-10 eldra:items-center eldra:justify-center eldra:border eldra:text-body eldra:tabular-nums eldra:eldra-focus eldra:focus-visible:relative eldra:focus-visible:z-1';
const DAY_DISABLED = 'eldra:text-muted/60 eldra:cursor-not-allowed';
const DAY_ENDPOINT = 'eldra:bg-primary eldra:text-primary-contrast eldra:cursor-pointer';
const DAY_BETWEEN = 'eldra:bg-surface eldra:text-text eldra:cursor-pointer';
const DAY_PLAIN = 'eldra:text-text eldra:cursor-pointer eldra:hover:bg-surface';

function dayClass(d: CalendarDate) {
  const state = dayState(d);
  const fill = state.disabled
    ? DAY_DISABLED
    : state.endpoint
      ? DAY_ENDPOINT
      : state.between
        ? DAY_BETWEEN
        : DAY_PLAIN;
  const radius = state.start
    ? 'eldra:rounded-s-md'
    : state.end
      ? 'eldra:rounded-e-md'
      : state.between
        ? undefined
        : 'eldra:rounded-md';
  const border = state.today ? 'eldra:border-primary' : 'eldra:border-transparent';
  return [DAY_BASE, fill, radius, border, props.classes?.day];
}

defineExpose({
  focusActive,
  /** Close the month or year grid, returning focus to its button. */
  closeGrid: closeOverlay,
});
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
    <div data-part="live" aria-live="polite" class="eldra:sr-only">{{ announcement }}</div>
    <div class="eldra:flex eldra:flex-wrap eldra:gap-2.5" :inert="overlay !== null || undefined">
      <template v-if="!ready">
        <div
          v-for="i in months"
          :key="i"
          data-part="placeholder"
          class="eldra:flex eldra:min-w-70 eldra:flex-1 eldra:flex-col"
          aria-hidden="true"
        >
          <div :class="headerClass">
            <span :class="[navClass, 'eldra:invisible']" />
          </div>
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
                  <span class="eldra:inline-flex eldra:h-10 eldra:w-full eldra:min-w-10" />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
      <div
        v-for="grid in grids"
        v-else
        :key="grid.key"
        class="eldra:flex eldra:min-w-70 eldra:flex-1 eldra:flex-col"
      >
        <div data-part="header" :class="headerClass">
          <button
            v-if="grid.index === 0"
            type="button"
            data-part="nav"
            :class="navClass"
            :aria-label="m.datePickerPreviousMonth"
            :disabled="prevDisabled"
            @click="shiftView(-1)"
          >
            <PickerIcon :paths="CHEVRON_LEFT_PATHS" />
          </button>
          <div data-part="title" :class="titleClass">
            <span :id="grid.titleId" class="eldra:sr-only">{{ grid.title }}</span>
            <button
              type="button"
              data-part="month"
              :data-title="`month-${grid.index}`"
              :class="TITLE_BUTTON"
              :aria-label="`${m.datePickerChooseMonth}: ${grid.monthShort}`"
              aria-haspopup="listbox"
              :aria-expanded="
                overlay?.kind === 'month' && overlay.grid === grid.index ? 'true' : 'false'
              "
              @click="openOverlay('month', grid.index)"
            >
              {{ grid.monthShort }}
            </button>
            <button
              type="button"
              data-part="year"
              :data-title="`year-${grid.index}`"
              :class="TITLE_BUTTON"
              :aria-label="`${m.datePickerChooseYear}: ${grid.year}`"
              aria-haspopup="listbox"
              :aria-expanded="
                overlay?.kind === 'year' && overlay.grid === grid.index ? 'true' : 'false'
              "
              @click="openOverlay('year', grid.index)"
            >
              {{ grid.year }}
            </button>
          </div>
          <button
            v-if="grid.index === months - 1"
            type="button"
            data-part="nav"
            :class="navClass"
            :aria-label="m.datePickerNextMonth"
            :disabled="nextDisabled"
            @click="shiftView(1)"
          >
            <PickerIcon :paths="CHEVRON_RIGHT_PATHS" />
          </button>
        </div>
        <table
          role="grid"
          :aria-labelledby="grid.titleId"
          data-part="grid"
          :class="gridClass"
          @keydown="onGridKeydown"
          @focusin="keyboardInGrid = true"
          @focusout="keyboardInGrid = false"
          @mouseleave="hovered = null"
        >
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
                :aria-selected="
                  cell.inMonth ? (isSelected(cell.date) ? 'true' : 'false') : undefined
                "
              >
                <button
                  v-if="cell.inMonth"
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
                <span
                  v-else
                  data-part="outsideDay"
                  class="eldra:inline-flex eldra:h-10 eldra:w-full eldra:min-w-10 eldra:items-center eldra:justify-center eldra:text-body eldra:tabular-nums eldra:text-muted/60"
                  aria-hidden="true"
                >
                  {{ cell.date.day }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
    <PickerGrid
      v-if="overlay"
      :key="`${overlay.kind}-${overlay.grid}`"
      :items="overlayItems"
      :selected="overlaySelected"
      :label="overlay.kind === 'month' ? m.datePickerChooseMonth : m.datePickerChooseYear"
      :back-label="host?.ownsBack.value ? undefined : m.datePickerBackToCalendar"
      :back-icon="CALENDAR_UP_PATHS"
      :fill="overlay.kind === 'month'"
      @pick="onOverlayPick"
      @close="closeOverlay"
    />
  </div>
</template>
