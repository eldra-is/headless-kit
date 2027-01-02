import { DEMO_STORE } from './demoData';
import {
  DATA_ENTRY_LIMIT,
  type ConsentNotice,
  type DataEntryValue,
  type DataField,
  type DataType,
} from './dataTypes';

/**
 * The demo account's saved data (`accountDemo.ts`): the shop's data types, the seeded entries, and
 * the checks a save goes through, with the reasons the platform gives (web-studio-core
 * `internal/modules/customer/service/data_type_values.go`), so Storybook and the block specs see the
 * refusals a live shop would answer.
 */

/**
 * The demo shop's data types kept on accounts: a glasses prescription kept many times, with private
 * decimals and a date, and one type kept once that uses every field type and every check.
 */
export const DEMO_DATA_TYPES: DataType[] = [
  {
    key: 'prescription',
    name: 'Glasses prescription',
    help: 'Keep your prescription here and choose it when you order frames.',
    entries: 'MANY',
    fields: [
      {
        key: 'right_sphere',
        type: 'DECIMAL',
        label: 'Right eye (SPH)',
        help: 'In dioptres, from your optician.',
        required: true,
        sensitive: true,
        options: [],
        min: -20,
        max: 20,
      },
      {
        key: 'left_sphere',
        type: 'DECIMAL',
        label: 'Left eye (SPH)',
        required: false,
        sensitive: true,
        options: [],
        min: -20,
        max: 20,
      },
      {
        key: 'pupillary_distance',
        type: 'DECIMAL',
        label: 'Pupillary distance (mm)',
        required: false,
        sensitive: true,
        options: [],
        min: 50,
        max: 80,
      },
      {
        key: 'examined',
        type: 'DATE',
        label: 'Date of the eye test',
        required: true,
        sensitive: false,
        options: [],
      },
      {
        key: 'notes',
        type: 'LONG_TEXT',
        label: 'Notes for the workshop',
        required: false,
        sensitive: false,
        options: [],
        max: 200,
      },
    ],
  },
  {
    key: 'all-fields',
    name: 'All field types',
    help: 'One of every kind of field, each with its checks.',
    entries: 'ONE',
    fields: [
      {
        key: 'member_code',
        type: 'TEXT',
        label: 'Member code',
        help: 'Two capital letters, a dash and four digits, like AB-1234.',
        required: true,
        sensitive: false,
        options: [],
        min: 7,
        max: 7,
        pattern: '[A-Z]{2}-[0-9]{4}',
      },
      {
        key: 'notes',
        type: 'LONG_TEXT',
        label: 'Allergies or other notes',
        required: false,
        sensitive: true,
        options: [],
        min: 3,
        max: 500,
      },
      {
        key: 'household',
        type: 'NUMBER',
        label: 'People in the household',
        required: false,
        sensitive: false,
        options: [],
        min: 1,
        max: 12,
      },
      {
        key: 'shoe_size',
        type: 'DECIMAL',
        label: 'Shoe size (EU)',
        required: false,
        sensitive: false,
        options: [],
        min: 30,
        max: 50.5,
      },
      {
        key: 'contact_time',
        type: 'SINGLE_CHOICE',
        label: 'Best time to call',
        required: true,
        sensitive: false,
        options: [
          { key: 'morning', label: 'Morning' },
          { key: 'afternoon', label: 'Afternoon' },
          { key: 'evening', label: 'Evening' },
        ],
      },
      {
        key: 'rooms',
        type: 'MULTIPLE_CHOICE',
        label: 'Rooms you are furnishing',
        help: 'Choose two or three.',
        required: false,
        sensitive: false,
        options: [
          { key: 'living', label: 'Living room' },
          { key: 'bedroom', label: 'Bedroom' },
          { key: 'kitchen', label: 'Kitchen' },
          { key: 'office', label: 'Home office' },
          { key: 'outdoor', label: 'Outdoors' },
        ],
        min: 2,
        max: 3,
      },
      {
        key: 'birthday',
        type: 'DATE',
        label: 'Birthday',
        required: false,
        sensitive: false,
        options: [],
      },
      {
        key: 'gift_wrap',
        type: 'YES_NO',
        label: 'Gift wrap my orders',
        required: false,
        sensitive: false,
        options: [],
      },
    ],
  },
];

/** Fields the shop has retired since entries were kept: the entry holds the value, nobody sees it. */
export const DEMO_RETIRED_FIELDS: Record<string, string[]> = { 'all-fields': ['favourite_colour'] };

export const DEMO_CONSENT_NOTICE: ConsentNotice = {
  version: 'demo-1',
  text: `I agree that ${DEMO_STORE.name} keeps this information to use with my orders. I can remove it at any time.`,
};

export { DATA_ENTRY_LIMIT };

/** What the demo keeps of an entry: every stored value, retired ones included, none hidden. */
export interface StoredDataEntry {
  id: string;
  typeKey: string;
  label?: string;
  values: Record<string, DataEntryValue>;
  updatedAt: string;
}

/** The seeded entries, oldest first as the platform lists them; a fresh copy for each account. */
export function demoDataEntries(): StoredDataEntry[] {
  return [
    {
      id: 'data-glasses',
      typeKey: 'prescription',
      label: 'Reading glasses',
      values: {
        right_sphere: 1.25,
        left_sphere: 1.5,
        pupillary_distance: 62,
        examined: '2025-10-02',
        notes: 'Anti-glare coating.',
      },
      updatedAt: '2025-10-04T09:00:00Z',
    },
    {
      id: 'data-distance',
      typeKey: 'prescription',
      label: 'Distance glasses',
      values: { right_sphere: -0.75, left_sphere: -1, examined: '2026-03-14' },
      updatedAt: '2026-03-16T11:20:00Z',
    },
    {
      id: 'data-all-fields',
      typeKey: 'all-fields',
      values: {
        member_code: 'NW-2048',
        notes: 'Allergic to wool.',
        household: 3,
        shoe_size: 41.5,
        contact_time: 'evening',
        rooms: ['living', 'office'],
        birthday: '1990-06-21',
        gift_wrap: true,
        favourite_colour: 'Teal',
      },
      updatedAt: '2026-11-28T16:45:00Z',
    },
  ];
}

const MAX_TEXT_LENGTH = { TEXT: 200, LONG_TEXT: 4000 } as const;
const MAX_NUMBER_LENGTH = 32;
const NUMBER_LITERAL = /^[+-]?(\d+\.?\d*|\.\d+)$/;

/** A value as the platform keeps it, `null` when it counts as absent, or why it was refused. */
export type CheckedDataValue = { value: DataEntryValue } | { reason: string };

function checkText(field: DataField, value: unknown): CheckedDataValue {
  if (typeof value !== 'string') return { reason: 'WRONG_TYPE' };
  const text = value.replaceAll('\r\n', '\n').trim();
  if (text === '') return { value: null };
  if (text.includes('\0') || (field.type === 'TEXT' && /[\n\r]/.test(text))) {
    return { reason: 'WRONG_TYPE' };
  }
  const length = [...text].length;
  if (length > MAX_TEXT_LENGTH[field.type === 'TEXT' ? 'TEXT' : 'LONG_TEXT']) {
    return { reason: 'TOO_LONG' };
  }
  if (field.min !== undefined && length < field.min) return { reason: 'TOO_SHORT' };
  if (field.max !== undefined && length > field.max) return { reason: 'TOO_LONG' };
  if (field.pattern !== undefined) {
    let matches = false;
    try {
      matches = new RegExp(`^(?:${field.pattern})$`, 'u').test(text);
    } catch {
      matches = false;
    }
    if (!matches) return { reason: 'PATTERN_MISMATCH' };
  }
  return { value: text };
}

/** A number or decimal, given as a number or as a form's text with a comma or a point. */
function checkNumber(field: DataField, value: unknown): CheckedDataValue {
  let literal: string;
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return { reason: 'WRONG_TYPE' };
    literal = String(value);
  } else if (typeof value === 'string') {
    literal = value.replace(',', '.').trim();
    if (literal === '') return { value: null };
  } else {
    return { reason: 'WRONG_TYPE' };
  }
  if (literal.length > MAX_NUMBER_LENGTH || !NUMBER_LITERAL.test(literal)) {
    return { reason: 'WRONG_TYPE' };
  }
  const number = Number(literal);
  if (field.type === 'NUMBER' && !Number.isInteger(number)) return { reason: 'WRONG_TYPE' };
  if (field.min !== undefined && number < field.min) return { reason: 'BELOW_MIN' };
  if (field.max !== undefined && number > field.max) return { reason: 'ABOVE_MAX' };
  // The platform answers both as a JSON number, which a browser reads as this.
  return { value: number };
}

function checkChoices(field: DataField, value: unknown): CheckedDataValue {
  if (!Array.isArray(value) || !value.every((key) => typeof key === 'string')) {
    return { reason: 'WRONG_TYPE' };
  }
  if (value.length === 0) return { value: null };
  if (new Set(value).size !== value.length) return { reason: 'DUPLICATE_OPTION' };
  if (!value.every((key) => field.options.some((option) => option.key === key))) {
    return { reason: 'UNKNOWN_OPTION' };
  }
  if (field.min !== undefined && value.length < field.min) return { reason: 'TOO_FEW' };
  if (field.max !== undefined && value.length > field.max) return { reason: 'TOO_MANY' };
  return {
    value: field.options.filter((option) => value.includes(option.key)).map((o) => o.key),
  };
}

/** A real calendar date written `YYYY-MM-DD`. */
function checkDate(value: unknown): CheckedDataValue {
  if (typeof value !== 'string') return { reason: 'WRONG_TYPE' };
  const text = value.trim();
  if (text === '') return { value: null };
  const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (parts === null) return { reason: 'INVALID_DATE' };
  const [year, month, day] = parts.slice(1).map(Number) as [number, number, number];
  const date = new Date(Date.UTC(year, month - 1, day));
  const real =
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return real ? { value: text } : { reason: 'INVALID_DATE' };
}

/** One value given for `field`, checked as the platform checks it. A null is absent. */
export function checkDataValue(field: DataField, value: DataEntryValue): CheckedDataValue {
  if (value === null) return { value: null };
  switch (field.type) {
    case 'TEXT':
    case 'LONG_TEXT':
      return checkText(field, value);
    case 'NUMBER':
    case 'DECIMAL':
      return checkNumber(field, value);
    case 'SINGLE_CHOICE':
      if (typeof value !== 'string') return { reason: 'WRONG_TYPE' };
      if (value === '') return { value: null };
      return field.options.some((option) => option.key === value)
        ? { value }
        : { reason: 'UNKNOWN_OPTION' };
    case 'MULTIPLE_CHOICE':
      return checkChoices(field, value);
    case 'DATE':
      return checkDate(value);
    case 'YES_NO':
      return typeof value === 'boolean' ? { value } : { reason: 'WRONG_TYPE' };
  }
}

/**
 * A save's values laid over the stored ones and checked as the platform checks them: a field left
 * out keeps its value, a null clears it, a retired field can be cleared but never set, and every
 * required field must then hold a value. Answers the values to keep, or every refused field and why.
 */
export function checkDataValues(
  type: DataType,
  stored: Record<string, DataEntryValue>,
  given: Record<string, DataEntryValue>
): { values: Record<string, DataEntryValue> } | { refused: Record<string, string> } {
  const retired = DEMO_RETIRED_FIELDS[type.key] ?? [];
  const values = { ...stored };
  const refused: Record<string, string> = {};
  for (const [key, value] of Object.entries(given)) {
    const field = type.fields.find((candidate) => candidate.key === key);
    if (field === undefined) {
      if (!retired.includes(key)) refused[key] = 'UNKNOWN_FIELD';
      else if (value !== null) refused[key] = 'RETIRED';
      else delete values[key];
      continue;
    }
    const checked = checkDataValue(field, value);
    if ('reason' in checked) refused[key] = checked.reason;
    else if (checked.value === null) delete values[key];
    else values[key] = checked.value;
  }
  for (const field of type.fields) {
    if (field.required && values[field.key] === undefined) refused[field.key] ??= 'REQUIRED';
  }
  return Object.keys(refused).length > 0 ? { refused } : { values };
}
