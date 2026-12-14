// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { mount } from '@vue/test-utils';
import { axe } from '../../../test/support/axe';
import { mountOptions } from '../../../test/support/mountBlock';
import { DEMO_DATA_TYPES } from '../../../app/storefront/accountDemoData';
import type { DataEntry } from '../../../app/storefront/dataTypes';
import DataEntryValues from '../parts/DataEntryValues.vue';
import enUS from '../../../i18n/en-US.json';
import isIS from '../../../i18n/is-IS.json';

const ALL_FIELDS = DEMO_DATA_TYPES.find((type) => type.key === 'all-fields')!;
const PRESCRIPTION = DEMO_DATA_TYPES.find((type) => type.key === 'prescription')!;

const ENTRY: DataEntry = {
  id: 'data-all-fields',
  typeKey: 'all-fields',
  values: {
    member_code: { value: 'NW-2048' },
    notes: { value: 'Allergic to wool.' },
    household: { value: 1200 },
    shoe_size: { value: 41.5 },
    contact_time: { value: 'evening' },
    rooms: { value: ['living', 'office'] },
    birthday: { value: '1990-06-21' },
    gift_wrap: { value: false },
    favourite_colour: { value: 'Teal' },
  },
  sensitive: ['notes'],
  updatedAt: '2026-11-28T16:45:00Z',
};

function mountValues(entry: DataEntry, type = ALL_FIELDS, locale = 'en-US') {
  const { global } = mountOptions({ entry: { id: 'x', data: {} } }, { locale });
  return mount(DataEntryValues, { props: { type, entry }, global });
}

function rows(wrapper: ReturnType<typeof mountValues>): Record<string, string> {
  return Object.fromEntries(
    wrapper
      .findAll('[data-data-value]')
      .map((row) => [row.attributes('data-data-value')!, row.find('dd').text()])
  );
}

describe('DataEntryValues', () => {
  it('writes each value as its type reads, in the order of the fields', () => {
    const wrapper = mountValues(ENTRY);
    expect(rows(wrapper)).toEqual({
      member_code: 'NW-2048',
      notes: 'Allergic to wool.',
      household: '1,200',
      shoe_size: '41.5',
      contact_time: 'Evening',
      rooms: 'Living room, Home office',
      birthday: 'Jun 21, 1990',
      gift_wrap: enUS.account.data.no,
    });
    expect(wrapper.findAll('dt').map((dt) => dt.text())[0]).toBe('Member code');
  });

  it('writes numbers and dates in the regional format', () => {
    const wrapper = mountValues(ENTRY, ALL_FIELDS, 'is-IS');
    const values = rows(wrapper);
    expect(values.household).toBe('1.200');
    expect(values.shoe_size).toBe('41,5');
    expect(values.birthday).toBe('21. jún. 1990');
    expect(values.gift_wrap).toBe(isIS.account.data.no);
  });

  it('keeps the digits a decimal was given with', () => {
    const wrapper = mountValues(
      {
        id: 'p',
        typeKey: 'prescription',
        label: 'Distance',
        values: { right_sphere: { value: -0.75 }, examined: { value: '2026-03-14' } },
        sensitive: [],
        updatedAt: '',
      },
      PRESCRIPTION
    );
    expect(rows(wrapper).right_sphere).toBe('-0.75');
  });

  it('says a hidden value is hidden, and leaves out fields with no value', async () => {
    const wrapper = mountValues(
      {
        id: 'p',
        typeKey: 'prescription',
        label: 'Reading',
        values: { right_sphere: { hidden: true }, examined: { value: '2025-10-02' } },
        sensitive: ['right_sphere', 'left_sphere', 'pupillary_distance'],
        updatedAt: '',
      },
      PRESCRIPTION
    );
    expect(Object.keys(rows(wrapper))).toEqual(['right_sphere', 'examined']);
    expect(rows(wrapper).right_sphere).toBe(enUS.account.data.hiddenValue);
    expect(await axe(wrapper.element)).toHaveNoViolations();
  });

  it('has no axe violations', async () => {
    expect(await axe(mountValues(ENTRY).element)).toHaveNoViolations();
  });
});
