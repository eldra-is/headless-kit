import { describe, expect, it } from 'vitest';
import { validate } from 'vee-validate';
import { ruleMessage } from '@eldrajs/ui/vee-validate';
import { enUS } from '@eldrajs/ui';
import { formFieldMessages, formFieldRules } from '../blocks/form/validate';
import type { StorefrontFormField } from '../app/storefront/types';

const t = (key: string): string => key;

/**
 * What a field's rules answer for `value`: `null`, or the message key, run as a `Field*` runs them
 * (a list in order until one fails). The kit's rules are registered by `test/setup.ts`.
 */
async function check(field: StorefrontFormField, value: string | boolean): Promise<string | null> {
  const rules = formFieldRules(field, t);
  const list = Array.isArray(rules) ? rules : [rules];
  for (const rule of list) {
    if (rule === undefined) continue;
    const result = await validate(value, rule as Parameters<typeof validate>[1], {
      name: field.id,
    });
    if (!result.valid) {
      return (
        ruleMessage(result.errors[0], enUS, { overrides: formFieldMessages(field, t) }) ?? null
      );
    }
  }
  return null;
}

const text = (validation: StorefrontFormField['validation']): StorefrontFormField => ({
  id: 'code',
  type: 'text',
  required: false,
  label: 'Code',
  validation,
});

describe('formFieldRules', () => {
  it('matches a pattern against the whole value, as the platform does', async () => {
    const field = text({ pattern: '[0-9]{3}' });
    expect(await check(field, '123')).toBeNull();
    expect(await check(field, ' 123 ')).toBeNull();
    expect(await check(field, 'abc123def')).toBe('form.invalidFormat');
    expect(await check(field, '1234')).toBe('form.invalidFormat');
  });

  it('keeps an alternation inside the whole-value match', async () => {
    const field = text({ pattern: 'ab|cd' });
    expect(await check(field, 'cd')).toBeNull();
    expect(await check(field, 'abcd')).toBe('form.invalidFormat');
  });

  it('leaves a pattern this browser cannot compile to the platform', async () => {
    expect(await check(text({ pattern: '(?<x' }), 'anything')).toBeNull();
  });

  it('accepts only a finite number in a number field', async () => {
    const field: StorefrontFormField = { id: 'qty', type: 'number', required: true, label: 'Qty' };
    for (const ok of ['12', '-3.5', '.5', '1e3', '3,5']) {
      expect(await check(field, ok)).toBeNull();
    }
    for (const bad of ['abc', '1,2,3', '1e999', '12px']) {
      expect(await check(field, bad)).toBe('form.invalidNumber');
    }
    expect(await check(field, '')).toBe('form.required');
  });

  it('accepts only an absolute http(s) address in a url field', async () => {
    const field: StorefrontFormField = { id: 'site', type: 'url', required: false, label: 'Site' };
    expect(await check(field, 'https://example.com/a?b=1')).toBeNull();
    expect(await check(field, '')).toBeNull();
    for (const bad of ['example.com', 'javascript:alert(1)', 'ftp://x.test']) {
      expect(await check(field, bad)).toBe('form.invalidUrl');
    }
  });

  it('takes an email address in an email field', async () => {
    const field: StorefrontFormField = { id: 'e', type: 'email', required: true, label: 'Email' };
    expect(await check(field, 'anna@example.is')).toBeNull();
    expect(await check(field, 'not an email')).toBe('form.invalidEmail');
    expect(await check(field, '')).toBe('form.required');
  });

  it('takes every address the platform keeps, Icelandic letters included', async () => {
    const field: StorefrontFormField = { id: 'e', type: 'email', required: true, label: 'Email' };
    for (const address of ['a@b.c', 'jón@dæmi.is', 'anna@hús.is', ' jón@dæmi.is ']) {
      expect(await check(field, address), address).toBeNull();
    }
    // The old pattern's refusals stand: no @, nothing before it, a space, no dot after it.
    for (const address of ['anna', '@hús.is', 'anna@', 'an na@hús.is', 'anna@hús', 'a@@b.is']) {
      expect(await check(field, address), address).toBe('form.invalidEmail');
    }
  });

  it('takes only one of the options in a select', async () => {
    const field: StorefrontFormField = {
      id: 's',
      type: 'select',
      required: false,
      label: 'Topic',
      options: [{ value: 'order', label: 'An order' }],
    };
    expect(await check(field, 'order')).toBeNull();
    expect(await check(field, '')).toBeNull();
    expect(await check(field, 'other')).toBe('form.required');
  });

  it('applies the length rules, at least then at most', async () => {
    const field = text({ minLength: 3, maxLength: 5 });
    expect(await check(field, 'ab')).toBe('form.tooShort');
    expect(await check(field, 'abcdef')).toBe('form.tooLong');
    expect(await check(field, 'abcd')).toBeNull();
  });

  it('judges a typed value with the spaces around it taken off, as the platform does', async () => {
    const email: StorefrontFormField = { id: 'e', type: 'email', required: true, label: 'Email' };
    expect(await check(email, ' anna@example.is ')).toBeNull();
    expect(await check(email, '   ')).toBe('form.required');
    const optional = { ...email, required: false };
    expect(await check(optional, '   ')).toBeNull();
    const short = text({ minLength: 3, maxLength: 4 });
    expect(await check(short, '  ab  ')).toBe('form.tooShort');
    expect(await check(short, '  abcd  ')).toBeNull();
    const url: StorefrontFormField = { id: 'u', type: 'url', required: false, label: 'Site' };
    expect(await check(url, ' https://example.is ')).toBeNull();
  });

  it('needs a required box ticked, and leaves an optional one alone', async () => {
    const box: StorefrontFormField = { id: 'ok', type: 'consent', required: true, label: 'OK' };
    expect(await check(box, false)).toBe('form.requiredCheckbox');
    expect(await check(box, true)).toBeNull();
    expect(formFieldRules({ ...box, required: false }, t)).toBeUndefined();
  });
});
