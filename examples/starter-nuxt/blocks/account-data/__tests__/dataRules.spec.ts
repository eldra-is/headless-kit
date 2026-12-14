import { describe, expect, it } from 'vitest';
import { validate } from 'vee-validate';
import { enUS as kit } from '@eldrajs/ui';
import { ruleMessage } from '@eldrajs/ui/vee-validate';
import type { DataField, DataFieldType } from '../../../app/storefront/dataTypes';
import {
  DATA_LABEL_REASONS,
  DATA_VALUE_REASONS,
  dataFieldMessages,
  dataFieldRules,
  dataValueReason,
  entryValueOf,
  formValueOf,
  labelMessages,
  labelReason,
  labelRules,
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

/**
 * What a field's rules answer for `value`, run as a `Field*` runs them (a list in order until one
 * fails): `null`, the platform's reason from the field's own check (`own:REASON`), or the kit's
 * message. The kit's rules are registered by `test/setup.ts`.
 */
async function check(
  rules: unknown,
  value: unknown,
  overrides?: Record<string, string>
): Promise<string | null> {
  if (rules === undefined) return null;
  for (const rule of Array.isArray(rules) ? rules : [rules]) {
    const result = await validate(value, rule as Parameters<typeof validate>[1], { name: 'f' });
    if (!result.valid) return ruleMessage(result.errors[0], kit, { overrides }) ?? null;
  }
  return null;
}

const own = (reason: string): string => `own:${reason}`;

describe('dataFieldRules', () => {
  it("names a text's need as the kit's rule, and checks its length and pattern itself", () => {
    const rules = dataFieldRules(
      field('TEXT', { required: true, min: 2, max: 7, pattern: '[A-Z]+' }),
      own
    ) as unknown[];
    expect(rules[0]).toEqual({ required: true });
    expect(rules.slice(1).map((rule) => typeof rule)).toEqual(['function', 'function']);
  });

  it('leaves to the platform a value RE2 and JavaScript read differently', async () => {
    const rules = dataFieldRules(field('TEXT', { pattern: '\\S+' }), own);
    // A non-breaking space is `\s` to JavaScript and not to RE2: the platform keeps it.
    expect(await check(rules, 'a\u00a0b')).toBeNull();
    expect(await check(rules, 'a b')).toBe('own:PATTERN_MISMATCH');
    expect(await check(rules, 'ab')).toBeNull();
  });

  it('refuses a text as the platform does', async () => {
    const rules = dataFieldRules(
      field('TEXT', { required: true, min: 7, max: 7, pattern: '[A-Z]{2}-[0-9]{4}' }),
      own
    );
    expect(await check(rules, '')).toBe(kit.ruleRequired);
    expect(await check(rules, '   ')).toBe(kit.ruleRequired);
    expect(await check(rules, ' AB-1234 ')).toBeNull();
    expect(await check(rules, 'AB-12345')).toBe('own:TOO_LONG');
    expect(await check(rules, 'AB-123')).toBe('own:TOO_SHORT');
    expect(await check(rules, 'ab-1234')).toBe('own:PATTERN_MISMATCH');
    // Long enough as typed, too short once the platform trims it.
    expect(await check(dataFieldRules(field('TEXT', { min: 3 }), own), ' ab ')).toBe(
      'own:TOO_SHORT'
    );
    expect(await check(dataFieldRules(field('TEXT'), own), 'two\nlines')).toBe('own:WRONG_TYPE');
    // The platform's own ceiling when the field sets none, counted in characters.
    expect(await check(dataFieldRules(field('TEXT'), own), 'x'.repeat(201))).toBe('own:TOO_LONG');
    expect(await check(dataFieldRules(field('TEXT', { max: 3 }), own), 'ñññ')).toBeNull();
    expect(await check(dataFieldRules(field('LONG_TEXT'), own), 'two\nlines')).toBeNull();
  });

  it('leaves out a pattern this browser cannot read', async () => {
    const rules = dataFieldRules(field('TEXT', { pattern: '\\pL+(' }), own) as unknown[];
    expect(rules).toHaveLength(2);
    expect(await check(rules, 'anything')).toBeNull();
  });

  it('checks a number with its own rule, which reads a comma', async () => {
    const rules = dataFieldRules(field('NUMBER', { required: true, min: 1, max: 12 }), own);
    expect(await check(rules, '')).toBe(kit.ruleRequired);
    expect(await check(rules, '3,0')).toBeNull();
    expect(await check(rules, '2,5')).toBe('own:WRONG_TYPE');
    expect(await check(rules, '0')).toBe('own:BELOW_MIN');
    expect(await check(rules, '13')).toBe('own:ABOVE_MAX');
    expect(await check(dataFieldRules(field('DECIMAL'), own), '-0,75')).toBeNull();
  });

  it('checks a choice against its options, and a multiple choice by its count', async () => {
    const one = dataFieldRules(field('SINGLE_CHOICE', { required: true, options: OPTIONS }), own);
    expect(one).toEqual({ required: true, one_of: ['a', 'b', 'c'] });
    expect(await check(one, 'b')).toBeNull();
    expect(await check(one, 'z')).toBe(kit.ruleOneOf);
    expect(await check(one, '')).toBe(kit.ruleRequired);

    const many = dataFieldRules(
      field('MULTIPLE_CHOICE', { required: true, options: OPTIONS, min: 2, max: 2 }),
      own
    );
    expect(await check(many, [])).toBe(kit.ruleRequired);
    expect(await check(many, ['a', 'c'])).toBeNull();
    expect(await check(many, ['a'])).toBe('own:TOO_FEW');
    expect(await check(many, ['a', 'b', 'c'])).toBe('own:TOO_MANY');
    expect(await check(many, ['a', 'a'])).toBe('own:DUPLICATE_OPTION');
    expect(await check(many, ['a', 'z'])).toBe(kit.ruleOneOf);
  });

  it('asks a date only to be there, and a box nothing', async () => {
    expect(dataFieldRules(field('DATE', { required: true }), own)).toBe('required');
    expect(dataFieldRules(field('DATE'), own)).toBeUndefined();
    expect(dataFieldRules(field('YES_NO', { required: true }), own)).toBeUndefined();
    expect(await check('required', null)).toBe(kit.ruleRequired);
  });
});

describe("the rules' words", () => {
  it("words each kit rule with the platform's reason", async () => {
    const field_ = field('TEXT', { required: true, min: 7, max: 7, pattern: '[A-Z]{2}-[0-9]{4}' });
    const rules = dataFieldRules(field_, own);
    const words = dataFieldMessages((reason) => `reason:${reason}`);
    expect(await check(rules, '', words)).toBe('reason:REQUIRED');
    expect(await check(rules, 'ab-1234', words)).toBe('own:PATTERN_MISMATCH');
    const one = dataFieldRules(field('SINGLE_CHOICE', { options: OPTIONS }), own);
    expect(await check(one, 'z', words)).toBe('reason:UNKNOWN_OPTION');
  });

  it("words the label's rules with the platform's label reasons", async () => {
    const words = labelMessages((reason) => `label:${reason}`);
    expect(await check(labelRules(true), '', words)).toBe('label:REQUIRED');
    expect(await check(labelRules(true), 'x'.repeat(81), words)).toBe('label:LENGTH');
  });
});

describe('labelRules', () => {
  it('requires a label only where asked, and at most 80 characters', async () => {
    expect(await check(labelRules(true), ' ')).toBe(kit.ruleRequired);
    expect(await check(labelRules(false), '')).toBeNull();
    expect(await check(labelRules(true), 'x'.repeat(80))).toBeNull();
    expect(await check(labelRules(false), 'x'.repeat(81))).toBe(kit.ruleMax(80));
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
