import { flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { h, type Component } from 'vue';
import CurrencyInput from '../../components/currency-input/CurrencyInput.vue';
import FieldWrapper from '../../components/field-wrapper/FieldWrapper.vue';
import FieldPhoneInput from '../../phone/vee-validate/FieldPhoneInput.vue';
import { mountWith } from '../../test/mount';
import FieldAutocomplete from '../FieldAutocomplete.vue';
import FieldCheckbox from '../FieldCheckbox.vue';
import FieldCurrencyInput from '../FieldCurrencyInput.vue';
import FieldInput from '../FieldInput.vue';
import FieldMultiSelect from '../FieldMultiSelect.vue';
import FieldSearchBar from '../FieldSearchBar.vue';
import FieldSelect from '../FieldSelect.vue';
import FieldTextarea from '../FieldTextarea.vue';
import FieldUnitInput from '../FieldUnitInput.vue';
import Form from '../Form.vue';

/**
 * Vue casts an absent boolean prop to `false`. A `Field*` declares every prop of the control it
 * wraps, so without a default of its own it handed the control `required: false`, `teleport:
 * false` and the like, which overrode the control's own default and the `FieldWrapper`'s
 * `required`. Each test leaves the prop unset and checks the control's own answer is the one shown.
 */

afterEach(() => {
  document.body.innerHTML = '';
});

const OPTIONS = [
  { value: 'a', label: 'A' },
  { value: 'b', label: 'B' },
];

/** The control, unset props and all, in a `FieldWrapper` marked required, inside a `Form`. */
function inRequiredWrapper(component: Component, props: Record<string, unknown>) {
  return mountWith(Form, {
    props: { ariaLabel: 'Test form' },
    slots: {
      default: () => h(FieldWrapper, { label: 'Field', required: true }, () => h(component, props)),
    },
  });
}

const input = () => document.querySelector<HTMLInputElement>('input')!;

describe('a Field leaves an unset boolean to the control it wraps', () => {
  it('FieldInput: the wrapper’s required, the number keypad and the search clear button', async () => {
    inRequiredWrapper(FieldInput, { name: 'a' });
    await flushPromises();
    expect(input().required).toBe(true);
    document.body.innerHTML = '';

    mountWith(FieldInput, { props: { name: 'n', type: 'number', 'aria-label': 'N' } });
    expect(input().getAttribute('inputmode')).toBe('numeric');
    document.body.innerHTML = '';

    const search = mountWith(Form, {
      props: { ariaLabel: 'Test form', initialValues: { q: 'boots' } },
      slots: { default: () => h(FieldInput, { name: 'q', type: 'search', 'aria-label': 'Q' }) },
    });
    await flushPromises();
    expect(search.find('[data-part="clearButton"]').exists()).toBe(true);
  });

  it('FieldAutocomplete: the wrapper’s required', async () => {
    inRequiredWrapper(FieldAutocomplete, { name: 'a', suggestions: [] });
    await flushPromises();
    expect(input().required).toBe(true);
  });

  it('FieldTextarea: the wrapper’s required', async () => {
    inRequiredWrapper(FieldTextarea, { name: 'a' });
    await flushPromises();
    expect(document.querySelector('textarea')!.required).toBe(true);
  });

  it('FieldCheckbox: the wrapper’s required', async () => {
    inRequiredWrapper(FieldCheckbox, { name: 'a', id: 'a' });
    await flushPromises();
    expect(input().required).toBe(true);
  });

  it('FieldSelect: the wrapper’s required', async () => {
    inRequiredWrapper(FieldSelect, { name: 'a', options: OPTIONS });
    await flushPromises();
    expect(document.querySelector('[aria-haspopup="listbox"]')!.getAttribute('aria-required')).toBe(
      'true'
    );
  });

  it('FieldMultiSelect: the wrapper’s required', async () => {
    inRequiredWrapper(FieldMultiSelect, { name: 'a', options: OPTIONS });
    await flushPromises();
    expect(document.querySelector('[aria-haspopup="listbox"]')!.getAttribute('aria-required')).toBe(
      'true'
    );
  });

  it('FieldUnitInput: the wrapper’s required', async () => {
    inRequiredWrapper(FieldUnitInput, { name: 'a', unit: 'kilogram' });
    await flushPromises();
    expect(document.querySelector<HTMLInputElement>('input:not([type="hidden"])')!.required).toBe(
      true
    );
  });

  it('FieldCurrencyInput, and CurrencyInput itself: the wrapper’s required', async () => {
    inRequiredWrapper(FieldCurrencyInput, { name: 'a', currency: 'ISK' });
    await flushPromises();
    expect(document.querySelector<HTMLInputElement>('input:not([type="hidden"])')!.required).toBe(
      true
    );
    document.body.innerHTML = '';

    mountWith(FieldWrapper, {
      props: { label: 'Amount', required: true, error: 'Enter an amount.' },
      slots: { default: () => h(CurrencyInput, { currency: 'ISK' }) },
    });
    const bare = document.querySelector<HTMLInputElement>('input:not([type="hidden"])')!;
    expect(bare.required).toBe(true);
    expect(bare.getAttribute('aria-invalid')).toBe('true');
  });

  it('FieldPhoneInput: the wrapper’s required and the example number as placeholder', async () => {
    inRequiredWrapper(FieldPhoneInput, { name: 'a', defaultCountry: 'IS' });
    await flushPromises();
    const phone = document.querySelector<HTMLInputElement>('input[type="tel"]')!;
    expect(phone.required).toBe(true);
    expect(phone.placeholder).not.toBe('');
  });

  it('FieldSearchBar: the / shortcut is on, as SearchBar’s own default', async () => {
    mountWith(Form, {
      props: { ariaLabel: 'Test form' },
      slots: { default: () => h(FieldSearchBar, { name: 'q', label: 'Search' }) },
    });
    await flushPromises();
    expect(document.querySelector('[aria-keyshortcuts="/"]')).not.toBeNull();
  });
});
