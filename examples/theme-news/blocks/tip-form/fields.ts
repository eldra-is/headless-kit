import type { StorefrontFormField } from '../../app/storefront/formTypes';
import type { FieldChecks } from '../../app/utils/fieldRules';
import { trimmed } from '../../app/utils/trimmedRule';

type Translate = (key: string, params?: Record<string, unknown>) => string;

export const isBox = ({ type }: StorefrontFormField): boolean =>
  type === 'checkbox' || type === 'consent';

const SHAPES: Partial<Record<StorefrontFormField['type'], Record<string, unknown>>> = {
  email: { email: true },
  url: { url: true },
};

/** A field's rules, from what the newsroom set on it in Studio. */
export function fieldRules(field: StorefrontFormField): FieldChecks {
  const { minLength, maxLength } = field.validation ?? {};
  const shape = {
    ...SHAPES[field.type],
    ...(minLength === undefined ? {} : { min: minLength }),
    ...(maxLength === undefined ? {} : { max: maxLength }),
  };
  return [
    ...(field.required ? ['required'] : []),
    ...(Object.keys(shape).length === 0 ? [] : [trimmed(shape)]),
  ];
}

/** What to do about a wrong answer, said in the words of this form. */
export function fieldMessages(field: StorefrontFormField, t: Translate): Record<string, string> {
  const { minLength, maxLength } = field.validation ?? {};
  return {
    required:
      field.id === 'message' ? t('form.message') : t('form.required', { field: field.label }),
    email: t('form.email'),
    url: t('form.url'),
    min: t('form.tooShort', { min: minLength }),
    max: t('form.tooLong', { max: maxLength }),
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
