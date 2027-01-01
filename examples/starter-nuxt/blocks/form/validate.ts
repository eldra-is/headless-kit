import { formEarliestDate, isIsoDate } from '../../app/utils/fieldRules';
import { formatDate, formatNumber } from '@eldrajs/ui';
import { validate } from 'vee-validate';
import type { StorefrontFormField } from '../../app/storefront/formTypes';
import type { FieldChecks } from '../../app/utils/fieldRules';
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

/** A number's limits, by the kit's own rules, on the number a decimal comma writes. */
function limitRule(limits: Record<string, number>) {
  return async (value: unknown): Promise<true | string> => {
    const text = typeof value === 'string' ? value.trim().replace(',', '.') : '';
    const result = await validate(text, limits);
    return result.valid || (result.errors[0] ?? 'invalid');
  };
}

/** Asks for a date, with one written as the field itself takes it: 12/24/2027, or 24.12.2027. */
export const invalidDate = (t: Translate, locale: string): string =>
  t('form.invalidDate', {
    date: formatDate('2027-12-24', locale, { day: '2-digit', month: '2-digit', year: 'numeric' }),
  });

/** A date is no earlier than the merchant allows, nor than the day in the field it follows. */
function dateRule(
  field: StorefrontFormField,
  fields: readonly StorefrontFormField[],
  t: Translate,
  locale: string
) {
  return (
    value: unknown,
    { form = {} }: { form?: Record<string, unknown> } = {}
  ): true | string => {
    if (typeof value !== 'string' || value === '') return true;
    if (!isIsoDate(value)) return invalidDate(t, locale);
    const earliest = formEarliestDate(field.validation);
    if (earliest !== undefined && value < earliest) {
      return t('form.dateTooEarly', {
        date: formatDate(earliest, locale, { day: 'numeric', month: 'long', year: 'numeric' }),
      });
    }
    const other = fields.find(({ id }) => id === field.validation?.onOrAfter);
    const from = other === undefined ? undefined : form[other.id];
    return other !== undefined && typeof from === 'string' && isIsoDate(from) && value < from
      ? t('form.dateBefore', { field: other.label })
      : true;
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
  t: Translate,
  {
    fields = [],
    locale = 'en-US',
  }: { fields?: readonly StorefrontFormField[]; locale?: string } = {}
): FieldChecks | undefined {
  if (field.type === 'checkbox' || field.type === 'consent') {
    return field.required ? 'required' : undefined;
  }
  const required = field.required ? 'required' : {};
  if (field.type === 'date') return [required, dateRule(field, fields, t, locale)];
  const shape: Record<string, unknown> = {};
  if (field.type === 'email') shape.email = true;
  if (field.type === 'url') shape.url = { pattern: HTTP_URL };
  if (field.type === 'select' && field.options) {
    shape.one_of = field.options.map((option) => option.value);
  }
  const { minLength, maxLength, pattern, min, max } = field.validation ?? {};
  const rest: Record<string, unknown> = {};
  if (minLength !== undefined) rest.min = minLength;
  if (maxLength !== undefined) rest.max = maxLength;
  const whole = pattern === undefined ? undefined : wholeValue(pattern);
  if (whole !== undefined) rest.regex = whole;

  const checks = (named: Record<string, unknown>) =>
    Object.keys(named).length === 0 ? [] : [trimmed(named)];
  if (field.type === 'number') {
    const limits = {
      ...(min === undefined ? {} : { min_value: min }),
      ...(max === undefined ? {} : { max_value: max }),
    };
    return [
      required,
      numberRule(t('form.invalidNumber')),
      ...(Object.keys(limits).length === 0 ? [] : [limitRule(limits)]),
      ...checks(rest),
    ];
  }
  return [required, ...checks({ ...shape, ...rest })];
}

/** The theme's own words for each of a field's rules, in the visitor's language. */
export function formFieldMessages(
  field: StorefrontFormField,
  t: Translate,
  locale = 'en-US'
): Record<string, string> {
  const { minLength, maxLength, min, max } = field.validation ?? {};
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
    min_value:
      min === undefined ? '' : t('form.numberTooSmall', { min: formatNumber(min, { locale }) }),
    max_value:
      max === undefined ? '' : t('form.numberTooLarge', { max: formatNumber(max, { locale }) }),
    regex: t('form.invalidFormat'),
  };
}
