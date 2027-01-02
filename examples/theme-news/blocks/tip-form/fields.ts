import { formatDate, formatNumber } from '@eldrajs/ui';
import { validate } from 'vee-validate';
import type { StorefrontFormField } from '../../app/storefront/formTypes';
import { formDateMin, formEarliestDate, isIsoDate } from '../../app/utils/fieldRules';
import type { FieldChecks } from '../../app/utils/fieldRules';
import { trimmed } from '../../app/utils/trimmedRule';

type Translate = (key: string, params?: Record<string, unknown>) => string;

export const isBox = ({ type }: StorefrontFormField): boolean =>
  type === 'checkbox' || type === 'consent';

const SHAPES: Partial<Record<StorefrontFormField['type'], Record<string, unknown>>> = {
  email: { email: true },
  url: { url: true },
};

/** What the checks of a field are made with: every field of the form, and how the page writes a date. */
interface FormContext {
  t: Translate;
  fields: readonly StorefrontFormField[];
  locale: string;
}

/** A number as the platform reads it: a decimal comma is as good as a point. */
const numberOf = (value: unknown): string =>
  String(value ?? '')
    .trim()
    .replace(',', '.');
const isNumber = (value: unknown): boolean =>
  numberOf(value) === '' || /^[+-]?(\d+\.?\d*|\.\d+)$/.test(numberOf(value));

const LONG_DAY = { day: 'numeric', month: 'long', year: 'numeric' } as const;
const TYPED_DAY = { day: '2-digit', month: '2-digit', year: 'numeric' } as const;

/** What a day the picker does not take is told: it is no date, or why it is too early. */
export function dateMessages(
  { validation }: StorefrontFormField,
  values: Record<string, unknown>,
  { t, fields, locale }: FormContext
) {
  const min = formDateMin(validation, values);
  const other = fields.find(({ id }) => id === validation?.onOrAfter);
  return {
    datePickerInvalid: t('form.invalidDate', { date: formatDate('2027-12-24', locale, TYPED_DAY) }),
    datePickerOutOfRange:
      other !== undefined && min !== formEarliestDate(validation)
        ? t('form.dateBefore', { field: other.label })
        : t('form.dateTooEarly', { date: min ? formatDate(min, locale, LONG_DAY) : '' }),
  };
}

/** A field's rules, from what the newsroom set on it in Studio. */
export function fieldRules(field: StorefrontFormField, context: FormContext): FieldChecks {
  const { minLength, maxLength, min, max } = field.validation ?? {};
  const required = field.required ? ['required'] : [];
  if (field.type === 'date') {
    return [
      ...required,
      (value: unknown, { form = {} }: { form?: Record<string, unknown> } = {}) => {
        if (typeof value !== 'string' || value === '') return true;
        const messages = dateMessages(field, form, context);
        if (!isIsoDate(value)) return messages.datePickerInvalid;
        const earliest = formDateMin(field.validation, form);
        return earliest === undefined || value >= earliest || messages.datePickerOutOfRange;
      },
    ];
  }
  if (field.type === 'number') {
    const limits = {
      ...(min === undefined ? {} : { min_value: min }),
      ...(max === undefined ? {} : { max_value: max }),
    };
    return [
      ...required,
      (value: unknown) => isNumber(value) || context.t('form.invalidNumber'),
      async (value: unknown) => {
        const { valid, errors } = await validate(numberOf(value), limits);
        return valid || (errors[0] ?? 'invalid');
      },
    ];
  }
  const shape = {
    ...SHAPES[field.type],
    ...(minLength === undefined ? {} : { min: minLength }),
    ...(maxLength === undefined ? {} : { max: maxLength }),
  };
  return [...required, ...(Object.keys(shape).length === 0 ? [] : [trimmed(shape)])];
}

/** What to do about a wrong answer, said in the words of this form. */
export function fieldMessages(
  field: StorefrontFormField,
  { t, locale }: FormContext
): Record<string, string> {
  const { minLength, maxLength, min, max } = field.validation ?? {};
  const written = (value: number | undefined) =>
    value === undefined ? '' : formatNumber(value, { locale });
  return {
    required:
      field.id === 'message' ? t('form.message') : t('form.required', { field: field.label }),
    email: t('form.email'),
    url: t('form.url'),
    min: t('form.tooShort', { min: minLength }),
    max: t('form.tooLong', { max: maxLength }),
    min_value: t('form.numberTooSmall', { min: written(min) }),
    max_value: t('form.numberTooLarge', { max: written(max) }),
  };
}

/** The same, short, in the list of what is left to do. */
export function fieldTodo(field: StorefrontFormField, t: Translate): string {
  if (field.id === 'message') return t('form.messageLink');
  if (field.type === 'email') return t('form.emailLink');
  return t('form.fieldLink', { field: field.label });
}

/** What a browser and a phone's keyboard are told of a field. */
export function fieldInput({ id, type }: StorefrontFormField) {
  switch (type) {
    case 'email':
      return { type: 'email', inputmode: 'email', autocomplete: 'email' } as const;
    case 'phone':
      return { type: 'tel', inputmode: 'tel', autocomplete: 'tel' } as const;
    case 'url':
      return { type: 'url', inputmode: 'url', autocomplete: 'url' } as const;
    case 'number':
      return { type: 'text', inputmode: 'decimal' } as const;
    default:
      return { type: 'text', autocomplete: id === 'name' ? 'name' : undefined } as const;
  }
}
