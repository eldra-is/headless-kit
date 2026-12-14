import { flushPromises } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { h } from 'vue';
import Button from '../../components/button/Button.vue';
import FieldWrapper from '../../components/field-wrapper/FieldWrapper.vue';
import { isIS } from '../../messages/is-IS';
import { mountWith } from '../../test/mount';
import FieldDatePicker from '../FieldDatePicker.vue';
import Form from '../Form.vue';

afterEach(() => {
  document.body.innerHTML = '';
});

const filled = (message: string) => (value: unknown) => (value ? true : message);

async function settle(): Promise<void> {
  await flushPromises();
  await new Promise((resolve) => setTimeout(resolve, 20));
  await flushPromises();
}

function mountForm(props: Record<string, unknown> = {}, formProps: Record<string, unknown> = {}) {
  const submitted: unknown[] = [];
  const wrapper = mountWith(Form, {
    props: { ariaLabel: 'Test form', onSubmit: (v: unknown) => submitted.push(v), ...formProps },
    slots: {
      default: (slotProps: { errors: Record<string, string> }) =>
        h(
          FieldWrapper,
          { label: 'Delivery date', error: slotProps.errors.date },
          {
            default: () =>
              h(FieldDatePicker, {
                name: 'date',
                locale: 'is-IS',
                valueFormat: 'iso',
                rules: filled('Pick a date.'),
                ...props,
              }),
          }
        ),
      actions: () => h(Button, { variant: 'primary', type: 'submit' }, () => 'Send'),
    },
    attachTo: document.body,
  });
  return {
    wrapper,
    submitted,
    form: () => (wrapper.vm as unknown as { form: { resetForm(): void } }).form,
  };
}

const input = () => document.querySelector<HTMLInputElement>('input[data-part="control"]')!;
const error = () => document.querySelector('[data-part="error"]')?.textContent?.trim();

async function type(text: string, leave = true): Promise<void> {
  input().focus();
  input().value = text;
  input().dispatchEvent(new Event('input', { bubbles: true }));
  await flushPromises();
  if (leave) {
    input().blur();
    await settle();
  }
}

describe('FieldDatePicker', () => {
  it('reads typed dates in its region, apart from its locale', async () => {
    const { wrapper, submitted } = mountForm({
      locale: 'en-US',
      region: 'is-IS',
      rules: undefined,
    });
    await type('14.12.2026');
    await wrapper.find('form').trigger('submit');
    await settle();
    expect(submitted).toEqual([{ date: '2026-12-14' }]);
  });

  it('validates required and shows the error after blur', async () => {
    mountForm();
    input().focus();
    await flushPromises();
    expect(error()).toBeUndefined();
    input().blur();
    await settle();
    expect(error()).toBe('Pick a date.');
    expect(input().getAttribute('aria-invalid')).toBe('true');
  });

  it('holds the picked date as the field value and clears the error', async () => {
    const { wrapper, submitted } = mountForm();
    input().focus();
    input().blur();
    await settle();
    expect(error()).toBe('Pick a date.');
    await type('13.12.2026');
    expect(error()).toBeUndefined();
    await wrapper.find('form').trigger('submit');
    await settle();
    expect(submitted).toEqual([{ date: '2026-12-13' }]);
  });

  it('refuses text that is not a date, and clears once it reads', async () => {
    const { wrapper, submitted } = mountForm({ rules: undefined, messages: undefined });
    await type('31.02.2026');
    expect(error()).toBe('Enter a valid date');
    await wrapper.find('form').trigger('submit');
    await settle();
    expect(submitted).toEqual([]);
    await type('28.02.2026');
    expect(error()).toBeUndefined();
  });

  it('writes the refusal in Icelandic from the messages', async () => {
    mountForm({ rules: undefined, messages: isIS });
    await type('31.02.2026');
    expect(error()).toBe(isIS.datePickerInvalid);
    expect(isIS.datePickerInvalid).not.toBe('Enter a valid date');
  });

  it('resetForm puts a single ISO date back over unreadable text', async () => {
    const { wrapper, submitted, form } = mountForm(
      { rules: undefined },
      { initialValues: { date: '2026-12-18' } }
    );
    await type('abc');
    expect(error()).toBe('Enter a valid date');
    form().resetForm();
    await settle();
    expect(input().value).toBe('18.12.2026');
    expect(error()).toBeUndefined();
    await wrapper.find('form').trigger('submit');
    await settle();
    expect(submitted).toEqual([{ date: '2026-12-18' }]);
  });

  it('treats a cleared range as empty for required', async () => {
    const { wrapper, submitted } = mountForm(
      { mode: 'range', clearable: true },
      { initialValues: { date: ['2026-12-10', '2026-12-12'] } }
    );
    document.querySelector<HTMLButtonElement>('[data-part="clearButton"]')!.click();
    await settle();
    await wrapper.find('form').trigger('submit');
    await settle();
    expect(submitted).toEqual([]);
    expect(error()).toBe('Pick a date.');
  });

  it('clears the shown error when a calendar pick keeps the same date, with no blur', async () => {
    mountForm({ rules: undefined }, { initialValues: { date: '2026-12-18' } });
    await type('abc');
    expect(error()).toBe('Enter a valid date');
    document.querySelector<HTMLButtonElement>('[data-part="calendarButton"]')!.click();
    await settle();
    document.querySelector<HTMLButtonElement>('[data-date="2026-12-18"]')!.click();
    await settle();
    expect(error()).toBeUndefined();
  });

  it('says a readable date outside min and max is not allowed, not that it is invalid', async () => {
    mountForm({ rules: undefined, min: '2026-12-14', messages: isIS });
    await type('10.12.2026');
    expect(error()).toBe(isIS.datePickerOutOfRange);
    expect(error()).not.toBe(isIS.datePickerInvalid);
  });
});
