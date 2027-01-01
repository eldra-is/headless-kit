import { flushPromises, mount } from '@vue/test-utils';
import type { EldraFormDefinition } from '@eldrajs/sdk';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import { enUS } from '../../../messages/en-US';
import { isIS } from '../../../messages/is-IS';
import { DatePicker } from '../../../index';
import SiteForm from '../SiteForm.vue';
import type { SiteFormField } from '../types';
import { validateSiteFormValue } from '../validate';

const STAY: EldraFormDefinition = {
  key: 'stay',
  name: 'Ask about a stay',
  fields: [
    {
      id: 'room',
      type: 'text',
      required: false,
      label: { 'en-US': 'Room' },
      prefill: 'query',
    },
    {
      id: 'arrival',
      type: 'date',
      required: true,
      label: { 'en-US': 'Arrival' },
      helpText: { 'en-US': 'We open the house from 3 pm.' },
    },
    {
      id: 'departure',
      type: 'date',
      required: false,
      label: { 'en-US': 'Departure' },
      validation: { onOrAfter: 'arrival' },
    },
    {
      id: 'guests',
      type: 'number',
      required: true,
      label: { 'en-US': 'Guests' },
      validation: { min: 1, max: 6 },
    },
    {
      id: 'terms',
      type: 'consent',
      required: false,
      label: { 'en-US': 'I agree' },
      helpText: { 'en-US': 'You can change your mind.' },
    },
  ],
  honeypotField: 'website',
  turnstileSiteKey: null,
  success: { message: { 'en-US': 'Thanks.' } },
  kinds: ['store'],
};

function mountStay() {
  const submit = vi.fn(async () => ({ status: 'ok' as const, pending: false }));
  const wrapper = mount(SiteForm, {
    attachTo: document.body,
    props: { definition: STAY, locale: 'en-US', client: { forms: { get: vi.fn(), submit } } },
  });
  return { wrapper, submit };
}

afterEach(() => {
  document.body.innerHTML = '';
  window.history.replaceState(null, '', '/');
});

describe('SiteForm: dates, help, number limits and prefill', () => {
  it('draws a date picker and the help text, tied to its control', async () => {
    const { wrapper } = mountStay();
    expect(wrapper.findAllComponents(DatePicker)).toHaveLength(2);
    const help = wrapper.findAll('[data-part="help"]').map((node) => node.text());
    expect(help).toEqual(['We open the house from 3 pm.', 'You can change your mind.']);
    const box = wrapper.get('input[type="checkbox"]');
    expect(document.getElementById(box.attributes('aria-describedby')!)?.textContent?.trim()).toBe(
      'You can change your mind.'
    );
    expect(await axe(wrapper.element)).toHaveNoViolations();
  });

  it('refuses a departure before the arrival, and sends both as they are stored', async () => {
    const { wrapper, submit } = mountStay();
    const [arrival, departure] = wrapper.findAllComponents(DatePicker);
    arrival!.vm.$emit('update:modelValue', '2027-06-10');
    departure!.vm.$emit('update:modelValue', '2027-06-08');
    await wrapper.get('input[name="guests"]').setValue('2');
    await flushPromises();
    expect(departure!.props('min')).toBe('2027-06-10');

    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(submit).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain(enUS.formDateBefore('Arrival'));

    departure!.vm.$emit('update:modelValue', '2027-06-12');
    await flushPromises();
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(submit).toHaveBeenCalledWith(
      'stay',
      expect.objectContaining({
        values: expect.objectContaining({ arrival: '2027-06-10', departure: '2027-06-12' }),
      })
    );
  });

  it('never sends text that is not a date', async () => {
    const { wrapper, submit } = mountStay();
    const arrival = wrapper.findAllComponents(DatePicker)[0]!;
    arrival.vm.$emit('update:modelValue', '2027-06-10');
    arrival.vm.$emit('update:valid', false);
    await wrapper.get('input[name="guests"]').setValue('2');
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    expect(submit).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain(enUS.datePickerInvalid);
  });

  it('starts a marked field on what the address says', async () => {
    window.history.replaceState(null, '', '/ask?room=Sea+room&guests=4');
    const { wrapper } = mountStay();
    await flushPromises();
    expect(wrapper.get<HTMLInputElement>('input[name="room"]').element.value).toBe('Sea room');
    expect(wrapper.get<HTMLInputElement>('input[name="guests"]').element.value).toBe('');
  });
});

describe('validateSiteFormValue', () => {
  const guests: SiteFormField = {
    id: 'guests',
    type: 'number',
    required: false,
    label: 'Guests',
    validation: { min: 1.5, max: 6 },
  };

  it('holds a number to its limits, a decimal comma included', () => {
    expect(validateSiteFormValue(guests, '1,4', enUS)).toBe(enUS.ruleMinValue('1.5'));
    expect(validateSiteFormValue(guests, '1,5', enUS)).toBeNull();
    expect(validateSiteFormValue(guests, '7', enUS)).toBe(enUS.ruleMaxValue('6'));
    expect(validateSiteFormValue(guests, '0', isIS, { locale: 'is-IS' })).toBe(
      isIS.ruleMinValue('1,5')
    );
  });

  it('names the earliest day in words', () => {
    const day: SiteFormField = {
      id: 'day',
      type: 'date',
      required: false,
      label: 'Day',
      validation: { earliest: '2027-03-01' },
    };
    expect(validateSiteFormValue(day, '2027-02-28', isIS, { locale: 'is-IS' })).toBe(
      isIS.formDateTooEarly('1. mars 2027')
    );
    expect(validateSiteFormValue(day, '2027-03-01', enUS)).toBeNull();
    expect(validateSiteFormValue(day, 'soon', enUS)).toBe(enUS.datePickerInvalid);
  });
});
