import { flushPromises } from '@vue/test-utils';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { h, ref, type VNode } from 'vue';
import Button from '../../components/button/Button.vue';
import FieldWrapper from '../../components/field-wrapper/FieldWrapper.vue';
import { LOCALE_KEY } from '../../composables/useLocale';
import { MESSAGES_KEY } from '../../composables/useMessages';
import { isIS } from '../../messages/is-IS';
import { axe } from '../../test/axe';
import { mountWith } from '../../test/mount';
import { defineValidationRules } from '../defineRules';
import FieldCheckboxGroup from '../FieldCheckboxGroup.vue';
import FieldInput from '../FieldInput.vue';
import FieldRadioGroup from '../FieldRadioGroup.vue';
import FieldSelect from '../FieldSelect.vue';
import FieldTextarea from '../FieldTextarea.vue';
import Form from '../Form.vue';

beforeAll(() => defineValidationRules());

afterEach(() => {
  document.body.innerHTML = '';
});

type SlotProps = { errors: Record<string, string> };

function mountForm(
  fields: (slot: SlotProps) => VNode | VNode[],
  props: Record<string, unknown> = {},
  options: Record<string, unknown> = {}
) {
  const submitted: unknown[] = [];
  const invalid: unknown[] = [];
  const wrapper = mountWith(Form, {
    props: {
      ariaLabel: 'Test form',
      onSubmit: (values: unknown) => submitted.push(values),
      onInvalid: (errors: unknown) => invalid.push(errors),
      ...props,
    },
    slots: {
      default: fields,
      actions: () => h(Button, { variant: 'primary', type: 'submit' }, () => 'Send'),
    },
    ...options,
  });
  return { wrapper, submitted, invalid };
}

const mark = () => document.querySelector('[data-part="requiredMark"]');
const errorText = () => document.querySelector('[data-part="error"]')?.textContent?.trim();

async function leave(input: HTMLInputElement | HTMLTextAreaElement, value: string) {
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('blur'));
  await flushPromises();
}

describe('a Field reads required from its rules', () => {
  it('shows the wrapper’s mark and sets native required from rules="required" alone', async () => {
    mountForm((slot) =>
      h(
        FieldWrapper,
        { label: 'Email', error: slot.errors.email },
        { default: () => h(FieldInput, { name: 'email', rules: 'required|email' }) }
      )
    );
    await flushPromises();
    expect(mark()).not.toBeNull();
    expect(document.querySelector('input')!.required).toBe(true);
  });

  it('reads it from an object naming required, and not from one without', async () => {
    mountForm(() => [
      h(FieldWrapper, { label: 'Name' }, () =>
        h(FieldInput, { name: 'name', rules: { required: true, max: 80 } })
      ),
      h(FieldWrapper, { label: 'Company' }, () =>
        h(FieldInput, { name: 'company', rules: { max: 80 } })
      ),
    ]);
    await flushPromises();
    const [name, company] = document.querySelectorAll('input');
    expect(name!.required).toBe(true);
    expect(company!.required).toBe(false);
    expect(document.querySelectorAll('[data-part="requiredMark"]')).toHaveLength(1);
  });

  it('marks a standalone field’s own control, with no wrapper to draw a mark', async () => {
    mountForm(() => h(FieldInput, { name: 'code', 'aria-label': 'Code', rules: 'required' }));
    await flushPromises();
    expect(document.querySelector('input')!.required).toBe(true);
  });

  it('marks a select and a radio group, whose required answer differs from an input’s', async () => {
    const options = [
      { value: 'a', label: 'A' },
      { value: 'b', label: 'B' },
    ];
    mountForm(() => [
      h(FieldWrapper, { label: 'Size' }, () =>
        h(FieldSelect, { name: 'size', options, rules: 'required' })
      ),
      h(FieldWrapper, { label: 'Colour', group: true }, () =>
        h(FieldRadioGroup, { name: 'colour', options, rules: 'required' })
      ),
      h(FieldWrapper, { label: 'Extras', group: true }, () =>
        h(FieldCheckboxGroup, { name: 'extras', legend: 'Extras', options, rules: 'required' })
      ),
    ]);
    await flushPromises();
    expect(document.querySelectorAll('[data-part="requiredMark"]')).toHaveLength(3);
    expect(document.querySelector('[aria-haspopup="listbox"]')?.getAttribute('aria-required')).toBe(
      'true'
    );
    expect(document.querySelector<HTMLInputElement>('input[type="radio"]')!.required).toBe(true);
  });

  it('keeps the mark off with requiredMark false, the field still required', async () => {
    mountForm(() =>
      h(FieldWrapper, { label: 'Email', requiredMark: false }, () =>
        h(FieldInput, { name: 'email', rules: 'required|email' })
      )
    );
    await flushPromises();
    expect(mark()).toBeNull();
    expect(document.querySelector('input')!.required).toBe(true);
  });

  it('never reads required false on the wrapper as "hide the mark" over a required field', async () => {
    mountForm(() =>
      h(FieldWrapper, { label: 'Email', required: false }, () =>
        h(FieldInput, { name: 'email', rules: 'required|email' })
      )
    );
    await flushPromises();
    expect(mark()).not.toBeNull();
  });

  it('draws the mark with requiredMark true for a field checked another way', async () => {
    mountForm(() =>
      h(FieldWrapper, { label: 'Code', requiredMark: true }, () =>
        h(FieldInput, { name: 'code', rules: (value: unknown) => Boolean(value) || 'Enter it' })
      )
    );
    await flushPromises();
    expect(mark()).not.toBeNull();
    expect(document.querySelector('input')!.required).toBe(false);
  });

  it('lets a function rule say nothing about required', async () => {
    mountForm(() =>
      h(FieldWrapper, { label: 'Note' }, () =>
        h(FieldInput, { name: 'note', rules: (value: unknown) => Boolean(value) || 'Write one.' })
      )
    );
    await flushPromises();
    expect(mark()).toBeNull();
    expect(document.querySelector('input')!.required).toBe(false);
  });

  it('drops the mark when the rules stop naming required', async () => {
    const rules = ref('required');
    mountForm(() =>
      h(FieldWrapper, { label: 'Email' }, () =>
        h(FieldInput, { name: 'email', rules: rules.value })
      )
    );
    await flushPromises();
    expect(mark()).not.toBeNull();
    rules.value = 'email';
    await flushPromises();
    expect(mark()).toBeNull();
    expect(document.querySelector('input')!.required).toBe(false);
  });
});

describe('a Field reads maxlength from a max rule', () => {
  it('sets maxlength on a text input and a text area', async () => {
    mountForm(() => [
      h(FieldWrapper, { label: 'Name' }, () => h(FieldInput, { name: 'name', rules: 'max:80' })),
      h(FieldWrapper, { label: 'Message' }, () =>
        h(FieldTextarea, { name: 'message', rules: { required: true, max: 2000 } })
      ),
    ]);
    await flushPromises();
    expect(document.querySelector('input')!.getAttribute('maxlength')).toBe('80');
    expect(document.querySelector('textarea')!.getAttribute('maxlength')).toBe('2000');
  });

  it('sets none without one', async () => {
    mountForm(() =>
      h(FieldWrapper, { label: 'Name' }, () => h(FieldInput, { name: 'name', rules: 'required' }))
    );
    await flushPromises();
    expect(document.querySelector('input')!.hasAttribute('maxlength')).toBe(false);
  });
});

describe('a kit rule’s message', () => {
  function emailField(extra: Record<string, unknown> = {}) {
    return (slot: SlotProps) =>
      h(FieldWrapper, { label: 'Email', error: slot.errors.email }, () =>
        h(FieldInput, { name: 'email', rules: 'required|email', ...extra })
      );
  }

  it('shows in words when the field is left, before any submit, and blocks the submit', async () => {
    const { wrapper, submitted } = mountForm(emailField());
    const input = document.querySelector('input')!;
    await leave(input, 'nope');
    expect(errorText()).toBe('Enter a valid email address.');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(await axe(wrapper.element)).toHaveNoViolations();

    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(submitted).toEqual([]);
  });

  it('takes the field’s own words for one rule', async () => {
    mountForm(emailField({ ruleMessages: { email: 'That does not look like an address.' } }));
    await leave(document.querySelector('input')!, 'nope');
    expect(errorText()).toBe('That does not look like an address.');
  });

  it('is Icelandic under the Icelandic messages, numbers in the Icelandic format', async () => {
    mountForm(
      (slot) =>
        h(FieldWrapper, { label: 'Fjöldi', error: slot.errors.count }, () =>
          h(FieldInput, { name: 'count', rules: 'required|min_value:2.5' })
        ),
      {},
      { global: { provide: { [MESSAGES_KEY]: isIS, [LOCALE_KEY]: 'is-IS' } } }
    );
    const input = document.querySelector('input')!;
    await leave(input, '');
    expect(errorText()).toBe('Þennan reit þarf að fylla út.');
    await leave(input, '1');
    expect(errorText()).toBe('Talan má ekki vera lægri en 2,5.');
  });

  it('reaches the summary and the invalid event in words, never as a token', async () => {
    const { wrapper, invalid } = mountForm(emailField());
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(invalid).toEqual([{ email: 'This field is required.' }]);
    expect(document.querySelector('[role="alert"]')?.textContent).toContain(
      'This field is required.'
    );
    expect(document.body.innerHTML).not.toContain('eldra-rule');
  });
});

describe('a list of rules', () => {
  const noZero = (value: unknown) => !String(value).includes('0') || 'No zeros, please.';

  it('mixes named rules with a function, in order, and still says required and maxlength', async () => {
    const { submitted, wrapper } = mountForm((slot) =>
      h(FieldWrapper, { label: 'Code', error: slot.errors.code }, () =>
        h(FieldInput, { name: 'code', rules: [{ required: true, max: 4 }, noZero] })
      )
    );
    await flushPromises();
    const input = document.querySelector('input')!;
    expect(mark()).not.toBeNull();
    expect(input.required).toBe(true);
    expect(input.getAttribute('maxlength')).toBe('4');

    await leave(input, '');
    expect(errorText()).toBe('This field is required.');
    await leave(input, '12345');
    expect(errorText()).toBe('Enter no more than 4 characters.');
    await leave(input, '1203');
    expect(errorText()).toBe('No zeros, please.');
    await leave(input, '1234');
    expect(errorText()).toBeUndefined();

    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(submitted).toEqual([{ code: '1234' }]);
  });

  it('runs the next rule after a function answers something truthy that is not true', async () => {
    const truthy = () => 1 as unknown as true;
    const { submitted, wrapper } = mountForm((slot) =>
      h(FieldWrapper, { label: 'Email', error: slot.errors.email }, () =>
        h(FieldInput, { name: 'email', rules: [truthy, 'email'] })
      )
    );
    await leave(document.querySelector('input')!, 'nope');
    expect(errorText()).toBe('Enter a valid email address.');

    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(submitted).toEqual([]);
  });
});

describe('Form', () => {
  it('renders novalidate, so a rule’s native required never stops the submit with a bubble', () => {
    mountForm(() => h(FieldInput, { name: 'a', 'aria-label': 'A', rules: 'required' }));
    expect(document.querySelector('form')!.noValidate).toBe(true);
  });

  it('leaves focus alone on a refused submit with focusOnInvalid false', async () => {
    const { wrapper } = mountForm(
      () => h(FieldInput, { name: 'a', 'aria-label': 'A', rules: 'required' }),
      { focusOnInvalid: false }
    );
    const button = document.querySelector('button')!;
    button.focus();
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    await flushPromises();
    expect(document.activeElement).toBe(button);
  });

  it('draws no field summary with summary false, the field’s own message standing alone', async () => {
    const { wrapper } = mountForm(
      (slot) =>
        h(FieldWrapper, { label: 'Email', error: slot.errors.email }, () =>
          h(FieldInput, { name: 'email', rules: 'required' })
        ),
      { summary: false }
    );
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    expect(errorText()).toBe('This field is required.');
    expect(document.querySelector('[role="alert"]')).toBeNull();
  });

  it('shows the server’s form-wide messages in the summary box, with or without field errors', async () => {
    const { wrapper } = mountForm(() => h(FieldInput, { name: 'a', 'aria-label': 'A' }), {
      formErrors: ['The service is down. Try again in a minute.'],
      summary: false,
    });
    await flushPromises();
    const alert = document.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain('The service is down. Try again in a minute.');
    expect(await axe(wrapper.element)).toHaveNoViolations();

    await wrapper.setProps({ formErrors: [] });
    expect(document.querySelector('[role="alert"]')).toBeNull();
  });

  it('shows two equal form-wide messages as two, and updates them without a stale one', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { wrapper } = mountForm(() => h(FieldInput, { name: 'a', 'aria-label': 'A' }), {
      formErrors: ['Down.', 'Try again.', 'Try again.', 'Sorry.'],
      summary: false,
    });
    await flushPromises();
    const messages = () =>
      [...document.querySelectorAll('[role="alert"] p')].map((p) => p.textContent?.trim());
    expect(messages()).toEqual(['Down.', 'Try again.', 'Try again.', 'Sorry.']);

    await wrapper.setProps({ formErrors: ['Down.', 'Later.', 'Try again.', 'Soon.', 'Sorry.'] });
    expect(messages()).toEqual(['Down.', 'Later.', 'Try again.', 'Soon.', 'Sorry.']);
    expect(warn.mock.calls.flat().join(' ')).not.toContain('Duplicate keys');
    warn.mockRestore();
  });

  it('still moves focus to the first field in error by default', async () => {
    const { wrapper } = mountForm(() =>
      h(FieldInput, { name: 'a', 'aria-label': 'A', rules: 'required' })
    );
    document.querySelector('button')!.focus();
    await wrapper.find('form').trigger('submit');
    await flushPromises();
    await flushPromises();
    expect(document.activeElement).toBe(document.querySelector('input'));
  });
});
