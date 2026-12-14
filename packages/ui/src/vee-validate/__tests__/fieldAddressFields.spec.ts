import { flushPromises } from '@vue/test-utils';
import type { EldraAddressLookup } from '@eldrajs/sdk';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { h } from 'vue';
import Button from '../../components/button/Button.vue';
import FieldWrapper from '../../components/field-wrapper/FieldWrapper.vue';
import { MESSAGES_KEY } from '../../composables/useMessages';
import { isIS } from '../../messages/is-IS';
import { axe } from '../../test/axe';
import { mountWith } from '../../test/mount';
import { defineValidationRules } from '../defineRules';
import FieldAddressFields from '../FieldAddressFields.vue';
import FieldInput from '../FieldInput.vue';
import Form from '../Form.vue';

beforeAll(() => defineValidationRules());

afterEach(() => {
  document.body.innerHTML = '';
  vi.useRealTimers();
});

const TOWNS: Record<string, string> = { '101': 'Reykjavík', '600': 'Akureyri' };
const lookup: EldraAddressLookup = {
  lookupPostcode: async (country, code) =>
    country === 'IS' && TOWNS[code] ? { city: TOWNS[code]! } : null,
  suggestAddresses: async (country, text) =>
    country === 'IS' && text.trim().toLowerCase().startsWith('lau')
      ? [{ street: 'Laugavegur 1', postcode: '101', city: 'Reykjavík' }]
      : [],
};

const COUNTRIES = [
  { value: 'IS', label: 'Iceland' },
  { value: 'DK', label: 'Denmark' },
];

const NAMES = {
  country: 'countryCode',
  street: 'addressLine1',
  postcode: 'postalCode',
  city: 'city',
};

function mountAddress(
  props: Record<string, unknown> = {},
  formProps: Record<string, unknown> = {}
) {
  const submitted: Record<string, unknown>[] = [];
  const wrapper = mountWith(Form, {
    props: {
      ariaLabel: 'Address',
      initialValues: { countryCode: 'IS', addressLine1: '', postalCode: '', city: '' },
      onSubmit: (values: Record<string, unknown>) => submitted.push(values),
      ...formProps,
    },
    slots: {
      default: () =>
        h(FieldAddressFields, { countries: COUNTRIES, lookup, names: NAMES, ...props }, () =>
          h(FieldWrapper, { label: 'Apartment' }, () => h(FieldInput, { name: 'addressLine2' }))
        ),
      actions: () => h(Button, { variant: 'primary', type: 'submit' }, () => 'Save'),
    },
  });
  return { wrapper, submitted };
}

const field = (name: string) => document.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;
const marks = () => document.querySelectorAll('[data-part="requiredMark"]').length;

async function type(name: string, text: string) {
  const input = field(name);
  input.focus();
  input.value = text;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  await vi.advanceTimersByTimeAsync(300);
  await flushPromises();
}

const RULES = {
  street: 'required|max:255',
  postcode: 'required|max:20',
  city: 'required',
};

describe('FieldAddressFields', () => {
  it('lays out the four fields at the form’s paths, with the slot after the street, axe-clean', async () => {
    mountAddress({ rules: RULES });
    await flushPromises();
    const names = [...document.querySelectorAll('input[name]')].map(
      (input) => (input as HTMLInputElement).name
    );
    expect(names).toEqual(
      expect.arrayContaining(['addressLine1', 'addressLine2', 'postalCode', 'city'])
    );
    expect(names.indexOf('addressLine2')).toBeGreaterThan(names.indexOf('addressLine1'));
    expect(names.indexOf('addressLine2')).toBeLessThan(names.indexOf('postalCode'));
    expect(field('addressLine1').getAttribute('autocomplete')).toBe('address-line1');
    expect(field('postalCode').getAttribute('autocomplete')).toBe('postal-code');
    expect(field('city').getAttribute('autocomplete')).toBe('address-level2');
    expect(document.querySelector('[data-testid="address-country"]')).not.toBeNull();
    expect(await axe(document.body)).toHaveNoViolations();
  });

  it('takes each field’s required and maxlength from its rules', async () => {
    mountAddress({ rules: RULES });
    await flushPromises();
    expect(marks()).toBe(3);
    expect(field('addressLine1').required).toBe(true);
    expect(field('postalCode').maxLength).toBe(20);
  });

  it('shows a field’s message once it is left, blocks the submit, and has no axe violations', async () => {
    const { submitted } = mountAddress({
      rules: RULES,
      ruleMessages: { city: { required: 'Enter your town.' } },
    });
    await flushPromises();
    const city = field('city');
    city.focus();
    city.dispatchEvent(new Event('blur'));
    await flushPromises();
    expect(document.body.textContent).toContain('Enter your town.');
    expect(city.getAttribute('aria-invalid')).toBe('true');

    document.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await flushPromises();
    expect(submitted).toEqual([]);
    expect(await axe(document.body)).toHaveNoViolations();
  });

  it('fills in the town of a whole postcode into the form, and submits the form’s values', async () => {
    vi.useFakeTimers();
    const { submitted } = mountAddress({ rules: RULES });
    await type('addressLine1', 'Hafnarstræti 5');
    await type('postalCode', '600');
    expect(field('city').value).toBe('Akureyri');
    vi.useRealTimers();
    document.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    await flushPromises();
    expect(submitted[0]).toMatchObject({
      countryCode: 'IS',
      addressLine1: 'Hafnarstræti 5',
      postalCode: '600',
      city: 'Akureyri',
    });
  });

  it('shows the server’s message for a field at its path', async () => {
    mountAddress({ rules: RULES }, { apiErrors: { postalCode: 'No such postcode.' } });
    await flushPromises();
    expect(document.body.textContent).toContain('No such postcode.');
    expect(field('postalCode').getAttribute('aria-invalid')).toBe('true');
  });

  it('has no country field for one country, and a plain street without a lookup', async () => {
    mountAddress({ countries: [COUNTRIES[0]], lookup: null });
    await flushPromises();
    expect(document.querySelector('[data-testid="address-country"]')).toBeNull();
    expect(field('addressLine1').getAttribute('role')).toBeNull();
  });

  it('labels the fields in Icelandic from the package’s messages', async () => {
    mountWith(Form, {
      props: { ariaLabel: 'Heimilisfang' },
      slots: { default: () => h(FieldAddressFields, { countries: COUNTRIES }) },
      global: { provide: { [MESSAGES_KEY]: isIS } },
    });
    await flushPromises();
    const labels = [...document.querySelectorAll('label')].map((label) =>
      label.textContent?.trim()
    );
    expect(labels).toEqual(
      expect.arrayContaining([isIS.addressStreet, isIS.addressPostcode, isIS.addressCity])
    );
  });
});
