// A seeded English literal beats the theme's own translation. A block whose localized field falls
// back to a `t()` string when empty (`heading || t('account.profile.title')`) shows that string in
// the visitor's language; a seed that writes the same English words into the field shows English in
// every language, and Core stores the seed for good on a site's first deploy. That is how My
// account's heading read "Your account" on an Icelandic storefront.
//
// The rule, for every `blocks/*/mock.json` (what Studio writes when an author inserts the block) and
// every block in `pages/*.page.json` (what a site starts with): a localized `string` or `text` value
// is never the English text of a message the block itself translates. Leave the field empty and the
// block says it in every locale the theme ships.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import enUS from '../i18n/en-US.json';

interface Field {
  fieldId: string;
  type: string;
  localized?: boolean;
  metadata?: { item?: Field; fields?: Field[] };
}

const root = fileURLToPath(new URL('..', import.meta.url));
const blocksDir = join(root, 'blocks');
const pagesDir = join(root, 'pages');

function flatten(value: Record<string, unknown>, prefix = ''): Array<[string, string]> {
  return Object.entries(value).flatMap(([key, child]) => {
    const path = prefix === '' ? key : `${prefix}.${key}`;
    return typeof child === 'string'
      ? [[path, child] as [string, string]]
      : flatten(child as Record<string, unknown>, path);
  });
}

const english = new Map(flatten(enUS));

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === '__tests__' ? [] : sourceFiles(path);
    return /\.(vue|ts)$/.test(name) ? [path] : [];
  });
}

/** The English text of every message a block's own source names, literally or by a key prefix. */
function translatedTexts(apiId: string): Map<string, string> {
  const keys = new Set<string>();
  for (const file of sourceFiles(join(blocksDir, apiId))) {
    const source = readFileSync(file, 'utf8');
    for (const match of source.matchAll(/\bt\(\s*['"]([\w.]+)['"]/g)) keys.add(match[1]!);
    for (const match of source.matchAll(/\bt\(\s*`([\w.]+)\$\{/g)) {
      for (const key of english.keys()) if (key.startsWith(match[1]!)) keys.add(key);
    }
  }
  const texts = new Map<string, string>();
  for (const key of keys) {
    const text = english.get(key);
    if (text === undefined || text.trim() === '') continue;
    // As written in the catalogue, `{query}` placeholder and all, and as it reads: vue-i18n's
    // literal syntax (`name{'@'}example.com`) prints the bare character.
    texts.set(text.trim(), key);
    texts.set(text.replace(/\{'([^']*)'\}/g, '$1').trim(), key);
  }
  return texts;
}

const blockIds = readdirSync(blocksDir).filter((name) =>
  statSync(join(blocksDir, name)).isDirectory()
);
const definitions = new Map(
  blockIds.map((apiId) => [
    apiId,
    (JSON.parse(readFileSync(join(blocksDir, apiId, 'block.json'), 'utf8')) as { fields: Field[] })
      .fields,
  ])
);
const texts = new Map(blockIds.map((apiId) => [apiId, translatedTexts(apiId)]));

/** Every seeded English literal of `data` that the block already translates, as `field = "text" (key)`. */
function untranslatedSeeds(apiId: string, data: unknown): string[] {
  const known = texts.get(apiId)!;
  const found: string[] = [];
  const walk = (field: Field, value: unknown, path: string, localized: boolean): void => {
    const isLocalized = localized || field.localized === true;
    if (field.type === 'list' && field.metadata?.item !== undefined && Array.isArray(value)) {
      value.forEach((item, index) =>
        walk(field.metadata!.item!, item, `${path}[${index}]`, isLocalized)
      );
      return;
    }
    if (field.type === 'composite' && value !== null && typeof value === 'object') {
      for (const child of field.metadata?.fields ?? []) {
        walk(
          child,
          (value as Record<string, unknown>)[child.fieldId],
          `${path}.${child.fieldId}`,
          isLocalized
        );
      }
      return;
    }
    if (!isLocalized || (field.type !== 'string' && field.type !== 'text')) return;
    if (typeof value !== 'string') return;
    const key = known.get(value.trim());
    if (key !== undefined) found.push(`${path} = ${JSON.stringify(value)} (${key})`);
  };
  const record = (data ?? {}) as Record<string, unknown>;
  for (const field of definitions.get(apiId)!) {
    walk(field, record[field.fieldId], field.fieldId, false);
  }
  return found;
}

const pageFiles = readdirSync(pagesDir).filter((name) => name.endsWith('.page.json'));

describe('a seed leaves a translated default to the theme', () => {
  it('finds the blocks and pages it checks', () => {
    expect(blockIds.length).toBeGreaterThan(30);
    expect(pageFiles).toContain('account.page.json');
  });

  it.each(blockIds)(
    'blocks/%s/mock.json seeds no English the block already translates',
    (apiId) => {
      const mock = JSON.parse(readFileSync(join(blocksDir, apiId, 'mock.json'), 'utf8'));
      expect(untranslatedSeeds(apiId, mock)).toEqual([]);
    }
  );

  it.each(pageFiles)('pages/%s seeds no English its blocks already translate', (file) => {
    const page = JSON.parse(readFileSync(join(pagesDir, file), 'utf8')) as {
      blocks: Array<{ apiId: string; id: string; data: unknown }>;
    };
    const found = page.blocks
      .filter((block) => definitions.has(block.apiId))
      .flatMap((block) =>
        untranslatedSeeds(block.apiId, block.data).map((entry) => `${block.id}: ${entry}`)
      );
    expect(found).toEqual([]);
  });
});
