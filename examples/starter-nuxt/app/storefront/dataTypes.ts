/**
 * **Saved data** on My account (docs/my-account.md), in the theme's own view types: the shop's data
 * types kept on accounts (a prescription, a pet) and the signed-in customer's entries of them. The
 * mappers keep only what the theme renders, so a member a newer platform adds is never shown raw.
 */

export type DataFieldType =
  | 'TEXT'
  | 'LONG_TEXT'
  | 'NUMBER'
  | 'DECIMAL'
  | 'SINGLE_CHOICE'
  | 'MULTIPLE_CHOICE'
  | 'DATE'
  | 'YES_NO';

const FIELD_TYPES: ReadonlySet<string> = new Set<DataFieldType>([
  'TEXT',
  'LONG_TEXT',
  'NUMBER',
  'DECIMAL',
  'SINGLE_CHOICE',
  'MULTIPLE_CHOICE',
  'DATE',
  'YES_NO',
]);

export interface DataFieldOption {
  key: string;
  label: string;
}

export interface DataField {
  key: string;
  type: DataFieldType;
  label: string;
  help?: string;
  required: boolean;
  /** Health or other private data: shown only after a recent sign-in, saved only with consent. */
  sensitive: boolean;
  /** The choices of a `SINGLE_CHOICE` or `MULTIPLE_CHOICE`; `[]` for every other type. */
  options: DataFieldOption[];
  /** A text's length, a number's value or a multiple choice's count, as the platform checks it. */
  min?: number;
  max?: number;
  /** A text's RE2 pattern, which the platform matches against the whole value. */
  pattern?: string;
}

export interface DataType {
  key: string;
  name: string;
  help?: string;
  /** `ONE`: one entry per customer. `MANY`: several, each with its own label. */
  entries: 'ONE' | 'MANY';
  fields: DataField[];
}

/**
 * How many entries of a type the platform keeps per customer (web-studio-core
 * `MaxDataEntriesOne`, `MaxDataEntriesMany`); a save past it is `DATA_ENTRY_LIMIT_REACHED`.
 */
export const DATA_ENTRY_LIMIT = { ONE: 1, MANY: 20 } as const;

/** A value as its field's type takes it: a `YYYY-MM-DD` date, choice keys for a multiple choice. */
export type DataEntryValue = string | number | boolean | string[] | null;

export interface DataEntry {
  id: string;
  typeKey: string;
  /** The shopper's name for the entry; always there for a `MANY` type. */
  label?: string;
  /**
   * The fields that hold a value. A private value read without a recent sign-in is
   * `{ hidden: true }`: there is one, and it is not shown. Never send it back.
   */
  values: Record<string, { value?: DataEntryValue; hidden?: boolean }>;
  /** Every private field of the entry's type. */
  sensitive: string[];
  updatedAt: string;
}

/**
 * What a save sends. On a change, a field left out of `values` keeps its stored value and a null
 * clears it, so `values` holds only what the shopper changed (never a hidden value). `consent` goes
 * with any save that sets a private value.
 */
export interface DataEntryInput {
  label?: string;
  values: Record<string, DataEntryValue>;
  consent?: { noticeVersion: string };
}

/** The platform's consent sentence, with the shop's name; `version` goes back as the consent. */
export interface ConsentNotice {
  version: string;
  text: string;
}

function record(raw: unknown): Record<string, unknown> | null {
  return raw && typeof raw === 'object' && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : null;
}

function finite(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function nonEmpty(value: unknown): string | undefined {
  return typeof value === 'string' && value !== '' ? value : undefined;
}

function strings(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.filter((item): item is string => typeof item === 'string') : [];
}

function mapOption(raw: unknown): DataFieldOption | null {
  const option = record(raw);
  if (!option || typeof option.key !== 'string' || typeof option.label !== 'string') return null;
  return { key: option.key, label: option.label };
}

/** A field, or `null` for one the theme cannot render (a type a newer platform added). */
export function mapDataField(raw: unknown): DataField | null {
  const field = record(raw);
  if (!field || typeof field.key !== 'string' || field.key === '') return null;
  if (typeof field.type !== 'string' || !FIELD_TYPES.has(field.type)) return null;
  const validation = record(field.validation) ?? {};
  const help = nonEmpty(field.help);
  const min = finite(validation.min);
  const max = finite(validation.max);
  const pattern = nonEmpty(validation.pattern);
  return {
    key: field.key,
    type: field.type as DataFieldType,
    label: typeof field.label === 'string' ? field.label : field.key,
    ...(help === undefined ? {} : { help }),
    required: field.required === true,
    sensitive: field.sensitive === true,
    options: Array.isArray(field.options) ? field.options.flatMap((o) => mapOption(o) ?? []) : [],
    ...(min === undefined ? {} : { min }),
    ...(max === undefined ? {} : { max }),
    ...(pattern === undefined ? {} : { pattern }),
  };
}

/**
 * A data type from `GET /customer/v1/data-types`, or `null` for one the theme cannot read. An
 * optional field the theme cannot render is left out; a required one hides the whole type, since no
 * entry of it could be saved without that field.
 */
export function mapDataType(raw: unknown): DataType | null {
  const type = record(raw);
  if (!type || typeof type.key !== 'string' || type.key === '') return null;
  if (typeof type.name !== 'string') return null;
  if (type.entries !== 'ONE' && type.entries !== 'MANY') return null;
  const fields: DataField[] = [];
  for (const rawField of Array.isArray(type.fields) ? type.fields : []) {
    const field = mapDataField(rawField);
    if (field) fields.push(field);
    else if (record(rawField)?.required === true) return null;
  }
  const help = nonEmpty(type.help);
  return {
    key: type.key,
    name: type.name,
    ...(help === undefined ? {} : { help }),
    entries: type.entries,
    fields,
  };
}

function entryValue(raw: unknown): { value?: DataEntryValue; hidden?: boolean } | null {
  const held = record(raw);
  if (!held) return null;
  if (held.hidden === true) return { hidden: true };
  const value = held.value;
  if (
    value === null ||
    typeof value === 'string' ||
    typeof value === 'boolean' ||
    finite(value) !== undefined
  ) {
    return { value: value as DataEntryValue };
  }
  if (Array.isArray(value) && value.every((item) => typeof item === 'string')) {
    return { value: [...value] };
  }
  return null;
}

/** An entry from `GET /account/v1/data` or a save's answer; `null` without an id or a type. */
export function mapDataEntry(raw: unknown): DataEntry | null {
  const entry = record(raw);
  if (!entry || typeof entry.id !== 'string' || entry.id === '') return null;
  if (typeof entry.typeKey !== 'string' || entry.typeKey === '') return null;
  const label = nonEmpty(entry.label);
  const values: DataEntry['values'] = {};
  for (const [key, held] of Object.entries(record(entry.values) ?? {})) {
    const mapped = entryValue(held);
    if (mapped) values[key] = mapped;
  }
  return {
    id: entry.id,
    typeKey: entry.typeKey,
    ...(label === undefined ? {} : { label }),
    values,
    sensitive: strings(entry.sensitive),
    updatedAt: typeof entry.updatedAt === 'string' ? entry.updatedAt : '',
  };
}

/** The consent notice, or `null` when it came without its version or its words. */
export function mapConsentNotice(raw: unknown): ConsentNotice | null {
  const notice = record(raw);
  const version = nonEmpty(notice?.version);
  const text = nonEmpty(notice?.text);
  return version === undefined || text === undefined ? null : { version, text };
}
