import type { UiMessages } from '../composables/useMessages';
import { formatNumber } from '../utils/number-format';

/**
 * The kit's own validation rules: the names and parameter shapes of `@vee-validate/rules`, so one
 * rule string (`'required|email|max:254'`) means the same in Studio and in a theme, written here so
 * the package takes on no dependency for them.
 *
 * Nothing in this file imports vee-validate: `defineValidationRules()` (in `./defineRules.ts`) is
 * what registers them. Each validator answers `true`, or a **rule token** naming the rule and the
 * parameters its message needs. A `Field*` turns that token into the message in its own locale
 * (`ruleMessage`), from the package's messages, the field's `ruleMessages`, or the app's own; so the
 * message follows a locale switch and one field can say something else than the others.
 *
 * Every rule but `required` and `confirmed` passes an empty value (`null`, `undefined`, `''`, `[]`),
 * as `@vee-validate/rules` does: whether a field must be filled in is `required`'s question alone.
 */

/** The parameters vee-validate hands a rule: a list for `max:80`, or what an object rule gave. */
export type RuleParams = readonly unknown[] | Readonly<Record<string, unknown>> | undefined;

export type RuleValidator = (value: unknown, params?: RuleParams) => true | string;

/** What a failed rule carries to its message. */
export interface RuleFailure {
  rule: string;
  params: Record<string, string | number>;
}

/**
 * Marks a string as a rule token rather than a message. A control character no message is written
 * with, so a consumer's own message can never be read as one.
 */
const TOKEN_PREFIX = '\u0000eldra-rule:';

function fail(rule: string, params: Record<string, string | number> = {}): string {
  return `${TOKEN_PREFIX}${JSON.stringify({ rule, params })}`;
}

/** The failure a rule token describes, or `null` for any other string (a message, or nothing). */
export function readRuleToken(message: string | undefined | null): RuleFailure | null {
  if (typeof message !== 'string' || !message.startsWith(TOKEN_PREFIX)) return null;
  try {
    const parsed = JSON.parse(message.slice(TOKEN_PREFIX.length)) as Partial<RuleFailure>;
    if (typeof parsed.rule !== 'string') return null;
    return { rule: parsed.rule, params: parsed.params ?? {} };
  } catch {
    return null;
  }
}

function isEmpty(value: unknown): boolean {
  return (
    value === null ||
    value === undefined ||
    value === '' ||
    (Array.isArray(value) && value.length === 0)
  );
}

/** `@vee-validate/rules`' `getSingleParam`: the first of a list, or a named one of an object. */
function param(params: RuleParams, name: string): unknown {
  if (params === undefined) return undefined;
  return Array.isArray(params) ? params[0] : (params as Record<string, unknown>)[name];
}

/**
 * A rule's number, or `undefined` when none was given: `{ max: field.maxLength }` with no maximum
 * reaches the rule as `[undefined]` (vee-validate drops a rule only when it is `false`), and
 * `Number(undefined)` is `NaN`, which every comparison fails. A bound that was not given bounds
 * nothing.
 */
function asNumberParam(value: unknown): number | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  return Number(value);
}

const required: RuleValidator = (value) => {
  if (value === null || value === undefined || value === false) return fail('required');
  if (Array.isArray(value) && value.length === 0) return fail('required');
  return String(value).trim().length > 0 || fail('required');
};

/*
 * An address as the platform takes one (Go's `net/mail`, a plain address with no display name),
 * which is deliberately more permissive than `@vee-validate/rules`' (zod's ASCII pattern): any
 * letter in either part (`jón@dæmi.is`, `anna@hús.is`), a one-letter top-level domain (`a@b.c`),
 * and a bracketed address literal. The parts are dot-atoms: no dot first, last or twice running.
 * The domain needs a dot. What the platform refuses this refuses too: a space or control
 * character, `()<>[]:;@\,"` outside a literal, a quoted local part, a display name.
 */
const ATEXT = '[^\\x00-\\x20\\x7f()<>\\[\\]:;@\\\\,".]';
const DOT_ATOM = `${ATEXT}+(?:\\.${ATEXT}+)*`;
const DOMAIN_LITERAL = '\\[(?=[^\\]]*\\.)[^\\x00-\\x20\\x7f\\[\\]\\\\]+\\]';
const EMAIL = new RegExp(`^${DOT_ATOM}@(?:${ATEXT}+(?:\\.${ATEXT}+)+|${DOMAIN_LITERAL})$`, 'u');

const email: RuleValidator = (value) => {
  if (isEmpty(value)) return true;
  const values = Array.isArray(value) ? value : [value];
  return values.every((item) => EMAIL.test(String(item))) || fail('email');
};

/** Length in characters (code points), as `@vee-validate/rules` counts: an emoji is one. */
function charLength(value: unknown): number {
  return [...String(value)].length;
}

const min: RuleValidator = (value, params) => {
  if (isEmpty(value)) return true;
  const length = asNumberParam(param(params, 'length'));
  if (length === undefined) return true;
  const values = Array.isArray(value) ? value : [value];
  return values.every((item) => charLength(item) >= length) || fail('min', { length });
};

const max: RuleValidator = (value, params) => {
  if (isEmpty(value)) return true;
  const length = asNumberParam(param(params, 'length'));
  if (length === undefined) return true;
  const values = Array.isArray(value) ? value : [value];
  return values.every((item) => charLength(item) <= length) || fail('max', { length });
};

const minValue: RuleValidator = (value, params) => {
  if (isEmpty(value)) return true;
  const bound = asNumberParam(param(params, 'min'));
  if (bound === undefined) return true;
  const ok = Array.isArray(value)
    ? value.length > 0 && value.every((item) => Number(item) >= bound)
    : Number(value) >= bound;
  return ok || fail('min_value', { min: bound });
};

const maxValue: RuleValidator = (value, params) => {
  if (isEmpty(value)) return true;
  const bound = asNumberParam(param(params, 'max'));
  if (bound === undefined) return true;
  const ok = Array.isArray(value)
    ? value.length > 0 && value.every((item) => Number(item) <= bound)
    : Number(value) <= bound;
  return ok || fail('max_value', { max: bound });
};

const between: RuleValidator = (value, params) => {
  if (isEmpty(value)) return true;
  const lower = asNumberParam(
    Array.isArray(params) ? params[0] : (params as Record<string, unknown> | undefined)?.min
  );
  const upper = asNumberParam(
    Array.isArray(params) ? params[1] : (params as Record<string, unknown> | undefined)?.max
  );
  const values = Array.isArray(value) ? value : [value];
  const ok = values.every(
    (item) =>
      (lower === undefined || lower <= Number(item)) &&
      (upper === undefined || upper >= Number(item))
  );
  if (ok) return true;
  // With one bound missing the refusal is the other bound's, worded as that one-sided rule.
  if (lower === undefined) return upper === undefined || fail('max_value', { max: upper });
  if (upper === undefined) return fail('min_value', { min: lower });
  return fail('between', { min: lower, max: upper });
};

const DIGITS = /^[0-9]+$/;
const ARABIC_DIGITS = /^[٠١٢٣٤٥٦٧٨٩]+$/;

const numeric: RuleValidator = (value) => {
  if (isEmpty(value)) return true;
  const values = Array.isArray(value) ? value : [value];
  return (
    values.every((item) => DIGITS.test(String(item)) || ARABIC_DIGITS.test(String(item))) ||
    fail('numeric')
  );
};

const INTEGER = /^-?[0-9]+$/;

const integer: RuleValidator = (value) => {
  if (isEmpty(value)) return true;
  const values = Array.isArray(value) ? value : [value];
  return values.every((item) => INTEGER.test(String(item))) || fail('integer');
};

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Not in `@vee-validate/rules` 4 (it was in vee-validate 2): `decimal:decimals,separator`, a number
 * with at most `decimals` digits after the `separator` (`*`, the default, any number of them; `.`
 * the default separator). An optional sign, at least one digit, and no exponent.
 */
const decimal: RuleValidator = (value, params) => {
  if (isEmpty(value)) return true;
  const list = Array.isArray(params) ? params : undefined;
  const named = list === undefined ? (params as Record<string, unknown> | undefined) : undefined;
  const rawDecimals = list?.[0] ?? named?.decimals;
  const decimals =
    rawDecimals === undefined || rawDecimals === '' || rawDecimals === '*'
      ? '*'
      : Number(rawDecimals);
  const separator = String(list?.[1] ?? named?.separator ?? '.');
  const fraction = decimals === '*' ? '\\d+' : decimals === 0 ? '' : `\\d{1,${decimals}}`;
  const sep = escapeRegExp(separator);
  const pattern =
    fraction === ''
      ? /^[-+]?\d+$/
      : new RegExp(`^[-+]?(?:\\d+(?:${sep}${fraction})?|${sep}${fraction})$`);
  const values = Array.isArray(value) ? value : [value];
  const ok = values.every((item) => pattern.test(String(item)));
  if (ok) return true;
  return decimals === '*' ? fail('decimal') : fail('decimal', { decimals });
};

const regex: RuleValidator = (value, params) => {
  if (isEmpty(value)) return true;
  const raw = param(params, 'regex');
  if (raw === undefined || raw === null || raw === '') return true;
  const pattern = raw instanceof RegExp ? raw : new RegExp(String(raw));
  const values = Array.isArray(value) ? value : [value];
  return (
    values.every((item) => {
      // A `g` or `y` pattern carries `lastIndex` from one test to the next.
      pattern.lastIndex = 0;
      return pattern.test(String(item));
    }) || fail('regex')
  );
};

/** As `@vee-validate/rules` measures it: a string's `length`, a number's digits, a list's items. */
const length: RuleValidator = (value, params) => {
  if (isEmpty(value)) return true;
  const expected = asNumberParam(param(params, 'length'));
  if (expected === undefined) return true;
  let measured = (typeof value === 'number' ? String(value) : value) as { length?: number };
  if (!measured.length) measured = Array.from(measured as unknown as Iterable<unknown>);
  return measured.length === expected || fail('length', { length: expected });
};

const digits: RuleValidator = (value, params) => {
  if (isEmpty(value)) return true;
  const expected = asNumberParam(param(params, 'length'));
  if (expected === undefined) return true;
  const values = Array.isArray(value) ? value : [value];
  return (
    values.every((item) => {
      const text = String(item);
      return /^[0-9]*$/.test(text) && text.length === expected;
    }) || fail('digits', { length: expected })
  );
};

function listOf(params: RuleParams): unknown[] {
  if (params === undefined) return [];
  return Array.isArray(params) ? params : Object.values(params);
}

function isOneOf(value: unknown, list: unknown[]): boolean {
  if (Array.isArray(value)) return value.every((item) => isOneOf(item, list));
  // Loose, as `@vee-validate/rules` compares: `one_of:1,2` takes the number 1 and the text "1".
  // eslint-disable-next-line eqeqeq
  return list.some((item) => item == value);
}

const oneOf: RuleValidator = (value, params) => {
  if (isEmpty(value)) return true;
  return isOneOf(value, listOf(params)) || fail('one_of');
};

const notOneOf: RuleValidator = (value, params) => {
  if (isEmpty(value)) return true;
  return !isOneOf(value, listOf(params)) || fail('not_one_of');
};

/**
 * `confirmed:@password`: the value equals another field's, compared as text. Like
 * `@vee-validate/rules`' own, it does not pass an empty value of its own accord: an empty field
 * matches only an empty target.
 */
const confirmed: RuleValidator = (value, params) => {
  const target = param(params, 'target');
  return String(value) === String(target) || fail('confirmed');
};

const url: RuleValidator = (value, params) => {
  if (isEmpty(value)) return true;
  try {
    new URL(String(value));
  } catch {
    return fail('url');
  }
  const raw = param(params, 'pattern');
  if (raw === undefined || raw === null || raw === '') return true;
  const pattern = raw instanceof RegExp ? raw : new RegExp(String(raw));
  pattern.lastIndex = 0;
  return pattern.test(String(value)) || fail('url');
};

/** Every rule `defineValidationRules()` registers, by the name a rule string uses. */
export const VALIDATION_RULES: Readonly<Record<string, RuleValidator>> = {
  required,
  email,
  min,
  max,
  min_value: minValue,
  max_value: maxValue,
  between,
  numeric,
  integer,
  decimal,
  regex,
  length,
  digits,
  one_of: oneOf,
  not_one_of: notOneOf,
  confirmed,
  url,
};

export type ValidationRuleName = keyof typeof VALIDATION_RULES;

/**
 * A field's own wording for its rules, keyed by rule name (`{ required: 'Enter your email' }`):
 * Studio's `validation.<field>.<rule>`, on the field itself.
 */
export type RuleMessages = Partial<Record<string, string>>;

function formatted(value: string | number | undefined, locale: string): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return String(value ?? '');
  return formatNumber(value, { locale, maxFraction: 20 });
}

/**
 * The message for `message`: a rule token becomes its rule's message, from the field's own
 * `overrides` first and the package's `messages` after; any other string is returned as it is.
 * `locale` is the one numbers are written in (`min_value`, `max_value`, `between`).
 */
export function ruleMessage(
  message: string | undefined,
  messages: UiMessages,
  options: { locale?: string; overrides?: RuleMessages } = {}
): string | undefined {
  const failure = readRuleToken(message);
  if (failure === null) return message;
  const own = options.overrides?.[failure.rule];
  if (own !== undefined) return own;
  const locale = options.locale ?? 'en-US';
  const { params } = failure;
  const count = (name: string): number => Number(params[name] ?? 0);
  switch (failure.rule) {
    case 'required':
      return messages.ruleRequired;
    case 'email':
      return messages.ruleEmail;
    case 'min':
      return messages.ruleMin(count('length'));
    case 'max':
      return messages.ruleMax(count('length'));
    case 'min_value':
      return messages.ruleMinValue(formatted(params.min, locale));
    case 'max_value':
      return messages.ruleMaxValue(formatted(params.max, locale));
    case 'between':
      return messages.ruleBetween(formatted(params.min, locale), formatted(params.max, locale));
    case 'numeric':
      return messages.ruleNumeric;
    case 'integer':
      return messages.ruleInteger;
    case 'decimal':
      return params.decimals === undefined
        ? messages.ruleDecimal
        : messages.ruleDecimalPlaces(count('decimals'));
    case 'regex':
      return messages.ruleRegex;
    case 'length':
      return messages.ruleLength(count('length'));
    case 'digits':
      return messages.ruleDigits(count('length'));
    case 'one_of':
      return messages.ruleOneOf;
    case 'not_one_of':
      return messages.ruleNotOneOf;
    case 'confirmed':
      return messages.ruleConfirmed;
    case 'url':
      return messages.ruleUrl;
    default:
      return messages.ruleRegex;
  }
}

/** A rule expression's named rules, or `undefined` for a function, a list of them or a schema. */
export function namedRules(rules: unknown): Record<string, unknown> | undefined {
  if (typeof rules === 'string') {
    const out: Record<string, unknown> = {};
    for (const part of rules.split('|')) {
      const name = part.split(':')[0]?.trim();
      if (!name) continue;
      out[name] = part.includes(':') ? part.split(':').slice(1).join(':').split(',') : true;
    }
    return out;
  }
  if (rules === null || typeof rules !== 'object' || Array.isArray(rules)) return undefined;
  // A typed schema (`__type: 'VVTypedSchema'`) or a yup schema names no rules of the kit's.
  if ('__type' in rules || typeof (rules as { validate?: unknown }).validate === 'function') {
    return undefined;
  }
  return rules as Record<string, unknown>;
}

/** Whether `rules` names `required` (and does not turn it off with `required: false`). */
export function rulesRequire(rules: unknown): boolean {
  if (Array.isArray(rules)) return rules.some(rulesRequire);
  const named = namedRules(rules);
  // As vee-validate reads it: a rule is off only when it is `false`, so `{ required: undefined }`
  // is enforced, and shows the mark.
  return named !== undefined && 'required' in named && named.required !== false;
}

/** The `max` a rule expression names, as a number, or `undefined`. */
export function rulesMaxLength(rules: unknown): number | undefined {
  if (Array.isArray(rules)) {
    const all = rules.map(rulesMaxLength).filter((max): max is number => max !== undefined);
    return all.length > 0 ? Math.min(...all) : undefined;
  }
  const named = namedRules(rules);
  if (named === undefined || named.max === undefined || named.max === false) return undefined;
  const raw = named.max;
  const value = Array.isArray(raw)
    ? raw[0]
    : raw !== null && typeof raw === 'object'
      ? (raw as { length?: unknown }).length
      : raw;
  // A bare `max` reaches here as `true`, which `Number` reads as 1 while the rule bounds nothing.
  const length =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && value.trim() !== ''
        ? Number(value)
        : Number.NaN;
  return Number.isFinite(length) && length >= 0 ? length : undefined;
}
