/**
 * The platform's checks on a saved data value. `dataFieldRules` is what the form validates with:
 * each of a field's constraints the kit has a rule for as that rule (`required`, `one_of`), so the
 * field shows its `*` and is checked as every other form's field is, plus small checks of its own
 * where no kit rule says what the platform does (a text's length once trimmed, a line break in a
 * one-line text, the pattern as RE2 reads it, a number typed with a comma and its bounds, how many
 * choices and none twice), worded with the platform's reason. `dataValueReason` is the platform's
 * whole check, in its order, with its own reasons (`errors.fields` of `DATA_TYPE_VALUES_INVALID`),
 * which is what the server's refusals are named by. Where this browser cannot judge as the
 * platform does (a pattern JavaScript cannot compile, or a value RE2 and JavaScript read
 * differently) it passes the value and leaves the answer to the platform.
 */
import type { FieldChecks } from '../../../app/utils/fieldRules';
import type { DataEntryValue, DataField } from '../../../app/storefront/dataTypes';

/** Every reason the platform gives for a refused value. */
export const DATA_VALUE_REASONS = [
  'REQUIRED',
  'UNKNOWN_FIELD',
  'RETIRED',
  'WRONG_TYPE',
  'TOO_SHORT',
  'TOO_LONG',
  'PATTERN_MISMATCH',
  'BELOW_MIN',
  'ABOVE_MAX',
  'UNKNOWN_OPTION',
  'DUPLICATE_OPTION',
  'TOO_FEW',
  'TOO_MANY',
  'INVALID_DATE',
] as const;
export type DataValueReason = (typeof DATA_VALUE_REASONS)[number];

/** Why the platform refused an entry's label. */
export const DATA_LABEL_REASONS = ['REQUIRED', 'LENGTH'] as const;
export type DataLabelReason = (typeof DATA_LABEL_REASONS)[number];

/**
 * A reason's message key under `account.data.errors` (or `labelErrors`): theme message keys are
 * camelCase, so `PATTERN_MISMATCH` is `patternMismatch`.
 */
export function reasonKey(reason: string): string {
  return reason
    .toLowerCase()
    .replace(/_([a-z0-9])/g, (_match, letter: string) => letter.toUpperCase());
}

/** The platform's ceilings on a text, whatever the field's own maximum says. */
export const TEXT_LIMITS = { TEXT: 200, LONG_TEXT: 4000 } as const;
export const LABEL_MAX = 80;
/** Past this many options a single choice is a select rather than radios. */
export const RADIO_OPTION_LIMIT = 6;

/** What a control holds: text, choice keys, a box's tick, or nothing yet. */
export type DataFormValue = string | string[] | boolean | null | undefined;

// Go's unicode.IsSpace, which the platform trims with: JavaScript's \s adds U+FEFF and lacks U+0085.
const SPACE =
  '\\t\\n\\v\\f\\r \\u0085\\u00a0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000';
const EDGE_SPACES = new RegExp(`^[${SPACE}]+|[${SPACE}]+$`, 'g');
// Characters RE2 and JavaScript read differently in `.` and `\s`: the platform checks a value holding one.
const ENGINES_DISAGREE =
  /[\r\v\u0085\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000\ufeff]/;
const NUMBER = /^[+-]?(?:(\d+)(?:\.(\d*))?|\.(\d+))$/;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
// The platform refuses a number literal longer than its 30 digits of precision and a sign and point.
const MAX_NUMBER_LENGTH = 32;

function trimmed(text: string): string {
  return text.replace(/\r\n/g, '\n').replace(EDGE_SPACES, '');
}

function compilePattern(pattern: string): RegExp | null {
  try {
    return new RegExp(`^(?:${pattern})$`, 'u');
  } catch {
    return null;
  }
}

/** A trimmed text's shape and length, which the platform checks before its pattern. */
function textShapeReason(field: DataField, text: string): DataValueReason | null {
  if (text.includes('\0') || (field.type === 'TEXT' && /[\n\r]/.test(text))) return 'WRONG_TYPE';
  const length = Array.from(text).length;
  if (length > TEXT_LIMITS[field.type as 'TEXT' | 'LONG_TEXT']) return 'TOO_LONG';
  if (field.min !== undefined && length < field.min) return 'TOO_SHORT';
  if (field.max !== undefined && length > field.max) return 'TOO_LONG';
  return null;
}

function textReason(field: DataField, text: string): DataValueReason | null {
  const shape = textShapeReason(field, text);
  if (shape !== null) return shape;
  if (field.pattern === undefined || ENGINES_DISAGREE.test(text)) return null;
  const expression = compilePattern(field.pattern);
  return expression === null || expression.test(text) ? null : 'PATTERN_MISMATCH';
}

/** A typed number as the platform reads it: the first comma a point. */
function numberText(text: string): string {
  return trimmed(text).replace(',', '.');
}

function numberReason(field: DataField, literal: string): DataValueReason | null {
  const match = literal.length <= MAX_NUMBER_LENGTH ? NUMBER.exec(literal) : null;
  if (match === null) return 'WRONG_TYPE';
  const fraction = match[2] ?? match[3] ?? '';
  if (field.type === 'NUMBER' && /[1-9]/.test(fraction)) return 'WRONG_TYPE';
  const value = Number(literal);
  if (field.min !== undefined && value < field.min) return 'BELOW_MIN';
  if (field.max !== undefined && value > field.max) return 'ABOVE_MAX';
  return null;
}

function isDay(text: string): boolean {
  const match = ISO_DATE.exec(text);
  if (match === null) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

function hasOption(field: DataField, key: string): boolean {
  return field.options.some((option) => option.key === key);
}

function choicesReason(field: DataField, keys: string[]): DataValueReason | null {
  if (new Set(keys).size !== keys.length) return 'DUPLICATE_OPTION';
  if (!keys.every((key) => hasOption(field, key))) return 'UNKNOWN_OPTION';
  if (field.min !== undefined && keys.length < field.min) return 'TOO_FEW';
  if (field.max !== undefined && keys.length > field.max) return 'TOO_MANY';
  return null;
}

/** Why the platform would refuse `value` for `field`, or `null` when it would keep it. */
export function dataValueReason(field: DataField, value: DataFormValue): DataValueReason | null {
  const entryValue = entryValueOf(field, value);
  if (entryValue === null) return field.required ? 'REQUIRED' : null;
  switch (field.type) {
    case 'TEXT':
    case 'LONG_TEXT':
      return textReason(field, entryValue as string);
    case 'NUMBER':
    case 'DECIMAL':
      return numberReason(field, typeof value === 'string' ? numberText(value) : '');
    case 'SINGLE_CHOICE':
      return hasOption(field, entryValue as string) ? null : 'UNKNOWN_OPTION';
    case 'MULTIPLE_CHOICE':
      return choicesReason(field, Array.isArray(value) ? value : []);
    case 'DATE':
      return isDay(entryValue as string) ? null : 'INVALID_DATE';
    case 'YES_NO':
      return null;
  }
}

/**
 * The pattern as the platform checks it: against the whole trimmed value (`^(?:…)$`). One small
 * function rule rather than the kit's `regex`, because RE2 and JavaScript read `.` and `\s`
 * differently for a few characters (a non-breaking space among them, which pasted text carries):
 * a value holding one is left to the platform, which is the judge, rather than refused here for a
 * reason the platform would not give. `undefined` for a pattern JavaScript cannot compile, which is
 * the platform's to enforce too.
 */
function patternCheck(
  field: DataField,
  message: (reason: DataValueReason) => string
): ((value: unknown) => true | string) | undefined {
  const expression = field.pattern === undefined ? null : compilePattern(field.pattern);
  if (expression === null) return undefined;
  return (value) => {
    const text = entryValueOf(field, value as DataFormValue);
    if (text === null || ENGINES_DISAGREE.test(text as string)) return true;
    return expression.test(text as string) || message('PATTERN_MISMATCH');
  };
}

/**
 * The rules a field of `field`'s type is validated with: its constraints as the kit's rules, and for
 * a number or a multiple choice one check of its own, which answers `message` for the platform's
 * reason. A box (YES_NO) has none: unticked is an answer too.
 */
export function dataFieldRules(
  field: DataField,
  message: (reason: DataValueReason) => string
): FieldChecks | undefined {
  const required = field.required ? { required: true } : {};
  const own = (value: unknown): true | string => {
    const reason = dataValueReason(field, value as DataFormValue);
    return reason === null ? true : message(reason);
  };
  switch (field.type) {
    case 'TEXT':
    case 'LONG_TEXT': {
      // Its length is the platform's own check: the platform measures the text once trimmed, the
      // kit's `min` and `max` (and the `maxlength` they set) as typed, which would refuse or cut
      // off a value the platform keeps.
      const shape = (value: unknown): true | string => {
        const text = entryValueOf(field, value as DataFormValue);
        const reason = text === null ? null : textShapeReason(field, text as string);
        return reason === null ? true : message(reason);
      };
      const pattern = patternCheck(field, message);
      // In the platform's order: there at all, then its shape and length, then its pattern.
      return pattern === undefined ? [required, shape] : [required, shape, pattern];
    }
    case 'NUMBER':
    case 'DECIMAL':
      // The kit's `min_value` cannot read a decimal comma, so the bounds are the platform's check.
      return [required, own];
    case 'SINGLE_CHOICE':
      return { ...required, one_of: field.options.map((option) => option.key) };
    case 'MULTIPLE_CHOICE':
      // How many, and none twice: the kit's `min` and `max` measure each item, not the list.
      return [{ ...required, one_of: field.options.map((option) => option.key) }, own];
    case 'DATE':
      // The date picker writes only a real day.
      return field.required ? 'required' : undefined;
    case 'YES_NO':
      return undefined;
  }
}

/** The platform's reason each kit rule stands for, so a refusal in the browser reads as the platform's. */
const RULE_REASONS = {
  required: 'REQUIRED',
  one_of: 'UNKNOWN_OPTION',
} as const satisfies Record<string, DataValueReason>;

/** A field's `ruleMessages`: each kit rule worded with the platform's reason, by `message`. */
export function dataFieldMessages(
  message: (reason: DataValueReason) => string
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(RULE_REASONS).map(([rule, reason]) => [rule, message(reason)])
  );
}

/** The label's `ruleMessages`, worded with the platform's label reasons. */
export function labelMessages(
  message: (reason: DataLabelReason) => string
): Record<string, string> {
  return { required: message('REQUIRED'), max: message('LENGTH') };
}

/** The entry's label: needed when the type keeps many, and at most the platform's length. */
export function labelRules(required: boolean): string {
  return required ? `required|max:${LABEL_MAX}` : `max:${LABEL_MAX}`;
}

/** Why the platform would refuse an entry's label, or `null`. */
export function labelReason(label: string, required: boolean): DataLabelReason | null {
  const text = trimmed(label);
  if (Array.from(text).length > LABEL_MAX) return 'LENGTH';
  return text === '' && required ? 'REQUIRED' : null;
}

/** The label as sent: trimmed. */
export function labelValueOf(label: unknown): string {
  return typeof label === 'string' ? trimmed(label) : '';
}

/**
 * What a control starts on for a stored value: text for a text, a number (with the locale's
 * `decimal` separator) or a single choice, choice keys for a multiple choice, a date string or
 * null, and a box's tick.
 */
export function formValueOf(
  field: DataField,
  held: { value?: DataEntryValue } | undefined,
  decimal: string
): DataFormValue {
  const value = held?.value ?? null;
  switch (field.type) {
    case 'MULTIPLE_CHOICE':
      return Array.isArray(value) ? [...value] : [];
    case 'YES_NO':
      return value === true;
    case 'DATE':
      return typeof value === 'string' && value !== '' ? value : null;
    case 'NUMBER':
    case 'DECIMAL':
      return value === null || Array.isArray(value) || typeof value === 'boolean'
        ? ''
        : String(value).replace('.', decimal);
    default:
      return typeof value === 'string' ? value : '';
  }
}

/**
 * A control's value as the platform takes it: trimmed text, a number (typed with a comma or a
 * point), choice keys in the field's own order, and `null` for every empty value, which the
 * platform reads as none.
 */
export function entryValueOf(field: DataField, value: DataFormValue): DataEntryValue {
  switch (field.type) {
    case 'YES_NO':
      return typeof value === 'boolean' ? value : null;
    case 'MULTIPLE_CHOICE': {
      if (!Array.isArray(value) || value.length === 0) return null;
      const known = field.options.map((option) => option.key).filter((key) => value.includes(key));
      const unknown = value.filter((key) => !hasOption(field, key));
      return [...known, ...unknown];
    }
    case 'NUMBER':
    case 'DECIMAL': {
      const text = typeof value === 'string' ? numberText(value) : '';
      if (text === '') return null;
      // The platform answers a number as a JSON number; text it cannot read goes as it is, to be refused.
      return NUMBER.test(text) ? Number(text) : text;
    }
    default: {
      const text = typeof value === 'string' ? trimmed(value) : '';
      return text === '' ? null : text;
    }
  }
}

/** Whether two entry values of `field` are the same answer: `1.50` and `1.5` are. */
export function sameEntryValue(field: DataField, a: DataEntryValue, b: DataEntryValue): boolean {
  if (a === null || b === null) return a === b;
  if (field.type === 'NUMBER' || field.type === 'DECIMAL') {
    return typeof a === 'number' && typeof b === 'number' ? a === b : String(a) === String(b);
  }
  return JSON.stringify(a) === JSON.stringify(b);
}
