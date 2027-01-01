// What holds for the texts of every theme: both languages have the same keys, every key the code
// names has a text, and no block writes a text of its own. How `useI18n()` resolves them is
// `test/i18nRuntime.spec.ts`.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import enUS from '../i18n/en-US.json';
import isIS from '../i18n/is-IS.json';

function flattenKeys(value: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(value).flatMap(([key, child]) => {
    const path = prefix === '' ? key : `${prefix}.${key}`;
    return typeof child === 'string' ? [path] : flattenKeys(child as Record<string, unknown>, path);
  });
}

describe('locale key parity', () => {
  it('en-US and is-IS declare exactly the same set of dotted keys', () => {
    expect(flattenKeys(enUS).sort()).toEqual(flattenKeys(isIS).sort());
  });
});

function flattenEntries(value: Record<string, unknown>, prefix = ''): Array<[string, string]> {
  return Object.entries(value).flatMap(([key, child]) => {
    const path = prefix === '' ? key : `${prefix}.${key}`;
    return typeof child === 'string'
      ? [[path, child] as [string, string]]
      : flattenEntries(child as Record<string, unknown>, path);
  });
}

// `eldra-theme init` copies these catalogues into every new theme: a message naming the demo store
// puts Northwind on a real shop's newsletter box.
describe('the theme messages', () => {
  it.each([
    ['en-US', enUS],
    ['is-IS', isIS],
  ])('%s never names the demo store', (_locale, messages) => {
    const named = flattenEntries(messages as Record<string, unknown>).filter(([, text]) =>
      /northwind/i.test(text)
    );
    expect(named).toEqual([]);
  });
});

/** Every source file of the theme's app and blocks. */
function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === '__tests__' ? [] : sources(path);
    return /\.(vue|ts)$/.test(name) ? [path] : [];
  });
}

const withoutComments = (source: string): string =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

describe('the keys the code names', () => {
  it('all have a text', () => {
    const known = new Set(flattenKeys(enUS));
    const missing = ['app', 'blocks'].flatMap((folder) =>
      sources(join(__dirname, '..', folder)).flatMap((file) =>
        [
          ...withoutComments(readFileSync(file, 'utf8')).matchAll(
            /(?<![\w.$])\$?t\(\s*'([\w-]+(?:\.[\w-]+)+)'/g
          ),
        ]
          .map((match) => match[1]!)
          .filter((key) => !known.has(key))
          .map((key) => `${file}: ${key}`)
      )
    );
    expect(missing).toEqual([]);
  });
});

/**
 * The strings rule (`docs/starter-kit.md` §5): no hard-coded UI copy in blocks. Deliberately
 * narrow in scope — it reads each block's `<template>` section (comments stripped) for a literal,
 * unbound `aria-label`/`title`/`placeholder`/`alt` value, the attribute family a block is most
 * likely to accidentally hardcode (an icon-only button's accessible name, a field's placeholder) —
 * rather than attempting to parse every possible text node, which Vue's own interpolation syntax
 * and CMS-authored content (a block's own `mock.json` data, not UI copy) make hard to tell apart
 * reliably by regex. `:attr="…"`/`v-bind:attr="…"` bindings are excluded (that is how every real
 * call site reads a `t(...)` string), so what remains is exactly an attribute written as a plain
 * double-quoted literal.
 *
 * Mutation-proven: hardcoding `aria-label="Primary"` in `blocks/navigation/Block.vue` (in place of
 * its real `:aria-label="t('header.primary')"`) makes this fail, naming the file, attribute and
 * value; reverting makes it pass again.
 */
describe('strings rule — no literal UI copy in blocks', () => {
  // Relative to this file, not the working directory: the root `pnpm test` runs every
  // project's suite from the repository root.
  const blocksDir = join(__dirname, '..', 'blocks');
  const LITERAL_ATTR = /(^|[^:@\w-])(aria-label|title|placeholder|alt)="([^"]*)"/g;

  function vueFiles(dir: string): string[] {
    const out: string[] = [];
    for (const name of readdirSync(dir)) {
      if (name === '__tests__') continue;
      const full = join(dir, name);
      if (statSync(full).isDirectory()) out.push(...vueFiles(full));
      else if (name.endsWith('.vue')) out.push(full);
    }
    return out;
  }

  /**
   * Strips every HTML comment. A single `.replace(/<!--[\s\S]*?-->/g, '')` pass
   * cannot be shown to leave a `<!--` behind for this delimiter pair — the
   * lazy, global match always extends an open marker to *some* later close,
   * so nothing untouched can still contain one — but that is a property of
   * this one regex, not something the shape of a single, non-repeated
   * `.replace` call carries on its face. Re-running the strip until nothing
   * changes makes the "no `<!--` survives" guarantee explicit and keeps it
   * true even if this gets generalised to a less forgiving delimiter later,
   * without needing a real HTML/Vue parser just for this check.
   */
  function stripHtmlComments(template: string): string {
    let previous: string;
    let next = template;
    do {
      previous = next;
      next = previous.replace(/<!--[\s\S]*?-->/g, '');
    } while (next !== previous);
    return next;
  }

  it('strips nested/adjacent comment markers completely, and is stable once nothing is left to strip', () => {
    expect(stripHtmlComments('<!--<!----> aria-label="Oops"')).toBe(' aria-label="Oops"');
    expect(stripHtmlComments('<!--a--><!--b--> aria-label="Oops"')).toBe(' aria-label="Oops"');
    // Idempotent: running it again changes nothing, which is the fixed point
    // the loop above stops at.
    const once = stripHtmlComments('<!--<!--a--> aria-label="Oops"-->');
    expect(stripHtmlComments(once)).toBe(once);
  });

  it('every block template keeps aria-label/title/placeholder/alt bound to t(...), never literal', () => {
    const violations: string[] = [];
    for (const file of vueFiles(blocksDir)) {
      const source = readFileSync(file, 'utf-8');
      const start = source.indexOf('<template>');
      const end = source.lastIndexOf('</template>');
      if (start === -1 || end === -1) continue;
      const template = stripHtmlComments(source.slice(start, end));
      for (const match of template.matchAll(LITERAL_ATTR)) {
        const value = match[3]!;
        if (/[A-Za-z]/.test(value)) {
          violations.push(`${file}: ${match[2]}="${value}"`);
        }
      }
    }
    expect(violations).toEqual([]);
  });
});
