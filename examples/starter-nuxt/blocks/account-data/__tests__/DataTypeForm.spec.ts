// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { mount, type VueWrapper } from '@vue/test-utils';
import { axe } from '../../../test/support/axe';
import { mountOptions } from '../../../test/support/mountBlock';
import { settle } from '../../../test/support/mountAccountBlock';
import { DEMO_CONSENT_NOTICE, DEMO_DATA_TYPES } from '../../../app/storefront/accountDemoData';
import type { DataEntry, DataField, DataType } from '../../../app/storefront/dataTypes';
import DataTypeForm from '../parts/DataTypeForm.vue';
import enUS from '../../../i18n/en-US.json';

afterEach(() => {
  document.body.innerHTML = '';
});

const messages = enUS.account.data;
const PRESCRIPTION = DEMO_DATA_TYPES.find((type) => type.key === 'prescription')!;
const ALL_FIELDS = DEMO_DATA_TYPES.find((type) => type.key === 'all-fields')!;

const ALL_FIELDS_ENTRY: DataEntry = {
  id: 'data-all-fields',
  typeKey: 'all-fields',
  values: {
    member_code: { value: 'NW-2048' },
    notes: { value: 'Allergic to wool.' },
    household: { value: 3 },
    shoe_size: { value: 41.5 },
    contact_time: { value: 'evening' },
    rooms: { value: ['living', 'office'] },
    birthday: { value: '1990-06-21' },
    gift_wrap: { value: true },
  },
  sensitive: ['notes'],
  updatedAt: '2026-11-28T16:45:00Z',
};

function typeWith(field: Partial<DataField> & Pick<DataField, 'type'>): DataType {
  return {
    key: 'one',
    name: 'One field',
    entries: 'ONE',
    fields: [
      { key: 'f', label: 'The field', required: false, sensitive: false, options: [], ...field },
    ],
  };
}

function mountForm(props: Record<string, unknown>): VueWrapper {
  const { global } = mountOptions({ entry: { id: 'x', data: {} } });
  return mount(DataTypeForm, {
    props: { revealed: true, consent: DEMO_CONSENT_NOTICE, ...props },
    global,
    attachTo: document.body,
  }) as VueWrapper;
}

async function submit(wrapper: VueWrapper): Promise<void> {
  await wrapper.find('form').trigger('submit');
  await settle();
}

function errorOf(wrapper: VueWrapper, key: string): string | undefined {
  const error = wrapper.find(`[data-data-field="${key}"] [data-part="error"]`);
  return error.exists() ? error.text() : undefined;
}

function submitted(wrapper: VueWrapper): unknown[] {
  return (wrapper.emitted('submit') ?? []).map((args) => args[0]);
}

describe('DataTypeForm: one control per field type, each checked as the platform checks it', () => {
  it('TEXT: a text field, refused when it misses its pattern', async () => {
    const wrapper = mountForm({ type: ALL_FIELDS, entry: ALL_FIELDS_ENTRY });
    const input = wrapper.find<HTMLInputElement>('[data-data-field="member_code"] input');
    expect(input.attributes('name')).toBe('field-member_code');
    expect(input.element.value).toBe('NW-2048');
    await input.setValue('nw-2048');
    await submit(wrapper);
    expect(errorOf(wrapper, 'member_code')).toBe(messages.errors.patternMismatch);
    expect(submitted(wrapper)).toEqual([]);
  });

  it('says what is wrong once a field is left, saves nothing, with no axe violations', async () => {
    const wrapper = mountForm({ type: ALL_FIELDS, entry: ALL_FIELDS_ENTRY });
    const input = wrapper.find<HTMLInputElement>('[data-data-field="member_code"] input');
    await input.setValue('nw-2048');
    await input.trigger('blur');
    await settle();
    expect(input.attributes('aria-invalid')).toBe('true');
    expect(errorOf(wrapper, 'member_code')).toBe(messages.errors.patternMismatch);

    await submit(wrapper);
    expect(submitted(wrapper)).toEqual([]);
    expect(await axe(wrapper.element)).toHaveNoViolations();
  });

  it('LONG_TEXT: a text area, refused below its length', async () => {
    const wrapper = mountForm({ type: ALL_FIELDS, entry: ALL_FIELDS_ENTRY });
    const area = wrapper.find('[data-data-field="notes"] textarea');
    expect(area.exists()).toBe(true);
    await area.setValue('ok');
    await submit(wrapper);
    expect(errorOf(wrapper, 'notes')).toBe('Use at least 3 characters.');
  });

  it('NUMBER: a numeric field, refused for a fraction and above its maximum', async () => {
    const wrapper = mountForm({ type: ALL_FIELDS, entry: ALL_FIELDS_ENTRY });
    const input = wrapper.find('[data-data-field="household"] input');
    expect(input.attributes('inputmode')).toBe('numeric');
    await input.setValue('2,5');
    await submit(wrapper);
    expect(errorOf(wrapper, 'household')).toBe(messages.errors.notAWholeNumber);
    await input.setValue('13');
    await submit(wrapper);
    expect(errorOf(wrapper, 'household')).toBe('Enter 12 or less.');
  });

  it('DECIMAL: a decimal field that takes a comma, refused above its maximum', async () => {
    const wrapper = mountForm({ type: ALL_FIELDS, entry: ALL_FIELDS_ENTRY });
    const input = wrapper.find('[data-data-field="shoe_size"] input');
    expect(input.attributes('inputmode')).toBe('decimal');
    await input.setValue('51');
    await submit(wrapper);
    expect(errorOf(wrapper, 'shoe_size')).toBe('Enter 50.5 or less.');
    await input.setValue('42,5');
    await submit(wrapper);
    expect(errorOf(wrapper, 'shoe_size')).toBeUndefined();
    expect(submitted(wrapper)).toEqual([{ values: { shoe_size: 42.5 } }]);
  });

  it('DECIMAL that takes a negative keeps the full keyboard, which has a minus sign', () => {
    const wrapper = mountForm({ type: PRESCRIPTION });
    expect(wrapper.find('[data-data-field="right_sphere"] input').attributes('inputmode')).toBe(
      undefined
    );
  });

  it('SINGLE_CHOICE: radios, refused when a required one has no answer', async () => {
    const wrapper = mountForm({ type: ALL_FIELDS });
    const radios = wrapper.findAll('[data-data-field="contact_time"] input[type="radio"]');
    expect(radios.map((radio) => radio.attributes('value'))).toEqual([
      'morning',
      'afternoon',
      'evening',
    ]);
    await submit(wrapper);
    expect(errorOf(wrapper, 'contact_time')).toBe(messages.errors.required);
  });

  it('SINGLE_CHOICE past six options: a select', async () => {
    const options = 'abcdefg'.split('').map((key) => ({ key, label: key.toUpperCase() }));
    const wrapper = mountForm({
      type: typeWith({ type: 'SINGLE_CHOICE', required: true, options }),
    });
    expect(wrapper.find('[data-data-field="f"] input[type="radio"]').exists()).toBe(false);
    expect(wrapper.find('[data-data-field="f"] select').exists()).toBe(true);
    await submit(wrapper);
    expect(errorOf(wrapper, 'f')).toBe(messages.errors.required);
  });

  it('MULTIPLE_CHOICE: checkboxes, refused past their count', async () => {
    const wrapper = mountForm({ type: ALL_FIELDS, entry: ALL_FIELDS_ENTRY });
    const boxes = wrapper.findAll('[data-data-field="rooms"] input[type="checkbox"]');
    expect(boxes).toHaveLength(5);
    await boxes[1]!.setValue(true);
    await boxes[2]!.setValue(true);
    await submit(wrapper);
    expect(errorOf(wrapper, 'rooms')).toBe('Choose at most 3.');
  });

  it('DATE: a date picker posting an ISO day, refused when a required one is empty', async () => {
    const wrapper = mountForm({ type: PRESCRIPTION });
    const field = wrapper.find('[data-data-field="examined"]');
    expect(field.find('[data-eldra-ui][data-part="root"]').exists()).toBe(true);
    await submit(wrapper);
    expect(errorOf(wrapper, 'examined')).toBe(messages.errors.required);

    const edited = mountForm({ type: ALL_FIELDS, entry: ALL_FIELDS_ENTRY });
    const posted = edited.find<HTMLInputElement>('input[type="hidden"][name="field-birthday"]');
    expect(posted.element.value).toBe('1990-06-21');
  });

  it('YES_NO: one box named by the field, sent as an answer either way', async () => {
    const wrapper = mountForm({ type: ALL_FIELDS, entry: ALL_FIELDS_ENTRY });
    const box = wrapper.find<HTMLInputElement>(
      '[data-data-field="gift_wrap"] input[type="checkbox"]'
    );
    expect(box.element.checked).toBe(true);
    expect(wrapper.find('[data-data-field="gift_wrap"] label').text()).toContain(
      'Gift wrap my orders'
    );
    await box.setValue(false);
    await submit(wrapper);
    expect(submitted(wrapper)).toEqual([{ values: { gift_wrap: false } }]);
  });

  it('a MANY type asks for a name, refused when it is missing', async () => {
    const wrapper = mountForm({ type: PRESCRIPTION });
    await submit(wrapper);
    expect(wrapper.find('input[name="label"]').exists()).toBe(true);
    expect(wrapper.text()).toContain(messages.labelErrors.required);
  });
});

describe("DataTypeForm: the platform's refusals", () => {
  it('shows each reason under its field, and an alert for a field the form does not hold', async () => {
    const wrapper = mountForm({
      type: ALL_FIELDS,
      entry: ALL_FIELDS_ENTRY,
      serverErrors: {
        member_code: 'PATTERN_MISMATCH',
        shoe_size: 'ABOVE_MAX',
        rooms: 'TOO_FEW',
        favourite_colour: 'RETIRED',
      },
    });
    await settle();
    expect(errorOf(wrapper, 'member_code')).toBe(messages.errors.patternMismatch);
    expect(errorOf(wrapper, 'shoe_size')).toBe('Enter 50.5 or less.');
    expect(errorOf(wrapper, 'rooms')).toBe('Choose at least 2.');
    expect(wrapper.find('[role="alert"]').text()).toBe(messages.otherErrors);
    expect(await axe(wrapper.element)).toHaveNoViolations();
  });

  it('shows a refused label under the name', async () => {
    const wrapper = mountForm({ type: PRESCRIPTION, serverErrors: { label: 'LENGTH' } });
    await settle();
    expect(wrapper.text()).toContain('Use at most 80 characters.');
  });
});

describe('DataTypeForm: what a save sends', () => {
  const STALE: DataEntry = {
    id: 'data-glasses',
    typeKey: 'prescription',
    label: 'Reading glasses',
    values: {
      right_sphere: { hidden: true },
      left_sphere: { hidden: true },
      examined: { value: '2025-10-02' },
      notes: { value: 'Anti-glare coating.' },
    },
    sensitive: ['right_sphere', 'left_sphere', 'pupillary_distance'],
    updatedAt: '2025-10-04T09:00:00Z',
  };

  it('never sends a hidden private value, and sends only what changed (Review Focus 5)', async () => {
    const wrapper = mountForm({ type: PRESCRIPTION, entry: STALE, revealed: false });
    const hidden = wrapper.find('[data-data-field="right_sphere"]');
    expect(hidden.attributes('data-data-field-locked')).toBeDefined();
    expect(hidden.text()).toContain(messages.hiddenValue);
    expect(hidden.find('input').exists()).toBe(false);
    // An empty private field cannot be filled on an old sign-in either.
    expect(wrapper.find('[data-data-field="pupillary_distance"]').text()).toContain(
      messages.lockedValue
    );

    await wrapper.find('[data-data-field="notes"] textarea').setValue('Blue light filter.');
    await submit(wrapper);
    expect(submitted(wrapper)).toEqual([{ values: { notes: 'Blue light filter.' } }]);
  });

  it('sends an emptied value as null, and nothing for one written another way', async () => {
    const wrapper = mountForm({ type: ALL_FIELDS, entry: ALL_FIELDS_ENTRY });
    await wrapper.find('[data-data-field="shoe_size"] input').setValue('41.50');
    await wrapper.find('[data-data-field="household"] input').setValue('');
    await submit(wrapper);
    expect(submitted(wrapper)).toEqual([{ values: { household: null } }]);
  });

  it('sends every value given for a new entry, with its name', async () => {
    const wrapper = mountForm({ type: ALL_FIELDS });
    await wrapper.find('[data-data-field="member_code"] input').setValue(' AB-1234 ');
    await wrapper.find('[data-data-field="contact_time"] input[value="morning"]').setValue(true);
    const rooms = wrapper.findAll('[data-data-field="rooms"] input[type="checkbox"]');
    await rooms[3]!.setValue(true);
    await rooms[0]!.setValue(true);
    await submit(wrapper);
    expect(submitted(wrapper)).toEqual([
      {
        values: {
          member_code: 'AB-1234',
          contact_time: 'morning',
          rooms: ['living', 'office'],
          gift_wrap: false,
        },
      },
    ]);
  });
});

describe('DataTypeForm: consent', () => {
  it('asks for it only once a private value is set, and saves only with the box ticked', async () => {
    const wrapper = mountForm({ type: ALL_FIELDS, entry: ALL_FIELDS_ENTRY });
    expect(wrapper.find('[data-data-consent]').exists()).toBe(false);

    await wrapper.find('[data-data-field="household"] input').setValue('4');
    expect(wrapper.find('[data-data-consent]').exists()).toBe(false);

    await wrapper.find('[data-data-field="notes"] textarea').setValue('Allergic to wool and down.');
    const consent = wrapper.find('[data-data-consent]');
    expect(consent.exists()).toBe(true);
    expect(consent.text()).toContain(DEMO_CONSENT_NOTICE.text);
    const box = consent.find<HTMLInputElement>('input[type="checkbox"]');
    expect(box.element.checked).toBe(false);

    await submit(wrapper);
    expect(submitted(wrapper)).toEqual([]);
    expect(consent.find('[data-part="error"]').text()).toBe(messages.consentRequired);

    await box.setValue(true);
    await submit(wrapper);
    expect(submitted(wrapper)).toEqual([
      {
        values: { household: 4, notes: 'Allergic to wool and down.' },
        consent: { noticeVersion: DEMO_CONSENT_NOTICE.version },
      },
    ]);
  });

  it('does not ask for it to empty a private value', async () => {
    const wrapper = mountForm({ type: ALL_FIELDS, entry: ALL_FIELDS_ENTRY });
    await wrapper.find('[data-data-field="notes"] textarea').setValue('');
    expect(wrapper.find('[data-data-consent]').exists()).toBe(false);
    await submit(wrapper);
    expect(submitted(wrapper)).toEqual([{ values: { notes: null } }]);
  });

  it('saves nothing private without a notice to show, and says so', async () => {
    const wrapper = mountForm({ type: ALL_FIELDS, entry: ALL_FIELDS_ENTRY, consent: null });
    await wrapper.find('[data-data-field="notes"] textarea').setValue('Allergic to down.');
    expect(wrapper.find('[data-data-consent-unavailable]').text()).toBe(
      messages.consentUnavailable
    );
    await submit(wrapper);
    expect(submitted(wrapper)).toEqual([]);
  });
});

describe('DataTypeForm: accessibility', () => {
  it('has no axe violations with every field type, a private one and consent', async () => {
    const wrapper = mountForm({ type: ALL_FIELDS, entry: ALL_FIELDS_ENTRY });
    await wrapper.find('[data-data-field="notes"] textarea').setValue('Allergic to down.');
    expect(wrapper.find('[data-data-field="notes"] [data-data-field-private]').text()).toBe(
      messages.private
    );
    expect(await axe(wrapper.element)).toHaveNoViolations();
  });

  it('has no axe violations with every field in error', async () => {
    const wrapper = mountForm({ type: PRESCRIPTION });
    await submit(wrapper);
    expect(errorOf(wrapper, 'right_sphere')).toBe(messages.errors.required);
    expect(await axe(wrapper.element)).toHaveNoViolations();
  });

  it('has no axe violations with private fields locked', async () => {
    const wrapper = mountForm({ type: PRESCRIPTION, revealed: false });
    expect(await axe(wrapper.element)).toHaveNoViolations();
  });

  it('Cancel is a plain button, not a submit, and emits cancel', async () => {
    const wrapper = mountForm({ type: ALL_FIELDS });
    const cancel = wrapper.findAll('button').find((button) => button.text() === messages.cancel)!;
    expect(cancel.attributes('type')).toBe('button');
    await cancel.trigger('click');
    expect(wrapper.emitted('cancel')).toHaveLength(1);
    expect(submitted(wrapper)).toEqual([]);
  });
});

/**
 * jsdom runs no key's default action, so this does what a browser does with Enter in a one-line
 * field: it submits the field's form (implicit submission), unless a handler prevented it.
 */
async function pressEnter(input: HTMLInputElement): Promise<void> {
  input.focus();
  const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
  input.dispatchEvent(event);
  if (!event.defaultPrevented) input.form?.requestSubmit();
  await settle();
}

describe('DataTypeForm: the keyboard', () => {
  it('Enter in a field saves the form', async () => {
    const wrapper = mountForm({ type: ALL_FIELDS, entry: ALL_FIELDS_ENTRY });
    const input = wrapper.find<HTMLInputElement>('[data-data-field="household"] input');
    input.element.focus();
    input.element.value = '4';
    input.element.dispatchEvent(new Event('input', { bubbles: true }));
    await pressEnter(input.element);
    expect(submitted(wrapper)).toEqual([{ values: { household: 4 } }]);
  });

  it('Enter on a refused form saves nothing and moves focus to the first field in error', async () => {
    const wrapper = mountForm({ type: ALL_FIELDS });
    const household = wrapper.find<HTMLInputElement>('[data-data-field="household"] input');
    await pressEnter(household.element);
    expect(submitted(wrapper)).toEqual([]);
    const code = wrapper.find<HTMLInputElement>('[data-data-field="member_code"] input');
    expect(errorOf(wrapper, 'member_code')).toBe(messages.errors.required);
    expect(document.activeElement).toBe(code.element);
  });

  it('a locked field holds nothing to tab to', () => {
    const wrapper = mountForm({ type: PRESCRIPTION, revealed: false });
    const locked = wrapper.find('[data-data-field="right_sphere"]');
    expect(locked.attributes('data-data-field-locked')).toBeDefined();
    expect(
      locked.element.querySelectorAll(
        'input, textarea, select, button, [tabindex]:not([tabindex="-1"])'
      )
    ).toHaveLength(0);
  });
});

describe('DataTypeForm: a private yes-or-no on a new entry', () => {
  const PRIVATE_BOX: DataType = {
    key: 'health',
    name: 'Health',
    entries: 'ONE',
    fields: [
      { key: 'name', type: 'TEXT', label: 'Name', required: false, sensitive: false, options: [] },
      {
        key: 'diabetic',
        type: 'YES_NO',
        label: 'Diabetic',
        required: false,
        sensitive: true,
        options: [],
      },
    ],
  };

  it('left unticked, is no answer: no consent asked, nothing private sent, saves with no notice', async () => {
    const wrapper = mountForm({ type: PRIVATE_BOX, consent: null });
    expect(wrapper.find('[data-data-consent]').exists()).toBe(false);
    expect(wrapper.find('[data-data-consent-unavailable]').exists()).toBe(false);
    await wrapper.find('[data-data-field="name"] input').setValue('Avery');
    await submit(wrapper);
    expect(submitted(wrapper)).toEqual([{ values: { name: 'Avery' } }]);
  });

  it('ticked, is a private answer that asks for consent', async () => {
    const wrapper = mountForm({ type: PRIVATE_BOX });
    await wrapper.find('[data-data-field="diabetic"] input[type="checkbox"]').setValue(true);
    expect(wrapper.find('[data-data-consent]').exists()).toBe(true);
  });

  it('when required, is sent as No, the answer the platform needs, and asks for consent', async () => {
    const required: DataType = {
      ...PRIVATE_BOX,
      fields: PRIVATE_BOX.fields.map((field) =>
        field.key === 'diabetic' ? { ...field, required: true } : field
      ),
    };
    const wrapper = mountForm({ type: required });
    expect(wrapper.find('[data-data-consent]').exists()).toBe(true);
    await wrapper.find('[data-data-consent] input[type="checkbox"]').setValue(true);
    await submit(wrapper);
    expect(submitted(wrapper)).toEqual([
      {
        values: { diabetic: false },
        consent: { noticeVersion: DEMO_CONSENT_NOTICE.version },
      },
    ]);
  });
});
