import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ICELANDIC, ICELANDIC_IN } from './newSite.ts';

interface Field {
  fieldId: string;
  localized?: boolean;
  metadata?: { item?: Field; fields?: Field[] };
}

/**
 * A seeded block's data with every text a merchant writes per language in both of them, the way Core
 * takes a localized field: `{ 'en-US': …, 'is-IS': … }`. A sample page has the English one.
 */
export function inBothLanguages(
  apiId: string,
  data: Record<string, unknown>
): Record<string, unknown> {
  const url = new URL(`../blocks/${apiId}/block.json`, import.meta.url);
  const { fields } = JSON.parse(readFileSync(fileURLToPath(url), 'utf8')) as { fields: Field[] };
  return translateFields(fields, data, apiId);
}

function translateFields(
  fields: readonly Field[],
  data: Record<string, unknown>,
  at: string
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(data)
      .filter(([, value]) => value !== undefined)
      .map(([fieldId, value]) => {
        const field = fields.find((candidate) => candidate.fieldId === fieldId);
        return [fieldId, field ? translate(field, value, `${at}.${fieldId}`) : value];
      })
  );
}

function translate(field: Field, value: unknown, at: string): unknown {
  if (field.localized) {
    const icelandic = ICELANDIC_IN[at] ?? inIcelandic(value);
    return { 'en-US': value, 'is-IS': icelandic };
  }
  const { item, fields } = field.metadata ?? {};
  if (item && Array.isArray(value)) return value.map((member) => translate(item, member, at));
  if (fields) return translateFields(fields, value as Record<string, unknown>, at);
  return value;
}

/** The words of a text, a link's label or a formatted text; an address and a node's type stay. */
function inIcelandic(value: unknown, key = ''): unknown {
  if (Array.isArray(value)) return value.map((member) => inIcelandic(member));
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(
      Object.entries(value).map(([name, member]) => [name, inIcelandic(member, name)])
    );
  }
  if (typeof value !== 'string' || ['type', 'kind', 'url'].includes(key)) return value;
  const icelandic = ICELANDIC[value];
  if (icelandic === undefined) throw new Error(`app/newSite.ts has no Icelandic for "${value}"`);
  return icelandic;
}
