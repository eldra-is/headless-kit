import { validate } from 'vee-validate';

/** What vee-validate's `validate` takes as rules: a rule string or an object of named rules. */
type NamedRules = string | Record<string, unknown>;

/**
 * `rules`, checked on the value with the spaces around it taken off, as the platform takes them off
 * before it checks. A phone keyboard adds a space after a suggested word, and `anna@example.is ` is
 * a good address; the kit's rules, like vee-validate's, judge the value as typed. The refusal is the
 * kit's own (worded by the field's `ruleMessages`, by rule name, as any other), so a field lists
 * `required` beside this, which the kit already reads trimmed and which gives the label its `*`.
 */
export function trimmed(rules: NamedRules): (value: unknown) => Promise<true | string> {
  return async (value) => {
    const result = await validate(typeof value === 'string' ? value.trim() : value, rules);
    return result.valid || (result.errors[0] ?? 'invalid');
  };
}

/** An email field's rules: there, an address once trimmed, and at most the 254 characters of one. */
export const EMAIL_RULES = ['required', trimmed('email'), 'max:254'];
