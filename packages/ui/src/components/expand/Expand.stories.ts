import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { ref } from 'vue';
import Button from '../button/Button.vue';
import Switch from '../switch/Switch.vue';
import Expand from './Expand.vue';

const meta = {
  title: 'Navigation/Expand',
  component: Expand,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component: [
          'Animates the height of one element as it appears and disappears. Put a single child with',
          '`v-if` or `v-show` in the default slot; `Expand` has no open state of its own.',
          '',
          '**The child** is a plain block. Put margin, padding, borders and a maximum height on an',
          'element inside it: they cannot shrink with the height, so on the child itself they jump.',
          '',
          '**Accessibility**: the control that toggles the child carries `aria-expanded`, and',
          '`aria-controls` when the child stays in the page (`v-show`).',
          '',
          '**Motion**: `duration-base`, `ease-out` opening and `ease-in` closing. A toggle during',
          'the animation of a `v-show` child reverses it from its current height. With reduced',
          'motion the child appears and disappears at once.',
          '',
          '**Parts** (`data-part`): `root`, a `display: contents` wrapper with no box to style.',
        ].join('\n'),
      },
    },
  },
} satisfies Meta<typeof Expand>;

export default meta;
type Story = StoryObj<typeof meta>;

/** An inline details area that stays in the page while closed. */
export const Details: Story = {
  render: () => ({
    components: { Button, Expand },
    setup: () => ({ open: ref(false) }),
    template: `
      <div class="flex max-w-96 flex-col items-start gap-4">
        <Button
          variant="secondary"
          :aria-expanded="open"
          aria-controls="expand-details"
          @click="open = !open"
        >
          Delivery details
        </Button>
        <Expand>
          <div v-show="open" id="expand-details">
            <p class="rounded-md border border-border p-4">
              Orders placed before noon leave the studio the same day. You get a tracking link by
              email as soon as the parcel is on its way.
            </p>
          </div>
        </Expand>
        <p>The content below moves with it.</p>
      </div>
    `,
  }),
};

/** A block a switch reveals, removed from the page while the switch is off. */
export const RevealedBySwitch: Story = {
  render: () => ({
    components: { Expand, Switch },
    setup: () => ({ gift: ref(true) }),
    template: `
      <div class="max-w-96">
        <Switch v-model="gift">Send as a gift</Switch>
        <Expand>
          <div v-if="gift">
            <p class="pt-4">We leave the prices off the packing slip and wrap the parcel.</p>
          </div>
        </Expand>
      </div>
    `,
  }),
};
