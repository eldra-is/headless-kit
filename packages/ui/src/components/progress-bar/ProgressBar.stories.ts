import type { Meta, StoryObj } from '@storybook/vue3-vite';
import ProgressBar from './ProgressBar.vue';

const meta = {
  title: 'Display/ProgressBar',
  component: ProgressBar,
  tags: ['autodocs'],
  args: { value: 40, ariaLabel: 'Profile completed' },
  argTypes: {
    value: { control: 'number' },
    max: { control: 'number' },
    tone: { control: 'inline-radio', options: ['primary', 'success', 'warning', 'danger'] },
    classes: { table: { disable: true } },
  },
  parameters: {
    docs: {
      description: {
        component: [
          'A horizontal bar for how much of something is used or done. It draws no text: `ariaLabel`',
          'names it for assistive technology, and the page shows any visible wording next to it.',
          '',
          '**Parts** (`data-part`; `root` is the track and takes `class`, the rest are `classes`',
          'keys): `root`, `fill`.',
        ].join('\n'),
      },
    },
  },
} satisfies Meta<typeof ProgressBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Values: Story = {
  render: () => ({
    components: { ProgressBar },
    template: `<div class="flex flex-col gap-4">
      <ProgressBar v-for="value in [0, 2, 25, 60, 100]" :key="value" :value="value" :ariaLabel="value + '% done'" />
    </div>`,
  }),
};

export const Tones: Story = {
  render: () => ({
    components: { ProgressBar },
    template: `<div class="flex flex-col gap-4">
      <ProgressBar v-for="tone in ['primary', 'success', 'warning', 'danger']" :key="tone" :tone="tone" :value="60" :ariaLabel="tone" />
    </div>`,
  }),
};

export const WithValueText: Story = {
  render: () => ({
    components: { ProgressBar },
    template: `<div class="flex flex-col gap-2">
      <p class="text-body-sm" aria-hidden="true">8 of 10 seats used</p>
      <ProgressBar :value="8" :max="10" ariaLabel="Seats" value-text="8 of 10 seats used" tone="warning" />
    </div>`,
  }),
};

/** The system palette drops both backgrounds: the track gets an outline and the fill `Highlight`. */
export const ForcedColors: Story = {
  parameters: { eldra: { forcedColors: true } },
};
