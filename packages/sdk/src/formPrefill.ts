import { isIsoDate } from './formDates';
import type { EldraFormField, EldraFormFieldType } from './types';

/** What a prefill reads of a field, whose option labels may be one text or one per locale. */
export interface EldraFormPrefillField {
  id: string;
  type: EldraFormFieldType;
  options?: ReadonlyArray<{ value: string; label: string | Readonly<Record<string, string>> }>;
  validation?: EldraFormField['validation'];
  prefill?: EldraFormField['prefill'];
}

export interface EldraFormPrefillSource {
  /** The address's query, as `location.search` has it. */
  search?: string;
  /** The title of the page the form is on. */
  pageTitle?: string;
}

const FROM_QUERY: ReadonlySet<string> = new Set([
  'text',
  'textarea',
  'select',
  'number',
  'date',
  'url',
]);
const FROM_TITLE: ReadonlySet<string> = new Set(['text', 'textarea', 'select']);
const MAX_TEXT = 500;
// eslint-disable-next-line no-control-regex
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]+/g;

/**
 * What the fields a merchant marked start on, by field id: a value from the address, or the title of
 * the page. The address is anybody's to write, so a value its field would refuse is left out, as is
 * anything for a field that is not marked. Show what is filled in, and let the visitor change it.
 */
export function formPrefill(
  fields: readonly EldraFormPrefillField[],
  { search = '', pageTitle = '' }: EldraFormPrefillSource
): Record<string, string> {
  const query = new URLSearchParams(search);
  const values: Record<string, string> = {};
  for (const field of fields) {
    const given =
      field.prefill === 'query' && FROM_QUERY.has(field.type)
        ? query.get(field.id)
        : field.prefill === 'pageTitle' && FROM_TITLE.has(field.type)
          ? pageTitle
          : null;
    const value = given === null ? null : accepted(field, given.replace(CONTROL_CHARACTERS, ' '));
    if (value !== null && value !== '') values[field.id] = value;
  }
  return values;
}

function accepted(field: EldraFormPrefillField, given: string): string | null {
  const text = given.trim();
  switch (field.type) {
    case 'select':
      return optionNamed(field, text);
    case 'number':
      return text !== '' && Number.isFinite(Number(text.replace(',', '.'))) ? text : null;
    case 'date':
      return isIsoDate(text) ? text : null;
    case 'url':
      return /^https?:\/\/[^\s]+$/i.test(text) && text.length <= MAX_TEXT ? text : null;
    default: {
      const limit = Math.min(field.validation?.maxLength ?? MAX_TEXT, MAX_TEXT);
      return [...text].slice(0, limit).join('').trim();
    }
  }
}

function optionNamed({ options = [] }: EldraFormPrefillField, text: string): string | null {
  const wanted = text.toLowerCase();
  const option =
    options.find(({ value }) => value === text) ??
    options.find(({ label }) =>
      (typeof label === 'string' ? [label] : Object.values(label)).some(
        (name) => name.trim().toLowerCase() === wanted
      )
    );
  return wanted === '' ? null : (option?.value ?? null);
}
