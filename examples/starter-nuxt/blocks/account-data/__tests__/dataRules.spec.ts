import { describe, expect, it } from 'vitest';
import type { DataField, DataFieldType } from '../../../app/storefront/dataTypes';
import {
  DATA_LABEL_REASONS,
  DATA_VALUE_REASONS,
  dataRules,
  dataValueReason,
  entryValueOf,
  formValueOf,
  labelReason,
  reasonKey,
  sameEntryValue,
} from '../parts/dataRules';
import enUS from '../../../i18n/en-US.json';
import isIS from '../../../i18n/is-IS.json';

function field(type: DataFieldType, extra: Partial<DataField> = {}): DataField {
  return { key: 'f', type, label: 'F', required: false, sensitive: false, options: [], ...extra };
}

const OPTIONS = [
  { key: 'a', label: 'A' },
  { key: 'b', label: 'B' },
  { key: 'c', label: 'C' },
];

describe('dataValueReason mirrors Core', () => {
  it('refuses an absent required value and passes an absent optional one', () => {
    for (const type of [
      'TEXT',
      'LONG_TEXT',
      'NUMBER',
      'DECIMAL',
      'SINGLE_CHOICE',
      'DATE',
    ] as const) {
      expect(dataValueReason(field(type, { required: true }), '  ')).toBe('REQUIRED');
      expect(dataValueReason(field(type), '')).toBeNull();
      expect(dataValueReason(field(type), null)).toBeNull();
    }
    expect(
      dataValueReason(field('MULTIPLE_CHOICE', { required: true, options: OPTIONS }), [])
    ).toBe('REQUIRED');
    // A box always answers: unticked is "no", which Core keeps as false.
    expect(dataValueReason(field('YES_NO', { required: true }), false)).toBeNull();
  });

  it('checks a text by its trimmed length in characters, then its pattern against the whole value', () => {
    const code = field('TEXT', { min: 7, max: 7, pattern: '[A-Z]{2}-[0-9]{4}' });
    expect(dataValueReason(code, ' AB-1234 ')).toBeNull();
    expect(dataValueReason(code, 'AB-123')).toBe('TOO_SHORT');
    expect(dataValueReason(code, 'AB-12345')).toBe('TOO_LONG');
    expect(dataValueReason(code, 'ab-1234')).toBe('PATTERN_MISMATCH');
    // Anchored whole: a match inside the value is not enough.
    expect(dataValueReason(field('TEXT', { pattern: '[0-9]+' }), 'a12')).toBe('PATTERN_MISMATCH');
    expect(dataValueReason(field('TEXT', { max: 3 }), 'ñññ')).toBeNull();
  });

  it("caps a text at Core's own ceiling whatever the field says", () => {
    expect(dataValueReason(field('TEXT'), 'x'.repeat(200))).toBeNull();
    expect(dataValueReason(field('TEXT'), 'x'.repeat(201))).toBe('TOO_LONG');
    expect(dataValueReason(field('LONG_TEXT'), 'x'.repeat(4001))).toBe('TOO_LONG');
    expect(dataValueReason(field('TEXT'), 'two\nlines')).toBe('WRONG_TYPE');
    expect(dataValueReason(field('LONG_TEXT'), 'two\r\nlines')).toBeNull();
  });

  it('leaves to the platform a pattern this browser cannot read', () => {
    expect(dataValueReason(field('TEXT', { pattern: '\\pL+(' }), 'anything')).toBeNull();
  });

  it('reads a number with a comma or a point, whole for NUMBER, inside min and max', () => {
    const household = field('NUMBER', { min: 1, max: 12 });
    expect(dataValueReason(household, '3')).toBeNull();
    expect(dataValueReason(household, '3,0')).toBeNull();
    expect(dataValueReason(household, '2,5')).toBe('WRONG_TYPE');
    expect(dataValueReason(household, '0')).toBe('BELOW_MIN');
    expect(dataValueReason(household, '13')).toBe('ABOVE_MAX');
    expect(dataValueReason(household, 'three')).toBe('WRONG_TYPE');
    expect(dataValueReason(household, '1e2')).toBe('WRONG_TYPE');

    const sphere = field('DECIMAL', { min: -20, max: 20 });
    expect(dataValueReason(sphere, '-0,75')).toBeNull();
    expect(dataValueReason(sphere, '+1.5')).toBeNull();
    expect(dataValueReason(sphere, '.5')).toBeNull();
    expect(dataValueReason(sphere, '-20.25')).toBe('BELOW_MIN');
    expect(dataValueReason(sphere, '1,5,0')).toBe('WRONG_TYPE');
  });

  it('checks a choice against its options, and a multiple choice by its count', () => {
    const one = field('SINGLE_CHOICE', { options: OPTIONS });
    expect(dataValueReason(one, 'b')).toBeNull();
    expect(dataValueReason(one, 'z')).toBe('UNKNOWN_OPTION');

    const many = field('MULTIPLE_CHOICE', { options: OPTIONS, min: 2, max: 2 });
    expect(dataValueReason(many, ['a', 'c'])).toBeNull();
    expect(dataValueReason(many, ['a'])).toBe('TOO_FEW');
    expect(dataValueReason(many, ['a', 'b', 'c'])).toBe('TOO_MANY');
    expect(dataValueReason(many, ['a', 'a'])).toBe('DUPLICATE_OPTION');
    expect(dataValueReason(many, ['a', 'z'])).toBe('UNKNOWN_OPTION');
    // An empty list is no answer, so a minimum does not apply to it.
    expect(dataValueReason(many, [])).toBeNull();
  });

  it('takes a date as a real YYYY-MM-DD day', () => {
    expect(dataValueReason(field('DATE'), '2026-02-28')).toBeNull();
    expect(dataValueReason(field('DATE'), '2026-02-30')).toBe('INVALID_DATE');
    expect(dataValueReason(field('DATE'), '28.02.2026')).toBe('INVALID_DATE');
  });
});

describe('dataRules', () => {
  it("answers true for a good value and the reason's message for a bad one", () => {
    const rule = dataRules(field('NUMBER', { min: 1 }), (reason) => `bad: ${reason}`);
    expect(rule('2')).toBe(true);
    expect(rule('0')).toBe('bad: BELOW_MIN');
  });
});

describe('labelReason mirrors Core', () => {
  it('requires a label only where asked, and at most 80 characters', () => {
    expect(labelReason(' ', true)).toBe('REQUIRED');
    expect(labelReason('', false)).toBeNull();
    expect(labelReason('x'.repeat(80), true)).toBeNull();
    expect(labelReason('x'.repeat(81), false)).toBe('LENGTH');
  });
});

describe('form and entry values', () => {
  it('shows a stored number with the locale separator and sends it as a number', () => {
    const decimal = field('DECIMAL');
    expect(formValueOf(decimal, { value: 1.25 }, ',')).toBe('1,25');
    expect(formValueOf(decimal, { value: 41.5 }, '.')).toBe('41.5');
    expect(formValueOf(field('NUMBER'), { value: 3 }, ',')).toBe('3');
    expect(entryValueOf(decimal, ' 1,25 ')).toBe(1.25);
    expect(entryValueOf(field('NUMBER'), '-3')).toBe(-3);
    expect(entryValueOf(decimal, '')).toBeNull();
  });

  it('empties every type to null, and keeps a multiple choice in option order', () => {
    expect(entryValueOf(field('TEXT'), '  ')).toBeNull();
    expect(entryValueOf(field('DATE'), null)).toBeNull();
    expect(entryValueOf(field('SINGLE_CHOICE', { options: OPTIONS }), '')).toBeNull();
    expect(entryValueOf(field('MULTIPLE_CHOICE', { options: OPTIONS }), [])).toBeNull();
    expect(entryValueOf(field('MULTIPLE_CHOICE', { options: OPTIONS }), ['c', 'a'])).toEqual([
      'a',
      'c',
    ]);
    expect(entryValueOf(field('YES_NO'), false)).toBe(false);
  });

  it('starts each control on an empty value of its own kind', () => {
    expect(formValueOf(field('TEXT'), undefined, '.')).toBe('');
    expect(formValueOf(field('DATE'), undefined, '.')).toBeNull();
    expect(formValueOf(field('MULTIPLE_CHOICE'), undefined, '.')).toEqual([]);
    expect(formValueOf(field('YES_NO'), undefined, '.')).toBe(false);
    expect(formValueOf(field('YES_NO'), { value: true }, '.')).toBe(true);
  });

  it('reads the same number written two ways as unchanged', () => {
    const decimal = field('DECIMAL');
    expect(sameEntryValue(decimal, entryValueOf(decimal, '1,50'), 1.5)).toBe(true);
    expect(sameEntryValue(decimal, 1.5, 1.25)).toBe(false);
    expect(sameEntryValue(field('MULTIPLE_CHOICE'), ['a', 'b'], ['a', 'b'])).toBe(true);
    expect(sameEntryValue(field('TEXT'), null, 'x')).toBe(false);
  });
});

describe('the messages', () => {
  it('keys each reason in camelCase, as theme message keys must be', () => {
    expect(reasonKey('PATTERN_MISMATCH')).toBe('patternMismatch');
    expect(reasonKey('REQUIRED')).toBe('required');
  });

  it.each([
    ['en-US', enUS],
    ['is-IS', isIS],
  ])('%s has a message for every reason Core gives', (_locale, messages) => {
    const data = (messages as { account: { data: Record<string, Record<string, string>> } }).account
      .data;
    for (const reason of DATA_VALUE_REASONS) expect(data.errors?.[reasonKey(reason)]).toBeTruthy();
    for (const reason of DATA_LABEL_REASONS) {
      expect(data.labelErrors?.[reasonKey(reason)]).toBeTruthy();
    }
  });
});
