import { validate } from 'vee-validate';
import { beforeAll, describe, expect, it } from 'vitest';
import { enUS } from '../../messages/en-US';
import { isIS } from '../../messages/is-IS';
import { defineValidationRules } from '../defineRules';
import {
  readRuleToken,
  ruleMessage,
  rulesMaxLength,
  rulesRequire,
  VALIDATION_RULES,
  type RuleParams,
} from '../rules';

/** The rule's answer: `true`, or the name of the rule that failed (read from its token). */
function check(rule: string, value: unknown, params?: RuleParams): true | string {
  const answer = VALIDATION_RULES[rule]!(value, params);
  return answer === true ? true : (readRuleToken(answer)?.rule ?? answer);
}

const EMPTY = [null, undefined, '', []];

describe('the kit rule set', () => {
  it('names exactly the rules @vee-validate/rules users write', () => {
    expect(Object.keys(VALIDATION_RULES).sort()).toEqual(
      [
        'between',
        'confirmed',
        'decimal',
        'digits',
        'email',
        'integer',
        'length',
        'max',
        'max_value',
        'min',
        'min_value',
        'not_one_of',
        'numeric',
        'one_of',
        'regex',
        'required',
        'url',
      ].sort()
    );
  });

  it.each(
    Object.keys(VALIDATION_RULES).filter((rule) => rule !== 'required' && rule !== 'confirmed')
  )('%s passes an empty value', (rule) => {
    const params: Record<string, RuleParams> = {
      min: ['3'],
      max: ['3'],
      min_value: ['3'],
      max_value: ['3'],
      between: ['1', '3'],
      regex: [/^a$/],
      length: ['3'],
      digits: ['3'],
      one_of: ['a'],
      not_one_of: [''],
    };
    for (const value of EMPTY) expect(check(rule, value, params[rule])).toBe(true);
  });

  it('required refuses null, undefined, false, an empty list and blank text, and takes the rest', () => {
    for (const value of [null, undefined, false, [], '', '   ']) {
      expect(check('required', value)).toBe('required');
    }
    for (const value of ['a', 0, true, ['a'], ' x ']) expect(check('required', value)).toBe(true);
  });

  it('email takes what the platform takes (Go net/mail), Icelandic letters included', () => {
    for (const value of [
      'name@example.com',
      "o'neil+shop@mail.example.is",
      'a@b.c',
      'jón@dæmi.is',
      'anna@hús.is',
      'a!#$%&*/=?^`{|}~@x.is',
      'a@[1.2.3.4]',
      'a@1.2',
    ]) {
      expect(check('email', value), value).toBe(true);
    }
  });

  it('email refuses what the platform refuses, item by item in a list', () => {
    for (const value of [
      'name',
      'name@',
      '@example.com',
      'a@b',
      'a..b@example.com',
      '.a@b.c',
      'a.@b.c',
      'a@.b.c',
      'a@b..c',
      'a@b.c.',
      'a@@b.c',
      'a b@c.d',
      '"ab"@c.d',
      'a(b)@c.d',
      'a@b.c (x)',
      'Anna <anna@hús.is>',
      'a\\b@c.d',
      'a:b@c.d',
      'a]@b.c',
      'a\u007f@b.c',
    ]) {
      expect(check('email', value), value).toBe('email');
    }
    expect(check('email', ['a@example.com', 'b@example.com'])).toBe(true);
    expect(check('email', ['a@example.com', 'nope'])).toBe('email');
  });

  it('min and max count characters, so an emoji is one, from a list or an object param', () => {
    expect(check('min', 'abc', ['3'])).toBe(true);
    expect(check('min', 'ab', ['3'])).toBe('min');
    expect(check('max', 'abc', ['3'])).toBe(true);
    expect(check('max', 'abcd', ['3'])).toBe('max');
    expect(check('max', '😀😀😀', ['3'])).toBe(true);
    expect(check('max', 'abcd', { length: 4 })).toBe(true);
    expect(check('min', ['abc', 'a'], ['2'])).toBe('min');
  });

  it('min_value and max_value compare numbers, and a list needs an item', () => {
    expect(check('min_value', '3', ['3'])).toBe(true);
    expect(check('min_value', 2.5, ['3'])).toBe('min_value');
    expect(check('max_value', '3', ['3'])).toBe(true);
    expect(check('max_value', 4, { max: 3 })).toBe('max_value');
    expect(check('min_value', [4, 5], ['3'])).toBe(true);
    expect(check('max_value', 'abc', ['3'])).toBe('max_value');
  });

  it('between takes both ends, from a list or an object', () => {
    expect(check('between', '1', ['1', '3'])).toBe(true);
    expect(check('between', 3, { min: 1, max: 3 })).toBe(true);
    expect(check('between', '0', ['1', '3'])).toBe('between');
    expect(check('between', 4, { min: 1, max: 3 })).toBe('between');
  });

  it('numeric is digits only; integer allows a minus sign', () => {
    expect(check('numeric', '0123')).toBe(true);
    expect(check('numeric', '٣٤')).toBe(true);
    for (const value of ['-1', '1.5', '1e3', ' 1']) expect(check('numeric', value)).toBe('numeric');
    expect(check('integer', '-12')).toBe(true);
    expect(check('integer', 12)).toBe(true);
    for (const value of ['1.0', '+1', 'one']) expect(check('integer', value)).toBe('integer');
  });

  it('decimal takes a number with any decimal places, or at most `decimals`, with its separator', () => {
    for (const value of ['1', '-1.25', '+0.5', '.5', 3.75])
      expect(check('decimal', value)).toBe(true);
    for (const value of ['1.', '1.2.3', 'abc', '1e3', '-']) {
      expect(check('decimal', value)).toBe('decimal');
    }
    expect(check('decimal', '1.25', ['2'])).toBe(true);
    expect(check('decimal', '1.255', ['2'])).toBe('decimal');
    expect(check('decimal', '1,25', ['2', ','])).toBe(true);
    expect(check('decimal', '1.25', { decimals: 2, separator: ',' })).toBe('decimal');
    expect(check('decimal', '1', ['0'])).toBe(true);
    expect(check('decimal', '1.5', ['0'])).toBe('decimal');
  });

  it('regex tests the pattern, from a RegExp or a string, and a global one every time', () => {
    expect(check('regex', 'IS-123', [/^[A-Z]{2}-\d+$/])).toBe(true);
    expect(check('regex', 'is-123', [/^[A-Z]{2}-\d+$/])).toBe('regex');
    expect(check('regex', 'ab', ['^a'])).toBe(true);
    const global = /a/g;
    expect(check('regex', 'a', [global])).toBe(true);
    expect(check('regex', 'a', [global])).toBe(true);
  });

  it('length measures text, a number’s digits and a list’s items exactly', () => {
    expect(check('length', 'abc', ['3'])).toBe(true);
    expect(check('length', 'ab', ['3'])).toBe('length');
    expect(check('length', 123, ['3'])).toBe(true);
    expect(check('length', ['a', 'b'], ['2'])).toBe(true);
  });

  it('digits is exactly that many digits', () => {
    expect(check('digits', '1234', ['4'])).toBe(true);
    expect(check('digits', '123', ['4'])).toBe('digits');
    expect(check('digits', '12a4', ['4'])).toBe('digits');
  });

  it('one_of and not_one_of compare loosely, and a list item by item', () => {
    expect(check('one_of', 'b', ['a', 'b'])).toBe(true);
    expect(check('one_of', 1, ['1', '2'])).toBe(true);
    expect(check('one_of', 'c', ['a', 'b'])).toBe('one_of');
    expect(check('one_of', ['a', 'c'], ['a', 'b'])).toBe('one_of');
    expect(check('not_one_of', 'c', ['a', 'b'])).toBe(true);
    expect(check('not_one_of', 'a', ['a', 'b'])).toBe('not_one_of');
  });

  it('confirmed compares with its target as text, an empty value too', () => {
    expect(check('confirmed', 'secret', ['secret'])).toBe(true);
    expect(check('confirmed', 'secret', { target: 'other' })).toBe('confirmed');
    expect(check('confirmed', '', ['secret'])).toBe('confirmed');
    expect(check('confirmed', '', [''])).toBe(true);
  });

  it('url takes what URL parses, and a pattern when one is given', () => {
    expect(check('url', 'https://example.com/a?b=c')).toBe(true);
    expect(check('url', 'example.com')).toBe('url');
    expect(check('url', 'http://example.com', [/^https:/])).toBe('url');
    expect(check('url', 'https://example.com', [/^https:/])).toBe(true);
  });
});

describe('rule strings through vee-validate', () => {
  beforeAll(() => {
    defineValidationRules();
    // Twice: a second call only registers the same rules again.
    defineValidationRules();
  });

  async function firstError(value: unknown, rules: string | Record<string, unknown>) {
    const result = await validate(value, rules, { name: 'field' });
    return result.valid ? true : (readRuleToken(result.errors[0])?.rule ?? result.errors[0]);
  }

  it('read the same strings and objects Studio writes', async () => {
    expect(await firstError('', 'required|email|max:254')).toBe('required');
    expect(await firstError('nope', 'required|email|max:254')).toBe('email');
    expect(await firstError('a@example.com', 'required|email|max:254')).toBe(true);
    expect(await firstError('abcd', { required: true, max: 3 })).toBe('max');
    expect(await firstError('12', 'between:1,10')).toBe('between');
    expect(await firstError('x', { one_of: ['a', 'b'] })).toBe('one_of');
    expect(await firstError('B-1', { regex: /^[A-Z]-\d$/ })).toBe(true);
  });

  it('a bound left undefined bounds nothing, as `{ max: field.maxLength }` with no maximum gives', async () => {
    for (const rule of ['min', 'max', 'min_value', 'max_value', 'length', 'digits', 'regex']) {
      expect(await firstError('12', { [rule]: undefined }), rule).toBe(true);
    }
    expect(await firstError('12', { between: { min: undefined, max: 20 } })).toBe(true);
    expect(await firstError('12', { between: { min: undefined, max: 5 } })).toBe('max_value');
    // `required` left undefined is still enforced, as vee-validate drops a rule only when false.
    expect(await firstError('', { required: undefined, max: undefined })).toBe('required');
  });

  it('confirmed reads another field’s value with @target', async () => {
    const values = { password: 'secret' };
    const ok = await validate('secret', 'confirmed:@password', { name: 'again', values });
    const no = await validate('other', 'confirmed:@password', { name: 'again', values });
    expect(ok.valid).toBe(true);
    expect(readRuleToken(no.errors[0])?.rule).toBe('confirmed');
  });
});

describe('rule messages', () => {
  const token = (rule: string, value: unknown, params?: RuleParams) =>
    VALIDATION_RULES[rule]!(value, params) as string;

  it('say each rule in English, with its parameters', () => {
    expect(ruleMessage(token('required', ''), enUS)).toBe('This field is required.');
    expect(ruleMessage(token('max', 'abcd', ['3']), enUS)).toBe('Enter no more than 3 characters.');
    expect(ruleMessage(token('min', 'a', ['2']), enUS)).toBe('Enter at least 2 characters.');
    expect(ruleMessage(token('max', 'ab', ['1']), enUS)).toBe('Enter no more than 1 character.');
    expect(ruleMessage(token('between', 0, ['1', '1000']), enUS)).toBe(
      'Enter a number from 1 to 1,000.'
    );
    expect(ruleMessage(token('decimal', '1.234', ['2']), enUS)).toBe(
      'Enter a number with no more than 2 decimal places.'
    );
  });

  it('say each rule in Icelandic, with numbers written the Icelandic way', () => {
    expect(ruleMessage(token('required', ''), isIS)).toBe('Þennan reit þarf að fylla út.');
    expect(ruleMessage(token('max', 'abcd', ['3']), isIS)).toBe(
      'Hér mega vera í mesta lagi 3 stafir.'
    );
    // The verb agrees with the noun: one (and 21, 31, …) takes the singular.
    expect(ruleMessage(token('max', 'a'.repeat(22), ['21']), isIS)).toBe(
      'Hér má vera í mesta lagi 21 stafur.'
    );
    expect(ruleMessage(token('min', 'a', ['21']), isIS)).toBe(
      'Hér þarf að vera að minnsta kosti 21 stafur.'
    );
    expect(ruleMessage(token('length', 'ab', ['11']), isIS)).toBe(
      'Hér þurfa að vera nákvæmlega 11 stafir.'
    );
    expect(ruleMessage(token('min_value', 1, ['2.5']), isIS, { locale: 'is-IS' })).toBe(
      'Talan má ekki vera lægri en 2,5.'
    );
  });

  it('take a field’s own words over the package’s, for that rule only', () => {
    const overrides = { required: 'Enter your email address.' };
    expect(ruleMessage(token('required', ''), enUS, { overrides })).toBe(
      'Enter your email address.'
    );
    expect(ruleMessage(token('email', 'x'), enUS, { overrides })).toBe(
      'Enter a valid email address.'
    );
  });

  it('leave any other message as it is', () => {
    expect(ruleMessage('Pick a date.', enUS)).toBe('Pick a date.');
    expect(ruleMessage(undefined, enUS)).toBeUndefined();
  });

  it('have a message for every rule in both locales', () => {
    for (const messages of [enUS, isIS]) {
      for (const rule of Object.keys(VALIDATION_RULES)) {
        const answer = VALIDATION_RULES[rule]!(rule === 'required' ? '' : '\u0001', ['0', '0']);
        if (answer === true) continue;
        const text = ruleMessage(answer, messages);
        expect(text, rule).toBeTruthy();
        expect(text, rule).not.toContain('eldra-rule');
      }
    }
  });
});

describe('what a rule expression says about its field', () => {
  it('is required when a string or an object names required', () => {
    expect(rulesRequire('required|email')).toBe(true);
    expect(rulesRequire({ required: true, max: 3 })).toBe(true);
    expect(rulesRequire({ required: false })).toBe(false);
    expect(rulesRequire({ required: undefined })).toBe(true);
    expect(rulesRequire({ max: 3 })).toBe(false);
    expect(rulesRequire('email')).toBe(false);
    expect(rulesRequire(() => true)).toBe(false);
    expect(rulesRequire(undefined)).toBe(false);
  });

  it('has a max length when a string or an object names max', () => {
    expect(rulesMaxLength('required|max:80')).toBe(80);
    expect(rulesMaxLength({ max: 254 })).toBe(254);
    expect(rulesMaxLength({ max: { length: 12 } })).toBe(12);
    expect(rulesMaxLength('max_value:80')).toBeUndefined();
    expect(rulesMaxLength(() => true)).toBeUndefined();
  });

  it('has none when max names no number, since the rule then bounds nothing', () => {
    expect(rulesMaxLength('max')).toBeUndefined();
    expect(rulesMaxLength('required|max')).toBeUndefined();
    expect(rulesMaxLength({ max: true })).toBeUndefined();
    expect(rulesMaxLength({ max: '' })).toBeUndefined();
    expect(rulesMaxLength({ max: 'many' })).toBeUndefined();
    expect(rulesMaxLength({ max: '80' })).toBe(80);
  });
});
