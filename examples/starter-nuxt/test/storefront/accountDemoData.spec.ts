import { describe, expect, it } from 'vitest';
import { createDemoAccount } from '../../app/storefront/accountDemo';
import {
  checkDataValue,
  checkDataValues,
  DEMO_DATA_TYPES,
} from '../../app/storefront/accountDemoData';
import type { DataEntryValue, DataField } from '../../app/storefront/dataTypes';

const ALL = DEMO_DATA_TYPES.find((type) => type.key === 'all-fields')!;
const field = (key: string): DataField => ALL.fields.find((candidate) => candidate.key === key)!;

/** Each case: the field, the value given, and what the platform answers (a kept value or a reason). */
function expectChecks(key: string, cases: Array<[DataEntryValue, { value: unknown } | string]>) {
  for (const [given, answer] of cases) {
    expect(checkDataValue(field(key), given), `${key} ${JSON.stringify(given)}`).toEqual(
      typeof answer === 'string' ? { reason: answer } : answer
    );
  }
}

describe('the demo checks a value as the shop does', () => {
  it('a text: its length, its pattern matched whole, one line', () => {
    expectChecks('memberCode', [
      ['  AB-1234 ', { value: 'AB-1234' }],
      ['AB-12', 'TOO_SHORT'],
      ['AB-12345', 'TOO_LONG'],
      ['ab-1234', 'PATTERN_MISMATCH'],
      ['AB\n1234', 'WRONG_TYPE'],
      [1234, 'WRONG_TYPE'],
      ['   ', { value: null }],
    ]);
    const digits: DataField = {
      key: 'digits',
      type: 'TEXT',
      label: 'Digits',
      required: false,
      sensitive: false,
      options: [],
      pattern: '[0-9]+|x',
    };
    // Anchored whole, alternatives included: a match inside the text is not enough.
    expect(checkDataValue(digits, 'a12')).toEqual({ reason: 'PATTERN_MISMATCH' });
    expect(checkDataValue(digits, '12x')).toEqual({ reason: 'PATTERN_MISMATCH' });
    expect(checkDataValue(digits, 'x')).toEqual({ value: 'x' });
    expect(checkDataValue({ ...digits, pattern: '(' }, '1')).toEqual({
      reason: 'PATTERN_MISMATCH',
    });
    // Past the platform's own ceiling, whatever the field allows.
    expect(checkDataValue({ ...digits, pattern: undefined }, '1'.repeat(201))).toEqual({
      reason: 'TOO_LONG',
    });
  });

  it('a long text: several lines, its length in characters', () => {
    expectChecks('notes', [
      ['Wool\r\nand nuts', { value: 'Wool\nand nuts' }],
      ['ok', 'TOO_SHORT'],
      ['ð'.repeat(500), { value: 'ð'.repeat(500) }],
      ['ð'.repeat(501), 'TOO_LONG'],
    ]);
  });

  it('a number: whole, within its bounds, typed or given', () => {
    expectChecks('household', [
      [3, { value: 3 }],
      ['4', { value: 4 }],
      ['2.0', { value: 2 }],
      [0, 'BELOW_MIN'],
      ['13', 'ABOVE_MAX'],
      ['2.5', 'WRONG_TYPE'],
      ['1e1', 'WRONG_TYPE'],
      ['two', 'WRONG_TYPE'],
      [true, 'WRONG_TYPE'],
      ['', { value: null }],
    ]);
  });

  it('a decimal: a comma read as a point, within its bounds', () => {
    expectChecks('shoeSize', [
      ['42,5', { value: 42.5 }],
      [50.5, { value: 50.5 }],
      ['29,5', 'BELOW_MIN'],
      [51, 'ABOVE_MAX'],
      ['4,2,5', 'WRONG_TYPE'],
      ['0x2A', 'WRONG_TYPE'],
    ]);
  });

  it('a single choice: one of its options', () => {
    expectChecks('contactTime', [
      ['evening', { value: 'evening' }],
      ['noon', 'UNKNOWN_OPTION'],
      [['evening'], 'WRONG_TYPE'],
      ['', { value: null }],
    ]);
  });

  it('a multiple choice: known options, once each, as many as it allows, in its order', () => {
    expectChecks('rooms', [
      [['office', 'living'], { value: ['living', 'office'] }],
      [['living'], 'TOO_FEW'],
      [['living', 'bedroom', 'kitchen', 'office'], 'TOO_MANY'],
      [['living', 'attic'], 'UNKNOWN_OPTION'],
      [['living', 'living'], 'DUPLICATE_OPTION'],
      ['living', 'WRONG_TYPE'],
      [[], { value: null }],
    ]);
  });

  it('a date: a real day written YYYY-MM-DD', () => {
    expectChecks('birthday', [
      ['1990-06-21', { value: '1990-06-21' }],
      ['2026-02-29', 'INVALID_DATE'],
      ['2028-02-29', { value: '2028-02-29' }],
      ['21.06.1990', 'INVALID_DATE'],
      ['1990-6-21', 'INVALID_DATE'],
      [1990, 'WRONG_TYPE'],
    ]);
  });

  it('a yes or no: a boolean, never a word', () => {
    expectChecks('giftWrap', [
      [false, { value: false }],
      ['yes', 'WRONG_TYPE'],
      [1, 'WRONG_TYPE'],
    ]);
  });
});

describe('the demo checks a save as the shop does', () => {
  const stored = { memberCode: 'NW-2048', contactTime: 'evening', favouriteColour: 'Teal' };

  it('names an unknown field, a retired field given a value and a required one left empty', () => {
    expect(
      checkDataValues(ALL, stored, { shoe: '42', favouriteColour: 'Red', memberCode: null })
    ).toEqual({
      refused: { shoe: 'UNKNOWN_FIELD', favouriteColour: 'RETIRED', memberCode: 'REQUIRED' },
    });
  });

  it('keeps what it was not given, clears a null and keeps the values as the shop does', () => {
    expect(
      checkDataValues(ALL, stored, { favouriteColour: null, shoeSize: '41,5', household: null })
    ).toEqual({ values: { memberCode: 'NW-2048', contactTime: 'evening', shoeSize: 41.5 } });
  });

  it('answers every refused field at once, the way the gateway does', async () => {
    const account = createDemoAccount({ lines: [] });
    await account.loadSession();
    await expect(
      account.saveDataEntry('data-all-fields', 'all-fields', {
        values: {
          memberCode: 'AB-12',
          household: 20,
          rooms: ['living'],
          birthday: '2026-13-01',
          contactTime: 'noon',
        },
      })
    ).resolves.toEqual({
      ok: false,
      reason: 'invalid',
      errorId: 'DATA_TYPE_VALUES_INVALID',
      fields: {
        memberCode: 'TOO_SHORT',
        household: 'ABOVE_MAX',
        rooms: 'TOO_FEW',
        birthday: 'INVALID_DATE',
        contactTime: 'UNKNOWN_OPTION',
      },
    });
  });
});
