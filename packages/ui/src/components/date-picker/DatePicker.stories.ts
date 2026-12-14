import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { nextTick, onMounted, ref } from 'vue';
import { isIS } from '../../messages/is-IS';
import Button from '../button/Button.vue';
import Dialog from '../dialog/Dialog.vue';
import FieldWrapper from '../field-wrapper/FieldWrapper.vue';
import DatePicker from './DatePicker.vue';
import type { DatePickerProps } from './types';

/** Holds the value, as a form would, inside a labelled field. */
function render(args: DatePickerProps & { label?: string }) {
  return {
    components: { DatePicker, FieldWrapper },
    setup: () => ({ args, value: ref(args.modelValue ?? null) }),
    template: `
      <div>
        <FieldWrapper :label="args.label ?? 'Delivery date'">
          <DatePicker v-bind="args" v-model="value" />
        </FieldWrapper>
        <p style="margin-top: 0.75rem; font-size: 0.875rem">Value: {{ JSON.stringify(value) }}</p>
      </div>
    `,
  };
}

/**
 * The same, opened on mount, then the controls `clicks` names clicked in turn: a state to look at
 * that a click would otherwise reach. Kept out of the docs page, where each would take the focus.
 */
function renderOpen(clicks: string[]) {
  return (args: DatePickerProps & { label?: string }) => ({
    components: { DatePicker, FieldWrapper },
    setup() {
      const picker = ref<InstanceType<typeof DatePicker> | null>(null);
      onMounted(async () => {
        await picker.value?.open();
        for (const selector of clicks) {
          document.querySelector<HTMLElement>(selector)?.click();
          await nextTick();
        }
      });
      return { args, picker, value: ref(args.modelValue ?? null) };
    },
    template: `
      <FieldWrapper :label="args.label ?? 'Delivery date'">
        <DatePicker ref="picker" v-bind="args" v-model="value" />
      </FieldWrapper>
    `,
  });
}

const meta = {
  title: 'Forms/DatePicker',
  component: DatePicker,
  tags: ['autodocs'],
  render,
  args: { locale: 'en-US', valueFormat: 'iso' },
  argTypes: {
    classes: { table: { disable: true } },
    messages: { table: { disable: true } },
  },
  parameters: {
    docs: {
      description: {
        component: [
          'A date, a date and time, a range or a time, typed in segments or picked from a panel.',
          'Focus selects a segment; Left and Right move between them, Up and Down step the one',
          'selected, digits fill it and move on, Backspace empties it; a pasted date is read whole.',
          'Alt+Arrow Down opens the panel: the calendar, whose month and year open a month or year',
          'grid, a clock button to the time view when `time` is on, and Cancel and Apply when',
          '`autoApply` is off. Text that is not a date, or is outside `min`/`max`, marks the field',
          'invalid and changes nothing. The value keeps the type it was given (a `Date` or an ISO',
          'string), else follows `valueFormat`; `mode: "time"` is an `HH:mm` string.',
          '',
          '**Parts** (`data-part`): `field`, `label`, `control`, `calendarButton`, `clearButton`,',
          '`panel`, `actions`. **CSS variables**: `--eldra-date-picker-panel-background`,',
          '`--eldra-date-picker-panel-border`, `--eldra-date-picker-panel-text`.',
        ].join('\n'),
      },
    },
  },
} satisfies Meta<typeof DatePicker>;

export default meta;
type Story = StoryObj<typeof meta>;

/** One date, clearable. */
export const Single: Story = {
  args: { modelValue: '2026-12-18', clearable: true },
};

/** A date and a time of day: typed after the date, or set in the time view the clock opens. */
export const DateTime: Story = {
  args: { modelValue: '2026-12-18T09:30', time: true, label: 'Pick-up time' },
};

/** Nothing applies until Apply: the calendar, the clock to the time view, Cancel and Apply. */
export const ActionRow: Story = {
  args: { time: true, autoApply: false, label: 'Date input' },
};

/** A date and time with the panel open on its time view. */
export const DateTimeOpen: Story = {
  tags: ['!autodocs'],
  args: { modelValue: '2026-12-18T09:30', time: true, label: 'Pick-up time' },
  render: renderOpen(['[data-part="timeToggle"]']),
};

/** The panel open on its month grid, from the month over the calendar. */
export const MonthGrid: Story = {
  tags: ['!autodocs'],
  args: { modelValue: '2026-12-18' },
  render: renderOpen(['[data-title="month-0"]']),
};

/** The panel open on its year grid, from the year over the calendar. */
export const YearGrid: Story = {
  tags: ['!autodocs'],
  args: { modelValue: '2026-12-18' },
  render: renderOpen(['[data-title="year-0"]']),
};

/** A time of day alone, `HH:mm`, from the clock button's time view or typed. */
export const TimeOnly: Story = {
  args: { mode: 'time', modelValue: '09:30', clearable: true, label: 'Opening time' },
};

/** The time view on its own, with no field. */
export const InlineTime: Story = {
  args: { mode: 'time', inline: true, modelValue: '22:34', label: 'Opening time' },
};

/** A start and an end; the end waits for a start. */
export const Range: Story = {
  args: { mode: 'range', modelValue: ['2026-12-20', null], clearable: true, label: 'Stay' },
};

/** Two months side by side, for a range that crosses a month, applied with Apply. */
export const TwoMonths: Story = {
  args: {
    mode: 'range',
    months: 2,
    autoApply: false,
    modelValue: ['2026-12-28', '2027-01-04'],
    label: 'Stay',
  },
};

/** The calendar on its own, with no field and no popup; only the days from the 14th can be picked. */
export const Inline: Story = {
  args: { inline: true, modelValue: '2026-12-18', min: '2026-12-14' },
};

/** The calendar on its own with a time: the clock under it opens the time view. */
export const InlineDateTime: Story = {
  args: { inline: true, time: true, modelValue: '2026-12-18T14:30' },
};

export const Disabled: Story = {
  args: { disabled: true, modelValue: '2026-12-18' },
};

/** The value shows and can be selected; no calendar button. */
export const Readonly: Story = {
  args: { readonly: true, modelValue: '2026-12-18' },
};

export const Loading: Story = {
  args: { loading: true, modelValue: '2026-12-18' },
};

/** Icelandic order, names and texts. Type `13.12.2026`. */
export const Icelandic: Story = {
  args: {
    locale: 'is-IS',
    messages: isIS,
    modelValue: '2026-12-13',
    clearable: true,
    label: 'Afhendingardagur',
  },
};

/** English month names on Icelandic dates (`region`), as in Eldra Studio. Type `13.12.2026`. */
export const EnglishNamesIcelandicDates: Story = {
  args: { locale: 'en-US', region: 'is-IS', modelValue: '2026-12-13', label: 'Delivery date' },
};

/**
 * Inside a modal `Dialog`: the calendar opens in the dialog's top layer, and Escape closes the
 * calendar, not the dialog.
 */
export const InDialog: Story = {
  args: { modelValue: '2026-12-18' },
  render: (args) => ({
    components: { Button, DatePicker, Dialog, FieldWrapper },
    setup: () => ({ args, open: ref(true), value: ref(args.modelValue ?? null) }),
    template: `
      <div>
        <Button variant="outline" @click="open = true">Open dialog</Button>
        <Dialog v-model="open" title="Change delivery date">
          <FieldWrapper label="Delivery date">
            <DatePicker v-bind="args" v-model="value" />
          </FieldWrapper>
          <template #footer>
            <Button variant="primary" @click="open = false">Save</Button>
          </template>
        </Dialog>
      </div>
    `,
  }),
};
