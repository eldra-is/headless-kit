import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { h, ref } from 'vue';
import { isIS } from '../../messages/is-IS';
import DateCalendar from './DateCalendar.vue';
import type { CalendarDate } from './dateMath';
import type { DateCalendarProps, CalendarDateRange } from './types';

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
          'Bind `v-model` (single) or `v-model:range` (range). Dates are `CalendarDate`s,',
          '`{ year, month, day }` with `month` 1 to 12, never a `Date` or an ISO string.',
          '',
          '**Parts** (`data-part`): `root`, `header`, `title`, `nav`, `grid`, `weekday`, `day`.',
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
