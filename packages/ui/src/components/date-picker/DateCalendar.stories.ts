import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { h, ref } from 'vue';
import { isIS } from '../../messages/is-IS';
import DateCalendar from './DateCalendar.vue';
import type { CalendarDate } from './dateMath';
import type {
  CalendarDateRange,
  DateCalendarProps,
  DateCalendarWeekStatusSlotProps,
} from './types';

const d = (year: number, month: number, day: number): CalendarDate => ({ year, month, day });

/** `v-model` and `v-model:range`, the way a consumer binds it. */
function render(args: DateCalendarProps) {
  return {
    setup() {
      const value = ref<CalendarDate | null>(args.modelValue ?? null);
      const range = ref<CalendarDateRange | null>(args.range ?? null);
      return () =>
        h(DateCalendar, {
          ...args,
          modelValue: value.value,
          range: range.value,
          'onUpdate:modelValue': (date: CalendarDate) => (value.value = date),
          'onUpdate:range': (next: CalendarDateRange) => (range.value = next),
        });
    },
  };
}

/** An example status per week, by the day of the month it starts on. */
const STATUSES = ['Published', 'Unpublished changes', 'Empty'] as const;
const statusOf = (first: CalendarDate) => STATUSES[first.day % 3]!;
const DOTS = {
  Published: 'bg-success border-success',
  'Unpublished changes': 'bg-warning border-warning',
  Empty: 'border-border-strong',
};

const dot = ({ first, selected }: Pick<DateCalendarWeekStatusSlotProps, 'first' | 'selected'>) =>
  h('span', {
    class: [
      'size-2 rounded-full border forced-color-adjust-none',
      DOTS[statusOf(first)],
      selected && 'ring-2 ring-primary-contrast',
    ],
  });

/** The same binding, with a dot at the end of each week and its words in `weekStatus`. */
function renderStatus(args: DateCalendarProps) {
  return {
    setup() {
      const range = ref<CalendarDateRange | null>(args.range ?? null);
      return () =>
        h(
          DateCalendar,
          {
            weekStatus: statusOf,
            ...args,
            range: range.value,
            'onUpdate:range': (next: CalendarDateRange) => (range.value = next),
          },
          { weekStatus: dot }
        );
    },
  };
}

const meta = {
  title: 'Forms/DateCalendar',
  component: DateCalendar,
  tags: ['autodocs'],
  render,
  args: { locale: 'en-US', focusDate: d(2026, 12, 13) },
  argTypes: {
    classes: { table: { disable: true } },
    messages: { table: { disable: true } },
  },
  parameters: {
    docs: {
      description: {
        component: [
          'The month grid `DatePicker` opens: a WAI-ARIA date grid with one tab stop. The arrows',
          'move a day or a week, Page Up and Page Down a month (Shift: a year), Home and End to the',
          "week's ends, Enter or Space picks, Escape emits `escape`. The month and the year over the",
          'grid open a month grid and a year grid, worked the same way; Escape closes them. Names come from',
          '`@eldrajs/sdk/format/date`, so Icelandic reads the same in every browser.',
          '',
          '`mode: "week"` picks a whole week, by `weekStart`, as `[first day, last day]` in',
          '`v-model:range`. Up and Down move a week, Home and End to the first and last week of the',
          "month. The `weekStatus` slot ends each week's row, in every mode; the `weekStatus` prop",
          'says the same in words.',
          '',
          'Bind `v-model` (single) or `v-model:range` (range, week). Dates are `CalendarDate`s,',
          '`{ year, month, day }` with `month` 1 to 12, never a `Date` or an ISO string.',
          '',
          '**Parts** (`data-part`): `root`, `header`, `title`, `nav`, `grid`, `weekday`, `day`,',
          '`week` (the band, in `week` mode) and `weekStatus`.',
        ].join('\n'),
      },
    },
  },
} satisfies Meta<typeof DateCalendar>;

export default meta;
type Story = StoryObj<typeof meta>;

/** One date, with the 20th chosen. */
export const Single: Story = {
  args: { modelValue: d(2026, 12, 20) },
};

/** A range: the first pick is the start, the second the end. */
export const Range: Story = {
  args: { mode: 'range', range: [d(2026, 12, 10), d(2026, 12, 16)] },
};

/** Two months side by side, for a range that crosses a month. */
export const TwoMonths: Story = {
  args: { mode: 'range', months: 2, range: [d(2026, 12, 28), d(2027, 1, 4)] },
};

/** Only the days between `min` and `max` can be picked. */
export const MinMax: Story = {
  args: { min: d(2026, 12, 5), max: d(2026, 12, 20) },
};

/** Icelandic names and texts, weeks from Monday. */
export const Icelandic: Story = {
  args: { locale: 'is-IS', messages: isIS, modelValue: d(2026, 12, 13) },
};

const JAN_18: CalendarDateRange = [d(2027, 1, 18), d(2027, 1, 24)];

/** A whole week at a time, with a status dot at the end of each. */
export const Week: Story = {
  render: renderStatus,
  args: { mode: 'week', range: JAN_18, focusDate: undefined },
};

/** Two months: the week they share shows in both, chosen in both. */
export const WeekTwoMonths: Story = {
  render: renderStatus,
  args: {
    mode: 'week',
    months: 2,
    range: [d(2026, 12, 28), d(2027, 1, 3)],
    focusDate: undefined,
  },
};

/** Without the slot the week is its seven days. Only weeks wholly within `min` and `max` can be picked. */
export const WeekMinMax: Story = {
  args: {
    mode: 'week',
    range: [d(2026, 12, 14), d(2026, 12, 20)],
    min: d(2026, 12, 9),
    max: d(2026, 12, 30),
  },
};

/** The status column beside single days or a range. */
export const RangeWithWeekStatus: Story = {
  render: renderStatus,
  args: { mode: 'range', range: [d(2026, 12, 10), d(2026, 12, 22)] },
};

/** Example marks: a map from an ISO date. */
const MARKS = {
  '2027-03-25': { label: 'Maundy Thursday' },
  '2027-03-26': { label: 'Good Friday' },
  '2027-03-28': { label: 'Easter Sunday' },
  '2027-03-29': { label: 'Easter Monday' },
  '2027-04-22': { label: 'First day of summer' },
  '2027-04-12': { label: 'Stocktaking', tone: 'neutral' },
} as const;

/** Marked dates, such as public holidays: one is chosen, one is past `max`. */
export const MarkedDates: Story = {
  args: {
    months: 2,
    markedDates: MARKS,
    modelValue: d(2027, 3, 26),
    focusDate: undefined,
    max: d(2027, 4, 20),
  },
};

/** Marked dates in weeks: underlined on the chosen one, and read with the week. */
export const WeekMarkedDates: Story = {
  render: renderStatus,
  args: {
    mode: 'week',
    months: 2,
    markedDates: MARKS,
    range: [d(2027, 3, 22), d(2027, 3, 28)],
    focusDate: undefined,
  },
};

/** Forced colours: the chosen week is the system's highlight. */
export const WeekForcedColors: Story = {
  name: 'Week Forced Colors',
  parameters: { eldra: { forcedColors: true } },
  render: renderStatus,
  args: { mode: 'week', range: JAN_18, focusDate: undefined },
};
