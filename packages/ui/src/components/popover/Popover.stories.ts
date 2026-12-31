import { IconFilter } from '@tabler/icons-vue';
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { getCurrentInstance, nextTick, onMounted } from 'vue';
import Button from '../button/Button.vue';
import CheckboxGroup from '../checkbox/CheckboxGroup.vue';
import Select from '../select/Select.vue';
import Popover from './Popover.vue';

const meta = {
  title: 'Overlays/Popover',
  component: Popover,
  tags: ['autodocs'],
  argTypes: {
    classes: { table: { disable: true } },
  },
  parameters: {
    docs: {
      description: {
        component: [
          'A generic, non-modal panel that opens from a button: filters, a small form, help text.',
          'For a list of actions use `Menu`, and to pick a value use `Select`.',
          '',
          '**Parts** (`data-part`): `root` (a `display: contents` wrapper, never a box of its own),',
          '`trigger` (your own element) and `panel` (the floating box). `trigger` and `panel` are',
          '`classes` keys; `class` lands on the panel.',
          '',
          '**The trigger is yours.** The `trigger` slot receives `{ open, toggle, attrs }`: put',
          '`v-bind="attrs"` on a `Button`, a plain `<button>` or an `<a>` for the id, the ARIA state and',
          'the click handling. `toggle` is there for a trigger that handles its own clicks.',
          '',
          '**The panel has no default role.** Attributes on `Popover` land on the panel, so give it the',
          'role its content has: `role="dialog"` with an `aria-label` and `haspopup="dialog"` for a',
          'filter form, as in these stories.',
          '',
          '**One open at a time**, shared with `Select`, `MultiSelect` and `SearchBar`. The panel is',
          'teleported to `document.body`, or to the open native `<dialog>` the trigger sits in.',
          '',
          '**Keyboard**: opening leaves focus on the trigger unless `focusOnOpen` is set, and `Tab`',
          'walks into the panel and back out. `Esc` closes it and returns focus to the trigger.',
        ].join('\n'),
      },
    },
  },
} satisfies Meta<typeof Popover>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Opens through the trigger, as a shopper would: a closed `Popover` draws nothing to show. */
function openOnMount(): void {
  const instance = getCurrentInstance();
  onMounted(() => {
    void nextTick(() => {
      const root = instance?.proxy?.$el as Element | null | undefined;
      const trigger = root?.querySelector?.<HTMLElement>('[data-part="trigger"]');
      trigger?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      trigger?.click();
    });
  });
}

const FilterContent = {
  components: { Button, CheckboxGroup },
  emits: ['apply'],
  setup: () => ({
    options: [
      { value: 'in-stock', label: 'In stock' },
      { value: 'on-sale', label: 'On sale' },
    ],
  }),
  template: `
    <div class="flex min-w-48 flex-col gap-4 p-4">
      <CheckboxGroup legend="Availability" name="availability" :options="options" />
      <Button variant="primary" size="sm" @click="$emit('apply')">Apply</Button>
    </div>
  `,
};

/** An icon-only `Button` opening a short filter form below it. */
export const Default: Story = {
  render: () => ({
    components: { Popover, Button, FilterContent, IconFilter },
    setup: () => {
      openOnMount();
      return { IconFilter };
    },
    template: `
      <div class="p-16">
        <Popover role="dialog" aria-label="Filters" haspopup="dialog">
          <template #trigger="{ attrs }">
            <Button variant="ghost" icon-only :icon="IconFilter" label="Filters" v-bind="attrs" />
          </template>
          <template #default="{ close }">
            <FilterContent @apply="close" />
          </template>
        </Popover>
      </div>
    `,
  }),
};

/** `matchWidth="exact"`: the panel is exactly as wide as the trigger. */
export const MatchWidth: Story = {
  render: () => ({
    components: { Popover, Button, FilterContent },
    setup: () => {
      openOnMount();
      return {};
    },
    template: `
      <div class="p-16">
        <Popover match-width="exact" role="dialog" aria-label="Filters" haspopup="dialog">
          <template #trigger="{ attrs }">
            <Button variant="outline" class="w-72" v-bind="attrs">Filters</Button>
          </template>
          <template #default="{ close }">
            <FilterContent @apply="close" />
          </template>
        </Popover>
      </div>
    `,
  }),
};

/** `placement="above"`: always opens upward. */
export const Above: Story = {
  render: () => ({
    components: { Popover, Button, FilterContent },
    setup: () => {
      openOnMount();
      return {};
    },
    template: `
      <div class="bg-surface flex min-h-64 items-end p-4">
        <Popover placement="above" role="dialog" aria-label="Filters" haspopup="dialog">
          <template #trigger="{ attrs }">
            <Button variant="outline" v-bind="attrs">Filters</Button>
          </template>
          <template #default="{ close }">
            <FilterContent @apply="close" />
          </template>
        </Popover>
      </div>
    `,
  }),
};

/** `placement="right-start"`: the panel opens beside its trigger, level with its top edge. */
export const Beside: Story = {
  render: () => ({
    components: { Popover, Button, FilterContent },
    setup: () => {
      openOnMount();
      return {};
    },
    template: `
      <div class="p-16">
        <Popover placement="right-start" role="dialog" aria-label="Filters" haspopup="dialog">
          <template #trigger="{ attrs }">
            <Button variant="outline" v-bind="attrs">Filters</Button>
          </template>
          <template #default="{ close }">
            <FilterContent @apply="close" />
          </template>
        </Popover>
      </div>
    `,
  }),
};

/** A `Select` inside the panel: the popover stays open while its listbox is used. */
export const NestedSelect: Story = {
  render: () => ({
    components: { Popover, Button, Select },
    setup: () => {
      openOnMount();
      const options = [
        { value: 'open', label: 'Open' },
        { value: 'paid', label: 'Paid' },
        { value: 'void', label: 'Void' },
      ];
      return { options };
    },
    template: `
      <div class="p-16">
        <Popover role="dialog" aria-label="Filters" haspopup="dialog" focus-on-open>
          <template #trigger="{ attrs }">
            <Button variant="outline" v-bind="attrs">Filters</Button>
          </template>
          <template #default>
            <div class="w-64 p-3">
              <Select :options="options" aria-label="Status" placeholder="Any status" />
            </div>
          </template>
        </Popover>
      </div>
    `,
  }),
};

/** The panel escapes a card that clips its overflow. */
export const InClippedCard: Story = {
  render: () => ({
    components: { Popover, Button, FilterContent },
    setup: () => {
      openOnMount();
      return {};
    },
    template: `
      <div class="bg-surface p-4">
        <div class="border-border bg-background h-24 w-72 overflow-hidden rounded-lg border p-4">
          <p class="text-body-sm text-muted mb-2">Products</p>
          <Popover role="dialog" aria-label="Filters" haspopup="dialog">
            <template #trigger="{ attrs }">
              <Button variant="outline" size="sm" v-bind="attrs">Filters</Button>
            </template>
            <template #default="{ close }">
              <FilterContent @apply="close" />
            </template>
          </Popover>
        </div>
      </div>
    `,
  }),
};

/** A 20rem container: the panel is teleported, so a narrow ancestor never clips it. */
export const Narrow: Story = {
  render: () => ({
    components: { Popover, Button, FilterContent },
    setup: () => {
      openOnMount();
      return {};
    },
    template: `
      <div class="w-80 border-border border p-4">
        <Popover role="dialog" aria-label="Filters" haspopup="dialog">
          <template #trigger="{ attrs }">
            <Button variant="outline" v-bind="attrs">Filters</Button>
          </template>
          <template #default="{ close }">
            <FilterContent @apply="close" />
          </template>
        </Popover>
      </div>
    `,
  }),
};

/** Forced colours: the panel keeps its border once every fill is replaced by the system palette. */
export const ForcedColors: Story = {
  parameters: { eldra: { forcedColors: true } },
  render: () => ({
    components: { Popover, Button, FilterContent },
    setup: () => {
      openOnMount();
      return {};
    },
    template: `
      <div class="p-16">
        <Popover role="dialog" aria-label="Filters" haspopup="dialog">
          <template #trigger="{ attrs }">
            <Button variant="outline" v-bind="attrs">Filters</Button>
          </template>
          <template #default="{ close }">
            <FilterContent @apply="close" />
          </template>
        </Popover>
      </div>
    `,
  }),
};
