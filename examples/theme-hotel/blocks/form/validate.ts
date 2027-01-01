import type { FieldRules } from '@eldrajs/ui/vee-validate';
import type { StorefrontFormField } from '../../app/storefront/formTypes';
import { trimmed } from '../../app/utils/trimmedRule';

/** The message catalogue lookup a block hands in: `useI18n()`'s `t`. */
type Translate = (key: string, params?: Record<string, unknown>) => string;

/** A finite decimal number, written with a `.` or, as an Icelandic visitor types it, a `,`. */
export function isFormNumber(text: string): boolean {
  const normalized = text.replace(',', '.');
  return (
    /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(normalized) &&
    Number.isFinite(Number(normalized))
  );
}

/** What a `url` field collects: an absolute http(s) address (the `url` rule's `pattern`). */
const HTTP_URL = /^https?:/i;

/**
 * A number field's check, which no kit rule expresses: a decimal comma is as good as a point, as the
 * platform reads it. Empty passes, as every rule but `required` does.
 */
function numberRule(message: string) {
  return (value: unknown): true | string => {
    const text = typeof value === 'string' ? value.trim() : '';
    return text === '' || isFormNumber(text) || message;
  };
}

/**
 * The definition's pattern, matched against the whole (trimmed) value as the platform matches it
 * (`^(?:…)$`). `undefined` for a pattern this browser cannot compile: that one is the platform's to
 * enforce, not a reason to block.
 */
function wholeValue(pattern: string): RegExp | undefined {
  try {
    return new RegExp(`^(?:${pattern})$`);
  } catch {
    return undefined;
  }
}

/**
 * A form field's rules, from the platform's definition, in the order the platform checks them:
 * required, the type's shape (an address, a number, a web address, one of the options), then the
 * length and the pattern, each on the value trimmed, as the platform trims it. The kit's own rules
 * wherever one says it; a number's shape is the one check no kit rule expresses.
 */
export function formFieldRules(
  field: StorefrontFormField,
  t: Translate
): FieldRules<string | boolean> | undefined {
  if (field.type === 'checkbox' || field.type === 'consent') {
    return field.required ? 'required' : undefined;
  }
  const required = field.required ? 'required' : {};
  const shape: Record<string, unknown> = {};
  if (field.type === 'email') shape.email = true;
  if (field.type === 'url') shape.url = { pattern: HTTP_URL };
  if (field.type === 'select' && field.options) {
    shape.one_of = field.options.map((option) => option.value);
  }
  const { minLength, maxLength, pattern } = field.validation ?? {};
  const rest: Record<string, unknown> = {};
  if (minLength !== undefined) rest.min = minLength;
  if (maxLength !== undefined) rest.max = maxLength;
  const whole = pattern === undefined ? undefined : wholeValue(pattern);
  if (whole !== undefined) rest.regex = whole;

  const checks = (named: Record<string, unknown>) =>
    Object.keys(named).length === 0 ? [] : [trimmed(named)];
  if (field.type === 'number') {
    return [required, numberRule(t('form.invalidNumber')), ...checks(rest)];
  }
  return [required, ...checks({ ...shape, ...rest })];
}

/** The theme's own words for each of a field's rules, in the visitor's language. */
export function formFieldMessages(
  field: StorefrontFormField,
  t: Translate
): Record<string, string> {
  const { minLength, maxLength } = field.validation ?? {};
  const isBox = field.type === 'checkbox' || field.type === 'consent';
  return {
    required: isBox
      ? t('form.requiredCheckbox', { field: field.label })
      : t('form.required', { field: field.label }),
    email: t('form.invalidEmail'),
    url: t('form.invalidUrl'),
    // An answer that is not one of the options reads as no answer, as it always has.
    one_of: t('form.required', { field: field.label }),
    min: t('form.tooShort', { min: minLength }),
    max: t('form.tooLong', { max: maxLength }),
    regex: t('form.invalidFormat'),
  };
}
