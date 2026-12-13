import type {
  DeclaredDataTypeSeed,
  ManifestDataTypeField,
  ManifestDataTypeFieldType,
  ManifestDataTypeSeed,
  ManifestDataTypeUse,
} from './types';
import { codePointLength, isRecord, stripPlainTextControls } from './util';

/** Core's caps (customer-service `data_type_definition.go`, site-service's manifest boundary). */
const MAX_DATA_TYPE_SEEDS = 16;
const MAX_FIELDS = 40;
const MAX_OPTIONS = 100;
const MAX_NAME_LENGTH = 80;
const MAX_LABEL_LENGTH = 200;
const MAX_HELP_LENGTH = 500;
const MAX_PATTERN_LENGTH = 200;
const MAX_LENGTH_BOUND = 4000;
const TYPE_KEY_PATTERN = /^[a-z][a-z0-9_-]{0,39}$/;
const FIELD_KEY_PATTERN = /^[a-z][a-z0-9_]{0,39}$/;
const OPTION_KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/;
const LOCALE_TAG_PATTERN = /^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/;

const FIELD_TYPES: ReadonlySet<string> = new Set<ManifestDataTypeFieldType>([
  'TEXT',
  'LONG_TEXT',
  'NUMBER',
  'DECIMAL',
  'SINGLE_CHOICE',
  'MULTIPLE_CHOICE',
  'DATE',
  'YES_NO',
]);
const USES: readonly ManifestDataTypeUse[] = ['PRODUCTS', 'ACCOUNTS', 'REGISTRATION'];
const CHOICE_TYPES: ReadonlySet<string> = new Set(['SINGLE_CHOICE', 'MULTIPLE_CHOICE']);
const TEXT_TYPES: ReadonlySet<string> = new Set(['TEXT', 'LONG_TEXT']);
const COUNT_TYPES: ReadonlySet<string> = new Set(['TEXT', 'LONG_TEXT', 'MULTIPLE_CHOICE']);
const NUMBER_TYPES: ReadonlySet<string> = new Set(['NUMBER', 'DECIMAL']);

const SEED_KEYS = new Set(['key', 'name', 'usedOn', 'entries', 'fields']);
const FIELD_KEYS = new Set([
  'key',
  'type',
  'required',
  'sensitive',
  'retired',
  'label',
  'help',
  'options',
  'validation',
]);
const VALIDATION_KEYS = new Set(['min', 'max', 'pattern']);

function unknownKeys(
  at: string,
  value: Record<string, unknown>,
  allowed: ReadonlySet<string>,
  errors: string[]
): void {
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) errors.push(`${at}.${key} — unknown key`);
  }
}

function localizedText(
  at: string,
  value: unknown,
  maxLength: number,
  errors: string[]
): Record<string, string> {
  const out: Record<string, string> = {};
  if (!isRecord(value) || Object.keys(value).length === 0) {
    errors.push(`${at} — must map at least one locale tag to text`);
    return out;
  }
  for (const [locale, text] of Object.entries(value)) {
    if (!LOCALE_TAG_PATTERN.test(locale)) {
      errors.push(`${at}.${locale} — not a locale tag (expected something like "is-IS")`);
      continue;
    }
    const clean = stripPlainTextControls(text).trim();
    if (clean === '' || codePointLength(clean) > maxLength) {
      errors.push(`${at}.${locale} — must contain 1..${maxLength} characters`);
      continue;
    }
    out[locale] = clean;
  }
  return out;
}

/** The same RE2 limits as form seeds: no lookaround, backreference or atomic group. */
function nonRe2Construct(pattern: string): string | null {
  let inClass = false;
  for (let i = 0; i < pattern.length; i += 1) {
    const char = pattern[i]!;
    if (char === '\\') {
      const next = pattern[i + 1] ?? '';
      if (!inClass && (/[1-9]/.test(next) || next === 'k')) return 'a backreference';
      i += 1;
    } else if (inClass) {
      if (char === ']') inClass = false;
    } else if (char === '[') {
      inClass = true;
      if (pattern[i + 1] === '^') i += 1;
      if (pattern[i + 1] === ']') i += 1;
    } else if (char === '(' && pattern[i + 1] === '?') {
      const rest = pattern.slice(i + 2, i + 4);
      if (rest.startsWith('=') || rest.startsWith('!') || rest === '<=' || rest === '<!') {
        return 'a lookaround';
      }
      if (rest.startsWith('>')) return 'an atomic group';
    }
  }
  return null;
}

function validateOptions(
  at: string,
  type: string,
  value: unknown,
  errors: string[]
): ManifestDataTypeField['options'] {
  if (!CHOICE_TYPES.has(type)) {
    if (value !== undefined) errors.push(`${at}.options — only a choice field takes options`);
    return undefined;
  }
  const options = Array.isArray(value) ? value : [];
  if (options.length < 1 || options.length > MAX_OPTIONS) {
    errors.push(`${at}.options — a choice field declares 1..${MAX_OPTIONS} options`);
  }
  const seen = new Set<string>();
  const out: NonNullable<ManifestDataTypeField['options']> = [];
  for (const [index, option] of options.slice(0, MAX_OPTIONS).entries()) {
    const optionAt = `${at}.options[${index}]`;
    if (!isRecord(option)) {
      errors.push(`${optionAt} — must be { key, label }`);
      continue;
    }
    unknownKeys(optionAt, option, new Set(['key', 'label']), errors);
    const key = typeof option.key === 'string' ? option.key : '';
    if (!OPTION_KEY_PATTERN.test(key)) {
      errors.push(`${optionAt}.key — invalid key ${JSON.stringify(option.key)}`);
    } else if (seen.has(key)) {
      errors.push(`${optionAt}.key — duplicate key ${JSON.stringify(key)}`);
    }
    seen.add(key);
    out.push({
      key,
      label: localizedText(`${optionAt}.label`, option.label, MAX_LABEL_LENGTH, errors),
    });
  }
  return out;
}

function validateBound(
  at: string,
  type: string,
  value: unknown,
  errors: string[]
): number | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    errors.push(`${at} — must be a number`);
    return undefined;
  }
  if (
    COUNT_TYPES.has(type) &&
    (!Number.isInteger(value) || value < 0 || value > MAX_LENGTH_BOUND)
  ) {
    errors.push(`${at} — must be a whole number 0..${MAX_LENGTH_BOUND}`);
    return undefined;
  }
  return value;
}

function validateValidation(
  at: string,
  type: string,
  value: unknown,
  errors: string[]
): ManifestDataTypeField['validation'] {
  if (value === undefined) return undefined;
  if (!isRecord(value)) {
    errors.push(`${at} — must be an object`);
    return undefined;
  }
  if (!COUNT_TYPES.has(type) && !NUMBER_TYPES.has(type)) {
    errors.push(`${at} — a ${type || 'this'} field takes no validation`);
    return undefined;
  }
  unknownKeys(at, value, VALIDATION_KEYS, errors);
  const out: NonNullable<ManifestDataTypeField['validation']> = {};
  const min = validateBound(`${at}.min`, type, value.min, errors);
  const max = validateBound(`${at}.max`, type, value.max, errors);
  if (min !== undefined) out.min = min;
  if (max !== undefined) out.max = max;
  if (min !== undefined && max !== undefined && min > max) errors.push(`${at} — min exceeds max`);
  if (value.pattern !== undefined) {
    if (!TEXT_TYPES.has(type)) {
      errors.push(`${at}.pattern — only a text field takes a pattern`);
    } else if (typeof value.pattern !== 'string' || value.pattern.length > MAX_PATTERN_LENGTH) {
      errors.push(
        `${at}.pattern — must be a regular expression of at most ${MAX_PATTERN_LENGTH} characters`
      );
    } else {
      try {
        new RegExp(value.pattern);
        const unsupported = nonRe2Construct(value.pattern);
        if (unsupported === null) out.pattern = value.pattern;
        else
          errors.push(
            `${at}.pattern — ${unsupported} is not supported (the platform matches with RE2)`
          );
      } catch {
        errors.push(`${at}.pattern — not a valid regular expression`);
      }
    }
  }
  return Object.keys(out).length === 0 ? undefined : out;
}

function validateField(at: string, entry: unknown, errors: string[]): ManifestDataTypeField | null {
  if (!isRecord(entry)) {
    errors.push(`${at} — must be a field object`);
    return null;
  }
  unknownKeys(at, entry, FIELD_KEYS, errors);
  const key = typeof entry.key === 'string' ? entry.key : '';
  if (!FIELD_KEY_PATTERN.test(key)) {
    errors.push(
      `${at}.key — invalid key ${JSON.stringify(entry.key)} (expected ${FIELD_KEY_PATTERN.source})`
    );
  }
  const type = typeof entry.type === 'string' ? entry.type : '';
  if (!FIELD_TYPES.has(type))
    errors.push(`${at}.type — must be one of ${[...FIELD_TYPES].join(', ')}`);
  for (const flag of ['required', 'sensitive', 'retired'] as const) {
    if (entry[flag] !== undefined && typeof entry[flag] !== 'boolean') {
      errors.push(`${at}.${flag} — must be true or false`);
    }
  }
  const field: ManifestDataTypeField = {
    key,
    type: type as ManifestDataTypeFieldType,
    required: entry.required === true,
    sensitive: entry.sensitive === true,
    label: localizedText(`${at}.label`, entry.label, MAX_LABEL_LENGTH, errors),
  };
  if (entry.retired === true) field.retired = true;
  if (entry.help !== undefined)
    field.help = localizedText(`${at}.help`, entry.help, MAX_HELP_LENGTH, errors);
  const options = validateOptions(at, type, entry.options, errors);
  if (options !== undefined) field.options = options;
  const validation = validateValidation(`${at}.validation`, type, entry.validation, errors);
  if (validation !== undefined) field.validation = validation;
  return field;
}

function validateUsedOn(at: string, value: unknown, errors: string[]): ManifestDataTypeUse[] {
  const uses = Array.isArray(value) ? value : [];
  if (uses.length === 0) errors.push(`${at} — needs at least one of ${USES.join(', ')}`);
  for (const use of uses) {
    if (!USES.includes(use as ManifestDataTypeUse)) {
      errors.push(`${at} — ${JSON.stringify(use)} is not one of ${USES.join(', ')}`);
    }
  }
  return USES.filter((use) => uses.includes(use));
}

/**
 * Validates the declared `dataTypeSeeds`: the data types (a prescription, a pet) the shop asks its buyers for,
 * created by Core's customer-service when the key is absent and refreshed while the merchant has not edited them,
 * the way `formSeeds` are. It mirrors Core's rules (customer-service's definition check, site-service's manifest
 * boundary); a seed Core still refuses is reported as a deploy warning and the others apply.
 *
 * Absent (`undefined`) and empty both mean "this theme seeds no data types".
 */
export function validateDataTypeSeeds(
  seeds: ReadonlyArray<DeclaredDataTypeSeed> | undefined,
  errors: string[]
): ManifestDataTypeSeed[] {
  if (seeds === undefined) return [];
  if (!Array.isArray(seeds)) {
    errors.push('dataTypeSeeds — must be an array');
    return [];
  }
  if (seeds.length > MAX_DATA_TYPE_SEEDS) {
    errors.push(`dataTypeSeeds: contains ${seeds.length} seeds — exceeds ${MAX_DATA_TYPE_SEEDS}`);
  }
  const normalized: ManifestDataTypeSeed[] = [];
  const keys = new Set<string>();
  for (const [index, entry] of seeds.slice(0, MAX_DATA_TYPE_SEEDS).entries()) {
    const at = `dataTypeSeeds[${index}]`;
    if (!isRecord(entry)) {
      errors.push(`${at} — must be a data type seed object`);
      continue;
    }
    unknownKeys(at, entry, SEED_KEYS, errors);
    const key = typeof entry.key === 'string' ? entry.key : '';
    if (!TYPE_KEY_PATTERN.test(key)) {
      errors.push(
        `${at}.key — invalid key ${JSON.stringify(entry.key)} (expected ${TYPE_KEY_PATTERN.source})`
      );
    } else if (keys.has(key)) {
      errors.push(`${at}.key — duplicate key ${JSON.stringify(key)}`);
    } else keys.add(key);

    const name = localizedText(`${at}.name`, entry.name, MAX_NAME_LENGTH, errors);
    const usedOn = validateUsedOn(`${at}.usedOn`, entry.usedOn, errors);
    if (entry.entries !== undefined && entry.entries !== 'ONE' && entry.entries !== 'MANY') {
      errors.push(`${at}.entries — must be ONE or MANY`);
    }

    const rawFields = Array.isArray(entry.fields) ? entry.fields : [];
    if (rawFields.length < 1 || rawFields.length > MAX_FIELDS) {
      errors.push(`${at}.fields — must declare 1..${MAX_FIELDS} fields`);
    }
    const fields: ManifestDataTypeField[] = [];
    const fieldKeys = new Set<string>();
    for (const [fieldIndex, rawField] of rawFields.slice(0, MAX_FIELDS).entries()) {
      const field = validateField(`${at}.fields[${fieldIndex}]`, rawField, errors);
      if (field === null) continue;
      if (fieldKeys.has(field.key)) {
        errors.push(`${at}.fields[${fieldIndex}].key — duplicate key ${JSON.stringify(field.key)}`);
      }
      fieldKeys.add(field.key);
      fields.push(field);
    }
    const seed: ManifestDataTypeSeed = { key, name, usedOn, fields };
    if (entry.entries === 'MANY') seed.entries = 'MANY';
    normalized.push(seed);
  }
  return normalized;
}
