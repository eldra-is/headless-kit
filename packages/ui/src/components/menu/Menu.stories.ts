import { IconArchive, IconDots, IconPencil, IconTrash } from '@tabler/icons-vue';
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import Button from '../button/Button.vue';
import Menu from './Menu.vue';
import MenuItem from './MenuItem.vue';

const meta = {
  title: 'Overlays/Menu',
  component: Menu,
  tags: ['autodocs'],
  argTypes: {
    classes: { table: { disable: true } },
  },
  parameters: {
    docs: {
      description: {
        component: [
          'A menu of actions on a button: an account menu, "more actions" on a row.',
          'To pick a value use `Select`, to search a list `Autocomplete`, for site links `NavMenu`.',
          '',
          "**Parts** (`data-part`; all but `MenuItem`'s `root` are `classes` keys): `Menu` has `trigger`",
          '(your own element), `panel` and `list`; `class` lands on the panel. `MenuItem` has `root`,',
          '`icon` and `label`.',
          '',
          "**The trigger is yours**, as with `Popover`: put the `trigger` slot's `attrs` on a `Button`.",
          'An icon-only trigger needs a `label`, which also names the menu.',
          '',
          '**Keyboard**: `Enter`, `Space` and `ArrowDown` open on the first item, `ArrowUp` on the',
          'last. The arrows move and wrap, `Home` and `End` jump, `Esc` closes back to the trigger and',
          '`Tab` closes and moves on. In a `Popover` or a `Dialog`, `Esc` closes the menu only.',
          '',
          'A long menu scrolls, at the same height as a `Select` panel',
          '(`--eldra-select-panel-max-height`, default `20rem`).',
        ].join('\n'),
      },
    },
  },
} satisfies Meta<typeof Menu>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => ({
    components: { Button, Menu, MenuItem },
    template: `
      <div class="p-16">
        <Menu model-value>
          <template #trigger="{ attrs }">
            <Button variant="outline" v-bind="attrs">Account</Button>
          </template>
          <MenuItem label="Profile" />
          <MenuItem label="Settings" />
          <MenuItem label="Sign out" />
        </Menu>
      </div>
    `,
  }),
};

export const Items: Story = {
  render: () => ({
    components: { Button, Menu, MenuItem },
    setup: () => ({ IconArchive, IconDots, IconPencil, IconTrash }),
    template: `
      <div class="p-16">
        <Menu model-value>
          <template #trigger="{ attrs }">
            <Button variant="ghost" icon-only :icon="IconDots" label="More actions" v-bind="attrs" />
          </template>
          <MenuItem label="Rename" :icon="IconPencil" />
          <MenuItem label="Archive" :icon="IconArchive" disabled />
          <MenuItem label="Delete" :icon="IconTrash" tone="danger" />
        </Menu>
      </div>
    `,
  }),
};

export const Scrolling: Story = {
  render: () => ({
    components: { Button, Menu, MenuItem },
    template: `
      <div class="p-16">
        <Menu model-value>
          <template #trigger="{ attrs }">
            <Button variant="outline" v-bind="attrs">Export</Button>
          </template>
          <MenuItem v-for="year in 15" :key="year" :label="'Export ' + (2027 - year)" />
        </Menu>
      </div>
    `,
  }),
};

/** For a trigger near the right edge, such as the last cell of a row. */
export const BottomEnd: Story = {
  render: () => ({
    components: { Button, Menu, MenuItem },
    setup: () => ({ IconDots }),
    template: `
      <div class="flex justify-end p-16">
        <Menu model-value placement="bottom-end">
          <template #trigger="{ attrs }">
            <Button variant="ghost" icon-only :icon="IconDots" label="More actions" v-bind="attrs" />
          </template>
          <MenuItem label="Rename" />
          <MenuItem label="Duplicate" />
        </Menu>
      </div>
    `,
  }),
};
