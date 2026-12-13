import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { ref } from 'vue';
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
      <div style="max-width: 24rem">
        <FieldWrapper :label="args.label ?? 'Delivery date'">
          <DatePicker v-bind="args" v-model="value" />
        </FieldWrapper>
        <p style="margin-top: 0.75rem; font-size: 0.875rem">Value: {{ JSON.stringify(value) }}</p>
      </div>
    `,
  };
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
          'A date, a date and time, or a range, typed in the locale order or picked from a',
          'calendar. The text is read when the field is left or Enter is pressed; Arrow Up and Down',
          'step the part under the caret; Alt+Arrow Down opens the calendar. Text that is not a',
          'date, or is outside `min`/`max`, marks the field invalid and changes nothing. The value',
          'keeps the type it was given (a `Date` or an ISO string), else follows `valueFormat`.',
          '',
          '**Parts** (`data-part`): `field`, `control`, `calendarButton`, `clearButton`, `panel`,',
          '`actions`. **CSS variables**: `--eldra-date-picker-panel-background`,',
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

/** A date and a time of day, typed after it. */
export const DateTime: Story = {
  args: { modelValue: '2026-12-18T09:30', time: true, label: 'Pick-up time' },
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

/** The calendar under the field, with no popup; only the days from the 14th can be picked. */
export const Inline: Story = {
  args: { inline: true, modelValue: '2026-12-18', min: '2026-12-14' },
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
