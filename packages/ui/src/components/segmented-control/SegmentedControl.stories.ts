import {
  IconBuildingStore,
  IconDeviceDesktop,
  IconDeviceMobile,
  IconDeviceTablet,
  IconTruckDelivery,
} from '@tabler/icons-vue';
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import SegmentedControl from './SegmentedControl.vue';

const BILLING = [
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
];
const FULFILMENT = [
  { value: 'delivery', label: 'Delivery', icon: IconTruckDelivery },
  { value: 'pickup', label: 'Pickup', icon: IconBuildingStore },
];
const DEVICES = [
  { value: 'desktop', label: 'Desktop', icon: IconDeviceDesktop },
  { value: 'tablet', label: 'Tablet', icon: IconDeviceTablet },
  { value: 'phone', label: 'Phone', icon: IconDeviceMobile },
];

const meta = {
  title: 'Forms/SegmentedControl',
  component: SegmentedControl,
  tags: ['autodocs'],
  args: { ariaLabel: 'Billing period', options: BILLING, modelValue: 'monthly' },
  argTypes: {
    size: { control: 'inline-radio', options: ['sm', 'md'] },
    options: { table: { disable: true } },
    classes: { table: { disable: true } },
  },
  render: (args) => ({
    components: { SegmentedControl },
    setup: () => ({ args }),
    data: () => ({ value: args.modelValue }),
    template: `<SegmentedControl v-bind="args" v-model="value" />`,
  }),
  parameters: {
    docs: {
      description: {
        component: [
          'A one-of-a-few switch: native radios drawn as joined buttons. The arrow keys, the single',
          'tab stop and form posting are the browser’s own.',
          '',
          '**Parts** (`data-part`; every one but `root` is a `classes` key): `root`, `option`, `icon`,',
          '`label`.',
          '',
          'For a visible label, help or an error, put it in a `FieldWrapper` with `group`.',
        ].join('\n'),
      },
    },
  },
} satisfies Meta<typeof SegmentedControl>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const WithIcons: Story = {
  args: { ariaLabel: 'Fulfilment', options: FULFILMENT, modelValue: 'delivery' },
};

/** Only the icons are drawn. Each label stays as its option's accessible name. */
export const IconOnly: Story = {
  args: { ariaLabel: 'Preview size', options: DEVICES, modelValue: 'desktop', iconOnly: true },
};

/** Segments share the width equally, whatever their labels' lengths. */
export const Fill: Story = {
  args: { ariaLabel: 'Preview size', options: DEVICES, modelValue: 'tablet', fill: true },
};

export const Small: Story = {
  args: { ariaLabel: 'Fulfilment', options: FULFILMENT, modelValue: 'pickup', size: 'sm' },
};

export const Disabled: Story = { args: { disabled: true } };

export const DisabledOption: Story = {
  args: {
    ariaLabel: 'Fulfilment',
    options: [FULFILMENT[0], { ...FULFILMENT[1], disabled: true }],
    modelValue: 'delivery',
  },
};

/** In a 20rem container a long label is cut with an ellipsis instead of overflowing. */
export const Narrow: Story = {
  args: {
    ariaLabel: 'Fulfilment',
    options: [
      { value: 'delivery', label: 'Delivery to your home address' },
      { value: 'pickup', label: 'Pickup from the nearest store' },
    ],
    modelValue: 'delivery',
  },
  decorators: [() => ({ template: '<div class="w-80"><story /></div>' })],
};

/** The selection is still visible when the system palette replaces every colour. */
export const ForcedColors: Story = {
  parameters: { eldra: { forcedColors: true } },
  args: { ariaLabel: 'Fulfilment', options: FULFILMENT, modelValue: 'delivery' },
};
