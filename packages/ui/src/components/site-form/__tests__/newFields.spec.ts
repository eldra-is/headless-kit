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

function mountStay(locale = 'en-US') {
  const submit = vi.fn(async () => ({ status: 'ok' as const, pending: false }));
  const wrapper = mount(SiteForm, {
    attachTo: document.body,
    props: { definition: STAY, locale, client: { forms: { get: vi.fn(), submit } } },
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

  const dateInput = (name: string): HTMLInputElement =>
    document.querySelector<HTMLInputElement>(`[id$="-${name}"]`)!;
  async function typeDate(name: string, text: string): Promise<void> {
    const input = dateInput(name);
    input.focus();
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await flushPromises();
    input.blur();
    await flushPromises();
  }
  async function pressSend(): Promise<void> {
    document.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    await flushPromises();
  }
  const sentenceOf = (name: string): string | undefined =>
    document.getElementById(`${dateInput(name).id}-error`)?.textContent?.trim();

  it('says why typed text stops the press, whatever else is missing', async () => {
    const { wrapper, submit } = mountStay();
    await typeDate('arrival', '06/10/2027');
    await typeDate('departure', '06/08/2027');
    expect(sentenceOf('departure')).toBe(enUS.formDateBefore('Arrival'));
    await pressSend();
    expect(submit).not.toHaveBeenCalled();
    expect(sentenceOf('departure')).toBe(enUS.formDateBefore('Arrival'));
    expect(wrapper.text()).toContain(enUS.formRequired);

    await typeDate('departure', 'soon');
    await pressSend();
    expect(sentenceOf('departure')).toBe(enUS.datePickerInvalid);
    expect(submit).not.toHaveBeenCalled();
  });

  it('lets a departure through once the arrival it waited for has moved', async () => {
    const { wrapper, submit } = mountStay();
    await wrapper.get('input[name="guests"]').setValue('2');
    await typeDate('arrival', '06/10/2027');
    await typeDate('departure', '06/08/2027');
    await pressSend();
    expect(submit).not.toHaveBeenCalled();

    await typeDate('arrival', '06/01/2027');
    expect(sentenceOf('departure')).toBeUndefined();
    expect(dateInput('departure').getAttribute('aria-invalid')).toBeNull();
    await pressSend();
    expect(submit).toHaveBeenCalledWith(
      'stay',
      expect.objectContaining({
        values: expect.objectContaining({ arrival: '2027-06-01', departure: '2027-06-08' }),
      })
    );
  });

  it('lets a departure through that an arrival raised past it and lowered again', async () => {
    const { wrapper, submit } = mountStay();
    await wrapper.get('input[name="guests"]').setValue('2');
    await typeDate('arrival', '06/01/2027');
    await typeDate('departure', '06/08/2027');
    await typeDate('arrival', '06/10/2027');
    await pressSend();
    expect(sentenceOf('departure')).toBe(enUS.formDateBefore('Arrival'));
    await typeDate('arrival', '06/02/2027');
    expect(sentenceOf('departure')).toBeUndefined();
    await pressSend();
    expect(submit).toHaveBeenCalledTimes(1);
  });

  it('reads and shows dates as its own locale writes them', async () => {
    const { wrapper, submit } = mountStay('is-IS');
    expect(dateInput('arrival').placeholder).toBe('dd.mm.yyyy');
    await wrapper.get('input[name="guests"]').setValue('2');
    await typeDate('arrival', '06.01.2027');
    await pressSend();
    expect(submit).toHaveBeenCalledWith(
      'stay',
      expect.objectContaining({ values: expect.objectContaining({ arrival: '2027-01-06' }) })
    );
  });

  it('follows an address that changes, and leaves what the visitor wrote', async () => {
    window.history.replaceState(null, '', '/ask?room=Sea+room');
    const { wrapper } = mountStay();
    await flushPromises();
    const room = wrapper.get<HTMLInputElement>('input[name="room"]');
    const goTo = async (address: string): Promise<void> => {
      window.history.pushState(null, '', address);
      window.dispatchEvent(new PopStateEvent('popstate'));
      await flushPromises();
    };
    await goTo('/ask?room=Garden+room#ask');
    expect(room.element.value).toBe('Garden room');
    await goTo('/ask#top');
    expect(room.element.value).toBe('Garden room');
    await room.setValue('The quiet one');
    await goTo('/ask?room=Sea+room#ask');
    expect(room.element.value).toBe('The quiet one');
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
