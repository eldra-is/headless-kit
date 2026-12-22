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
  daysInMonth,
  isWithin,
  monthGrid,
  startOfWeek,
  toIso,
  today,
  type CalendarDate,
} from './dateMath';
import { CALENDAR_HOST } from './host';
import PickerGrid, { type PickerGridItem } from './PickerGrid.vue';
import PickerIcon from './PickerIcon.vue';
import type {
  CalendarDateRange,
  DateCalendarMark,
  DateCalendarProps,
  DateCalendarWeekStatusSlotProps,
} from './types';

/**
 * A month grid to pick a date or a range from: the WAI-ARIA date picker grid. One day holds the
 * tab stop; the arrows move it a day or a week, Page Up and Page Down a month (with Shift a year),
 * Home and End to the week's ends, and Enter or Space picks it. The month and the year over the
 * grid are buttons that lay a month grid or a year grid over it. It reports picks and never holds
 * the value: `v-model` (single) or `v-model:range` (range) binds it, as `DatePicker` does.
 *
 * In `week` mode a row is one cell holding one button, so a week is one tab stop, one target and
 * one name, and the days in it are its text. A week two shown months share is a button in each.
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
  weekStatus: undefined,
  markedDates: undefined,
  locale: undefined,
  focusDate: undefined,
  messages: undefined,
  classes: undefined,
});

const emit = defineEmits<{
  /** A day was picked, in `single` mode: `v-model`. */
  'update:modelValue': [date: CalendarDate];
  /**
   * A range's start (the end `null`) or its end was picked, in `range` mode, or a week, `[first day,
   * last day]`, in `week` mode: `v-model:range`.
   */
  'update:range': [range: CalendarDateRange];
  /** A day was picked, in `single` mode. */
  select: [date: CalendarDate];
  /** The same, as an event of its own: a range's start or end, or a whole week. */
  rangeSelect: [range: [CalendarDate, CalendarDate | null]];
  /** Escape was pressed inside the calendar, with no month or year grid open. */
  escape: [];
}>();

const slots = defineSlots<{
  /**
   * The end of each week's row, in a column of its own in every mode: a status dot, say. It is
   * hidden from a screen reader and never a control, so what it means goes in the `weekStatus` prop
   * as well, which is its text alternative.
   */
  weekStatus?: (props: DateCalendarWeekStatusSlotProps) => unknown;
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

const isWeek = computed(() => props.mode === 'week');
/** `min` and `max`; in `week` mode drawn in to the whole weeks between them. */
const bounds = computed(() => {
  const { min, max, weekStart } = props;
  if (!isWeek.value) return { min, max };
  return {
    min: min && startOfWeek(addDays(min, 6), weekStart),
    max: max && addDays(startOfWeek(addDays(max, 1), weekStart), -1),
  };
});

function clamp(d: CalendarDate): CalendarDate {
  const { min, max } = bounds.value;
  if (min && compare(d, min) < 0) return min;
  if (max && compare(d, max) > 0) return max;
  return d;
}

// Today is the browser's, never the server's: a page rendered on one day is hydrated on another.
const todayDate = ref<CalendarDate | null>(null);
const rangeStart = props.range?.[0] ?? null;
const startDate =
  props.focusDate ??
  (isWeek.value
    ? rangeStart && addDays(startOfWeek(rangeStart, props.weekStart), 3)
    : (props.modelValue ?? rangeStart));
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
    root.value
      ?.querySelector<HTMLElement>(
        isWeek.value ? '[data-week][tabindex="0"]' : `[data-date="${toIso(active.value)}"]`
      )
      ?.focus()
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

const prevDisabled = computed(
  () => !!bounds.value.min && monthIndex(view.value) <= monthIndex(bounds.value.min)
);
const nextDisabled = computed(
  () =>
    !!bounds.value.max && monthIndex(view.value) + props.months - 1 >= monthIndex(bounds.value.max)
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

// --- weeks ---------------------------------------------------------------------------------------

const inSameWeek = (a: CalendarDate, b: CalendarDate): boolean =>
  same(startOfWeek(a, props.weekStart), startOfWeek(b, props.weekStart));

function pickWeek(d: CalendarDate): void {
  if (!isWithin(d, bounds.value.min, bounds.value.max)) return;
  const first = startOfWeek(d, props.weekStart);
  const last = addDays(first, 6);
  picked.value = [first, last];
  emit('update:range', [first, last]);
  emit('rangeSelect', [first, last]);
}

/** `day` is one of the week's in the month it was clicked in, so that month stays in view. */
function onWeekClick(day: CalendarDate): void {
  setActive(day, true);
  pickWeek(day);
}

/** The week `n` weeks away, on a day of the month the tab stop is in when that month shows it. */
function weekFrom(n: number): CalendarDate {
  const a = active.value;
  const to = clamp(addDays(a, n * 7));
  if (inSameWeek(to, a)) return a;
  const first = startOfWeek(to, props.weekStart);
  const shown = Array.from({ length: 7 }, (_, i) => addDays(first, i)).find(
    (d) => monthIndex(d) === monthIndex(a) && isWithin(d, bounds.value.min, bounds.value.max)
  );
  return shown ?? to;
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
  // One cell to a row, so Left and Right run on to the row before and after, as the grid pattern has it.
  const weekMoves: Record<string, () => CalendarDate> = {
    ArrowLeft: () => weekFrom(-1),
    ArrowRight: () => weekFrom(1),
    ArrowUp: () => weekFrom(-1),
    ArrowDown: () => weekFrom(1),
    PageUp: moves.PageUp!,
    PageDown: moves.PageDown!,
    Home: () => ({ ...a, day: 1 }),
    End: () => ({ ...a, day: daysInMonth(a.year, a.month) }),
  };
  if (event.key === 'Enter' || event.key === ' ') {
    // Prevented so the button's own activation does not pick a second time.
    event.preventDefault();
    if (isWeek.value) pickWeek(a);
    else pick(a);
    return;
  }
  const move = (isWeek.value ? weekMoves : moves)[event.key];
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

function markOf(d: CalendarDate): DateCalendarMark | undefined {
  const marks = props.markedDates;
  const iso = toIso(d);
  return (typeof marks === 'function' ? marks(iso) : marks?.[iso]) ?? undefined;
}

const dayName = (d: CalendarDate): string =>
  dateTimeFormat(locale.value, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(utc(d));

function dayLabel(d: CalendarDate): string {
  const mark = markOf(d);
  return mark ? `${dayName(d)}, ${mark.label}` : dayName(d);
}

const dayAndMonth = (d: CalendarDate): string =>
  dateTimeFormat(locale.value, { day: 'numeric', month: 'long' }).format(utc(d));

/** "18 to 24 January 2027", with no month or year said twice where the locale's order allows it. */
function weekName(first: CalendarDate, last: CalendarDate): string {
  const full = dateTimeFormat(locale.value, { day: 'numeric', month: 'long', year: 'numeric' });
  const parts = full.formatToParts(utc(first));
  const lead = parts.find((p) => p.type !== 'literal')?.type;
  let from = full.format(utc(first));
  if (first.year === last.year && lead !== 'year') {
    const at = parts.findIndex((p) => p.type === 'day');
    from =
      first.month === last.month && lead === 'day'
        ? `${parts[at]!.value}${parts[at + 1]?.value.startsWith('.') ? '.' : ''}`
        : dayAndMonth(first);
  }
  return m.value.datePickerWeek(from, full.format(utc(last)));
}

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
          (!!bounds.value.min && at < monthIndex(bounds.value.min)) ||
          (!!bounds.value.max && at > monthIndex(bounds.value.max)),
      };
    });
  }
  const anchorYear = todayDate.value?.year ?? year;
  const from = bounds.value.min?.year ?? Math.min(anchorYear, year) - 100;
  const to = bounds.value.max?.year ?? Math.max(anchorYear, year) + 50;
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

/** The week a row is, as its button (in `week` mode) and its status (in any) need it. */
function weekState(week: Cell[]) {
  const first = week[0]!.date;
  const last = week[6]!.date;
  // A day of the row's own month: the tab stop is on one, so only one of two shared rows holds it.
  const own = week.find((cell) => cell.inMonth)!.date;
  const status = props.weekStatus?.(first, last) || undefined;
  const selected = isWeek.value
    ? !!picked.value[0] && inSameWeek(picked.value[0], first)
    : props.mode === 'range' && week.every((cell) => isSelected(cell.date));
  const current = week.some((cell) => same(todayDate.value, cell.date));
  return {
    first,
    last,
    own,
    status,
    selected,
    current,
    // In words too: focus is on the button, and a screen reader may not read its cell's `aria-selected`.
    name: [
      weekName(first, last),
      selected && m.value.datePickerWeekSelected,
      current && m.value.datePickerThisWeek,
      status,
      ...week.map(({ date }) => {
        const mark = markOf(date);
        return mark && `${mark.label} ${dayAndMonth(date)}`;
      }),
    ]
      .filter(Boolean)
      .join(', '),
    disabled: !isWithin(first, bounds.value.min, bounds.value.max),
    active: inSameWeek(active.value, first) && monthIndex(active.value) === monthIndex(own),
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

const WEEK_BASE =
  'eldra:flex eldra:h-10 eldra:w-full eldra:items-center eldra:rounded-md eldra:text-body eldra:tabular-nums eldra:eldra-focus eldra:focus-visible:relative eldra:focus-visible:z-1';
const WEEK_SELECTED = [
  'eldra:bg-primary eldra:text-primary-contrast eldra:cursor-pointer',
  'eldra:forced-colors:forced-color-adjust-none eldra:forced-colors:bg-[Highlight] eldra:forced-colors:text-[HighlightText]',
];

type WeekState = ReturnType<typeof weekState>;

const weekClass = (state: WeekState) => [
  WEEK_BASE,
  state.disabled ? DAY_DISABLED : state.selected ? WEEK_SELECTED : DAY_PLAIN,
  props.classes?.week,
];

/** A day in a week's button: the button's own colour, unless it is a neighbouring month's. */
function weekDayClass(cell: Cell, state: WeekState) {
  const isToday = same(todayDate.value, cell.date);
  return [
    'eldra:inline-flex eldra:h-full eldra:min-w-0 eldra:flex-1 eldra:items-center eldra:justify-center',
    // On the chosen week's fill the row's own month is heavier instead of the others paler: a faded
    // `primary-contrast` can fall under 4.5:1 (1.4.3) on a brand's `primary`.
    state.selected && !state.disabled
      ? cell.inMonth && 'eldra:font-semibold'
      : !cell.inMonth && !state.disabled && 'eldra:text-muted',
    // An outline takes no room, so the day stays under its weekday.
    isToday && 'eldra:rounded-md eldra:outline eldra:-outline-offset-1',
    isToday &&
      (state.selected && !state.disabled ? 'eldra:outline-current' : 'eldra:outline-primary'),
    props.classes?.day,
  ];
}

const weekStatusClass = computed(() => [
  'eldra:inline-flex eldra:h-10 eldra:w-6 eldra:shrink-0 eldra:items-center eldra:justify-center',
  props.classes?.weekStatus,
]);

// Functions, not computed: whether a slot is given is only known, and only tracked, at render.
const paneClass = () => [
  'eldra:flex',
  slots.weekStatus ? 'eldra:min-w-76' : 'eldra:min-w-70',
  'eldra:flex-1 eldra:flex-col',
];
/** Seven equal columns and the status column's own width, both read from the header row. */
const tableClass = () => [
  gridClass.value,
  (isWeek.value || slots.weekStatus) && 'eldra:table-fixed',
];

/**
 * A marked date's number. Its tone gives way to the colour of the chosen fill (where an underline
 * marks it), of a day that cannot be picked, and of a neighbouring month's day.
 */
const markClass = (
  mark: DateCalendarMark,
  on: { chosen: boolean; disabled: boolean; outside: boolean }
) => [
  'eldra:font-bold',
  on.chosen && !on.disabled && 'eldra:underline eldra:underline-offset-2',
  !on.chosen && !on.disabled && !on.outside && mark.tone !== 'neutral' && 'eldra:text-danger',
];
/** The number fills its day, so its title shows over all of it. */
const MARK_BOX = 'eldra:flex eldra:size-full eldra:items-center eldra:justify-center';

function weekMarkClass(cell: Cell, state: WeekState) {
  const mark = markOf(cell.date);
  return (
    mark && [
      MARK_BOX,
      markClass(mark, { chosen: state.selected, disabled: state.disabled, outside: !cell.inMonth }),
    ]
  );
}
function dayMarkClass(cell: Cell) {
  const mark = markOf(cell.date);
  const { endpoint, disabled } = dayState(cell.date);
  return (
    mark && [
      MARK_BOX,
      markClass(mark, { chosen: endpoint && cell.inMonth, disabled, outside: !cell.inMonth }),
    ]
  );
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
    <div
      class="eldra:flex eldra:flex-wrap"
      :class="isWeek ? 'eldra:gap-x-6 eldra:gap-y-2.5' : 'eldra:gap-2.5'"
      :inert="overlay !== null || undefined"
    >
      <template v-if="!ready">
        <div
          v-for="i in months"
          :key="i"
          data-part="placeholder"
          :class="paneClass()"
          aria-hidden="true"
        >
          <div :class="headerClass">
            <span :class="[navClass, 'eldra:invisible']" />
          </div>
          <table :class="tableClass()">
            <thead>
              <tr>
                <th v-for="weekday in weekdays" :key="weekday.long" :class="weekdayClass">
                  {{ weekday.short }}
                </th>
                <td v-if="slots.weekStatus" class="eldra:w-6 eldra:p-0" />
              </tr>
            </thead>
            <tbody>
              <tr v-for="w in 5" :key="w">
                <td v-for="c in 7" :key="c" class="eldra:p-0">
                  <span class="eldra:inline-flex eldra:h-10 eldra:w-full eldra:min-w-10" />
                </td>
                <td v-if="slots.weekStatus" class="eldra:p-0" />
              </tr>
            </tbody>
          </table>
        </div>
      </template>
      <div v-for="grid in grids" v-else :key="grid.key" :class="paneClass()">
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
          :class="tableClass()"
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
              <td v-if="slots.weekStatus" class="eldra:w-6 eldra:p-0" />
            </tr>
          </thead>
          <tbody v-if="isWeek">
            <tr v-for="(week, w) in grid.weeks" :key="w">
              <td
                v-for="state in [weekState(week)]"
                :key="week[0]!.key"
                role="gridcell"
                :colspan="slots.weekStatus ? 8 : 7"
                class="eldra:p-0"
                :aria-selected="state.selected ? 'true' : 'false'"
              >
                <button
                  type="button"
                  data-part="week"
                  :data-week="week[0]!.key"
                  :data-selected="state.selected ? '' : undefined"
                  :class="weekClass(state)"
                  :tabindex="state.active ? 0 : -1"
                  :aria-current="state.current ? 'date' : undefined"
                  :aria-disabled="state.disabled ? 'true' : undefined"
                  @click="!state.disabled && onWeekClick(state.own)"
                >
                  <span data-part="weekName" class="eldra:sr-only">{{ state.name }}</span>
                  <span
                    v-for="cell in week"
                    :key="cell.key"
                    data-part="weekDay"
                    aria-hidden="true"
                    :data-outside="cell.inMonth ? undefined : ''"
                    :class="weekDayClass(cell, state)"
                  >
                    <span
                      v-if="markOf(cell.date)"
                      data-part="mark"
                      :title="markOf(cell.date)!.label"
                      :class="weekMarkClass(cell, state)"
                      >{{ cell.date.day }}</span
                    >
                    <template v-else>{{ cell.date.day }}</template>
                  </span>
                  <span
                    v-if="slots.weekStatus"
                    :data-eldra-slot="eldra.slotHost('weekStatus')"
                    data-part="weekStatus"
                    aria-hidden="true"
                    :class="weekStatusClass"
                  >
                    <slot
                      name="weekStatus"
                      :first="state.first"
                      :last="state.last"
                      :selected="state.selected"
                    />
                  </span>
                </button>
              </td>
            </tr>
          </tbody>
          <tbody v-else>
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
                  <span
                    v-if="markOf(cell.date)"
                    data-part="mark"
                    :title="markOf(cell.date)!.label"
                    :class="dayMarkClass(cell)"
                    >{{ cell.date.day }}</span
                  >
                  <template v-else>{{ cell.date.day }}</template>
                </button>
                <span
                  v-else
                  data-part="outsideDay"
                  class="eldra:inline-flex eldra:h-10 eldra:w-full eldra:min-w-10 eldra:items-center eldra:justify-center eldra:text-body eldra:tabular-nums eldra:text-muted"
                  aria-hidden="true"
                >
                  <span
                    v-if="markOf(cell.date)"
                    data-part="mark"
                    :title="markOf(cell.date)!.label"
                    :class="dayMarkClass(cell)"
                    >{{ cell.date.day }}</span
                  >
                  <template v-else>{{ cell.date.day }}</template>
                </span>
              </td>
              <template v-if="slots.weekStatus">
                <td
                  v-for="state in [weekState(week)]"
                  :key="`${week[0]!.key}-status`"
                  role="gridcell"
                  class="eldra:p-0"
                >
                  <span
                    :data-eldra-slot="eldra.slotHost('weekStatus')"
                    data-part="weekStatus"
                    aria-hidden="true"
                    :class="weekStatusClass"
                  >
                    <slot
                      name="weekStatus"
                      :first="state.first"
                      :last="state.last"
                      :selected="state.selected"
                    />
                  </span>
                  <span v-if="state.status" class="eldra:sr-only">{{ state.status }}</span>
                </td>
              </template>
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
