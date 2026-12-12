import type { EldraAddressLookup, EldraAddressSuggestion } from '@eldrajs/sdk';
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import { reactive } from 'vue';
import FormLayout from '../form-layout/FormLayout.vue';
import Input from '../input/Input.vue';
import FieldWrapper from '../field-wrapper/FieldWrapper.vue';
import AddressFields from './AddressFields.vue';

/**
 * The stories render the fields closed; the suggestion panel opens on a real interaction (type
 * "lau" or "bæj" into the address, or "600" into the postcode). The open panel, the keyboard and
 * `axe` are covered by `__tests__/addressFields.spec.ts`.
 */
const meta = {
  title: 'Forms/AddressFields',
  component: AddressFields,
  tags: ['autodocs'],
  argTypes: {
    lookup: { table: { disable: true } },
    countries: { table: { disable: true } },
    messages: { table: { disable: true } },
    classes: { table: { disable: true } },
  },
  parameters: {
    docs: {
      description: {
        component: [
          'A delivery address in four fields: country, street, postcode and town. Given `lookup`',
          "(`createAddressLookup` from `@eldrajs/sdk`), the street offers the register's addresses,",
          'a picked address fills in its postcode and a whole postcode fills in its town, as in',
          "Eldra's hosted checkout. Nothing is written over what was typed by hand.",
          '',
          '**Models**: `v-model:country`, `v-model:street`, `v-model:postcode`, `v-model:city`.',
          '**Slot**: the default slot goes after the street (a second address line).',
          '**Parts**: `root` (the grid, spanning every column of a `FormLayout`) and `place` (the',
          'postcode and town row).',
        ].join('\n'),
      },
    },
  },
} satisfies Meta<typeof AddressFields>;

export default meta;
type Story = StoryObj<typeof meta>;

const TOWNS: Record<string, string> = {
  '101': 'Reykjavík',
  '105': 'Reykjavík',
  '201': 'Kópavogur',
  '600': 'Akureyri',
};
const REGISTER: EldraAddressSuggestion[] = [
  { street: 'Laugavegur', postcode: '101', city: 'Reykjavík' },
  { street: 'Laugavegur 1', postcode: '101', city: 'Reykjavík' },
  { street: 'Laugavegur 10', postcode: '101', city: 'Reykjavík' },
  { street: 'Laugarnesvegur 3', postcode: '105', city: 'Reykjavík' },
  { street: 'Bæjarlind 1', postcode: '201', city: 'Kópavogur' },
  { street: 'Bæjarlind 8', postcode: '201', city: 'Kópavogur' },
  { street: 'Hafnarstræti 5', postcode: '600', city: 'Akureyri' },
];

/** The SDK's two reads over a small fixed register, so the story needs no network. */
const lookup: EldraAddressLookup = {
  lookupPostcode: async (country, code) =>
    country === 'IS' && TOWNS[code.trim()] ? { city: TOWNS[code.trim()]! } : null,
  suggestAddresses: async (country, text) => {
    const typed = text.trim().toLowerCase();
    if (country !== 'IS' || typed.length < 3) return [];
    return REGISTER.filter(({ street }) => street.toLowerCase().startsWith(typed));
  },
};

const COUNTRIES = [
  { value: 'IS', label: 'Iceland' },
  { value: 'DK', label: 'Denmark' },
  { value: 'NO', label: 'Norway' },
];

export const Default: Story = {
  args: { lookup, countries: COUNTRIES },
  render: (args) => ({
    components: { AddressFields, FormLayout, FieldWrapper, Input },
    setup: () => {
      const form = reactive({ country: 'IS', street: '', line2: '', postcode: '', city: '' });
      return { args, form };
    },
    template: `
      <div class="max-w-xl">
        <FormLayout layout="two" aria-label="Delivery address">
          <AddressFields v-bind="args" v-model:country="form.country" v-model:street="form.street"
            v-model:postcode="form.postcode" v-model:city="form.city">
            <FieldWrapper label="Apartment, floor" optional>
              <Input v-model="form.line2" name="line2" autocomplete="address-line2" />
            </FieldWrapper>
          </AddressFields>
        </FormLayout>
      </div>
    `,
  }),
};

/** One country: no country field. */
export const OneCountry: Story = {
  args: { lookup, countries: [{ value: 'IS', label: 'Iceland' }] },
};

/** Without `lookup`: four plain fields. */
export const WithoutLookup: Story = {
  args: { countries: COUNTRIES },
};

export const WithErrors: Story = {
  args: {
    lookup,
    required: true,
    errors: { street: 'Enter an address.', postcode: 'Enter a postcode.', city: 'Enter a town.' },
  },
};

export const Disabled: Story = {
  args: {
    lookup,
    countries: COUNTRIES,
    disabled: true,
    street: 'Laugavegur 1',
    postcode: '101',
    city: 'Reykjavík',
  },
};
