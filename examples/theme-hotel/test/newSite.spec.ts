import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { starterFormSeeds } from '../app/formSeeds';
import { ICELANDIC, ICELANDIC_IN } from '../app/newSite';
import { starterPages, starterTemplateRoles, starterTemplates } from '../app/templates';

interface Field {
  fieldId: string;
  type: string;
  localized?: boolean;
  validators?: { required?: boolean; maxLength?: number };
  metadata?: { item?: Field; fields?: Field[] };
}
const blocksDir = new URL('../blocks/', import.meta.url);
const fieldsOf = (apiId: string): Field[] =>
  JSON.parse(readFileSync(new URL(`${apiId}/block.json`, blocksDir), 'utf8')).fields;

const { header, footer } = starterTemplateRoles();
const seeded = [
  ...[...starterTemplates(), ...starterPages()].flatMap(({ blocks }) =>
    blocks.filter((block) => 'apiId' in block)
  ),
  header!,
  footer!,
] as Array<{ apiId: string; data: Record<string, unknown> }>;

const stringsOf = (value: unknown): string[] =>
  typeof value === 'string'
    ? [value]
    : value && typeof value === 'object'
      ? Object.values(value).flatMap(stringsOf)
      : [];

/** What breaks a field's own rules, in either language. */
function problems(fields: Field[], data: Record<string, unknown>, at: string): string[] {
  return fields.flatMap((field): string[] => {
    const path = `${at}.${field.fieldId}`;
    const value = data[field.fieldId];
    if (field.type === 'list' && Array.isArray(value)) {
      const item = field.metadata!.item!;
      return value.flatMap((member, index) =>
        item.metadata?.fields
          ? problems(item.metadata.fields, member as never, `${path}[${index}]`)
          : []
      );
    }
    const { required, maxLength: max } = field.validators ?? {};
    const texts = field.localized
      ? ['en-US', 'is-IS'].map((tag) => (value as Record<string, unknown> | undefined)?.[tag])
      : [value];
    return texts.flatMap((text) => [
      ...(required && (text === undefined || text === '') ? [`${path} is empty`] : []),
      ...(typeof text === 'string' && typeof max === 'number' && text.length > max
        ? [`${path} is longer than ${max}`]
        : []),
    ]);
  });
}

describe('what a new site starts with', () => {
  it.each(seeded.map((block) => [block.apiId, block] as const))(
    '%s follows its own fields in both languages',
    (apiId, { data }) => {
      expect(problems(fieldsOf(apiId), data, apiId)).toEqual([]);
    }
  );

  it('says nothing about the hotel in the sample pages', () => {
    const words = JSON.stringify([seeded, starterPages(), starterFormSeeds()]);
    expect(words).not.toMatch(/n[óo]nfell|öræfi|höfn|hornafj/i);
  });

  it('states no hour, price, size or telephone number, which nobody has written yet', () => {
    expect(seeded.flatMap(({ data }) => stringsOf(data)).filter((text) => /\d/.test(text))).toEqual(
      []
    );
  });

  it('has no picture of its own', () => {
    expect(JSON.stringify(seeded)).not.toMatch(/\.webp|assetId/);
  });

  it('carries no Icelandic text that nothing uses', () => {
    const used = new Set(seeded.flatMap(({ data }) => stringsOf(data)));
    expect(Object.keys(ICELANDIC).filter((english) => !used.has(english))).toEqual([]);
    expect(Object.values(ICELANDIC_IN).filter((text) => !used.has(text))).toEqual([]);
  });

  it('writes ranges with a hyphen, and no long dashes or middle dots', () => {
    const files = readdirSync(new URL('../pages/', import.meta.url)).map((file) =>
      readFileSync(new URL(`../pages/${file}`, import.meta.url), 'utf8')
    );
    expect([JSON.stringify(seeded), ...files].join('')).not.toMatch(/[–—·]/);
  });
});
