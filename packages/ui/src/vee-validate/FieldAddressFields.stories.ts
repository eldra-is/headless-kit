import type { EldraAddressLookup, EldraAddressSuggestion } from '@eldrajs/sdk';
import type { Meta, StoryObj } from '@storybook/vue3-vite';
import Button from '../components/button/Button.vue';
import FieldWrapper from '../components/field-wrapper/FieldWrapper.vue';
import { defineValidationRules } from './defineRules';
import FieldAddressFields from './FieldAddressFields.vue';
import FieldInput from './FieldInput.vue';
import Form from './Form.vue';

defineValidationRules();

/**
 * The fields closed; the suggestion panel opens on a real interaction (type "lau" into the address,
 * or "600" into the postcode). Validation, the autofill into the form and `axe` are covered by
 * `__tests__/fieldAddressFields.spec.ts`.
 */
const meta = {
  title: 'Forms/FieldAddressFields',
  component: FieldAddressFields,
  tags: ['autodocs'],
  argTypes: {
    lookup: { table: { disable: true } },
    countries: { table: { disable: true } },
    messages: { table: { disable: true } },
    classes: { table: { disable: true } },
    rules: { table: { disable: true } },
    ruleMessages: { table: { disable: true } },
    names: { table: { disable: true } },
  },
  parameters: {
    docs: {
      description: {
        component: [
          '`AddressFields` inside a `Form`: country, street, postcode and town, each a field at its',
          'own path of the form (`names`), with its own `rules` and `ruleMessages`. The values, the',
          'messages and the `*` are the form’s and the rules’, so it takes no models, `errors` or',
          '`required`. The autofill writes the postcode and the town into the form.',
          '',
          '**Slot**: the default slot goes after the street (a second address line).',
          '**Parts**: `root` and `place`, as `AddressFields`.',
        ].join('\n'),
      },
    },
  },
} satisfies Meta<typeof FieldAddressFields>;

export default meta;
type Story = StoryObj<typeof meta>;

const TOWNS: Record<string, string> = { '101': 'Reykjavík', '201': 'Kópavogur', '600': 'Akureyri' };
const REGISTER: EldraAddressSuggestion[] = [
  { street: 'Laugavegur 1', postcode: '101', city: 'Reykjavík' },
  { street: 'Laugavegur 10', postcode: '101', city: 'Reykjavík' },
  { street: 'Bæjarlind 1', postcode: '201', city: 'Kópavogur' },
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

const RULES = { street: 'required|max:255', postcode: 'required|max:20', city: 'required' };

export const Default: Story = {
  args: { lookup, countries: COUNTRIES, rules: RULES },
  render: (args) => ({
    components: { Form, FieldAddressFields, FieldWrapper, FieldInput, Button },
    setup: () => ({ args, initial: { country: 'IS', street: '', postcode: '', city: '' } }),
    template: `
      <div class="max-w-xl">
        <Form layout="two" aria-label="Delivery address" :initial-values="initial">
          <FieldAddressFields v-bind="args">
            <FieldWrapper label="Apartment, floor" optional>
              <FieldInput name="line2" autocomplete="address-line2" />
            </FieldWrapper>
          </FieldAddressFields>
          <template #actions>
            <Button variant="primary" type="submit" label="Save" />
          </template>
        </Form>
      </div>
    `,
  }),
};

/** One country, no lookup: three plain fields and no country field. */
export const OneCountryWithoutLookup: Story = {
  ...Default,
  args: { countries: [{ value: 'IS', label: 'Iceland' }], rules: RULES },
};

/** Submitted empty: every required field says so in its own words. */
export const WithErrors: Story = {
  args: {
    lookup,
    countries: COUNTRIES,
    rules: RULES,
    ruleMessages: {
      street: { required: 'Enter an address.' },
      postcode: { required: 'Enter a postcode.' },
      city: { required: 'Enter a town.' },
    },
  },
  render: (args) => ({
    components: { Form, FieldAddressFields, Button },
    setup: () => ({ args }),
    mounted() {
      (this.$el as HTMLElement).querySelector('form')?.requestSubmit();
    },
    template: `
      <div class="max-w-xl">
        <Form layout="two" aria-label="Delivery address" :focus-on-invalid="false">
          <FieldAddressFields v-bind="args" />
          <template #actions>
            <Button variant="primary" type="submit" label="Save" />
          </template>
        </Form>
      </div>
    `,
  }),
};

export const Disabled: Story = {
  ...Default,
  args: { lookup, countries: COUNTRIES, disabled: true, rules: RULES },
};
