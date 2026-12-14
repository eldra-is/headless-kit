import { describe, expect, it } from 'vitest';
import { validate } from 'vee-validate';
import { enUS } from '@eldrajs/ui';
import { ruleMessage, rulesMaxLength, rulesRequire } from '@eldrajs/ui/vee-validate';
import { EMAIL_RULES, trimmed } from '../app/utils/trimmedRule';

/** What a field with `EMAIL_RULES` shows for `value`: `null`, or the kit's words for its refusal. */
async function emailError(value: string): Promise<string | null> {
  for (const rule of EMAIL_RULES) {
    const result = await validate(value, rule as Parameters<typeof validate>[1]);
    if (!result.valid) return ruleMessage(result.errors[0], enUS) ?? null;
  }
  return null;
}

describe('trimmed', () => {
  it('checks the value with the spaces around it taken off', async () => {
    const rule = trimmed('email');
    expect(await rule(' anna@example.is ')).toBe(true);
    expect(ruleMessage((await rule('anna@')) as string, enUS)).toBe(enUS.ruleEmail);
  });

  it('answers the refusal as a kit rule, so a field words it by rule name', async () => {
    const refusal = (await trimmed({ min: 3 })(' ab ')) as string;
    expect(ruleMessage(refusal, enUS, { overrides: { min: 'Too short.' } })).toBe('Too short.');
  });
});

describe('EMAIL_RULES', () => {
  it('asks for an address, takes one with a trailing space, and caps it at 254 characters', async () => {
    expect(rulesRequire(EMAIL_RULES)).toBe(true);
    expect(rulesMaxLength(EMAIL_RULES)).toBe(254);
    expect(await emailError('')).toBe(enUS.ruleRequired);
    expect(await emailError('anna@example.is ')).toBeNull();
    for (const address of ['a@b.c', 'jón@dæmi.is', 'anna@hús.is']) {
      expect(await emailError(address), address).toBeNull();
    }
    expect(await emailError('not an email')).toBe(enUS.ruleEmail);
  });
});
