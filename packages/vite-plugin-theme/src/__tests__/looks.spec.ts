import { cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { readThemeLooks, scanTheme } from '../scan';

const valid = fileURLToPath(new URL('./fixtures/valid-theme', import.meta.url));
const made: string[] = [];
afterEach(() => made.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true })));

function theme(looks?: unknown): string {
  const dir = mkdtempSync(join(tmpdir(), 'eldra-looks-'));
  made.push(dir);
  cpSync(valid, dir, { recursive: true });
  if (looks !== undefined) {
    writeFileSync(
      join(dir, 'looks.json'),
      typeof looks === 'string' ? looks : JSON.stringify(looks)
    );
  }
  return dir;
}
const text = { 'is-IS': 'Texti', 'en-US': 'Text' };
const look = (id: string, more: Record<string, unknown> = {}) => ({
  id,
  name: text,
  description: text,
  ...more,
});
const calm = look('calm', { tokens: { colors: { primary: '#dbe4ee' } } });
const two = { default: 'bold', looks: [look('bold'), calm] };

describe('looks.json', () => {
  it('is in the manifest as the theme wrote it', () => {
    const dir = theme(two);
    const { manifest, errors } = scanTheme({ themeDir: dir });
    expect(errors).toEqual([]);
    expect(manifest!.looks).toEqual(two);
    expect(readThemeLooks(dir)).toEqual(two);
  });

  it('is no key of the manifest of a theme without one', () => {
    const dir = theme();
    expect(Object.keys(scanTheme({ themeDir: dir }).manifest!)).not.toContain('looks');
    expect(readThemeLooks(dir)).toBeUndefined();
  });

  const wrong = (looks: unknown[], more = {}) => ({ default: 'bold', looks, ...more });
  it.each([
    ['one look', wrong([look('bold')]), /looks — must list 2 to 4/],
    ['five', wrong(['bold', 'b', 'c', 'd', 'e'].map((id) => look(id))), /must list 2 to 4/],
    ['a default it has not', { ...two, default: 'loud' }, /default — must be the id.*"loud"/],
    ['an id twice', wrong([look('bold'), look('bold')]), /looks\[1\]\.id — "bold" is used twice/],
    ['an id in capitals', wrong([look('bold'), look('Calm')]), /looks\[1\]\.id — must match/],
    ['an id of 32', wrong([look('bold'), look('a'.repeat(32))]), /looks\[1\]\.id — must match/],
    ['no name', wrong([look('bold'), look('calm', { name: {} })]), /looks\[1\]\.name — must give/],
    [
      'a name of 31 characters',
      wrong([look('bold'), look('calm', { name: { 'en-US': 'a'.repeat(31) } })]),
      /name\.en-US — must be one line of at most 30/,
    ],
    [
      'a description over two lines',
      wrong([look('bold'), look('calm', { description: { is: 'a\nb' } })]),
      /description\.is — must be one line of at most 120/,
    ],
    [
      'a language that is none',
      wrong([look('bold'), look('calm', { name: { icelandic: 'a' } })]),
      /name\.icelandic — not a language tag/,
    ],
    [
      'a colour the theme has not',
      wrong([look('bold'), look('calm', { tokens: { colors: { brand: '#ffffff' } } })]),
      /looks\[1\]\.tokens\/colors\/brand — TOKEN_NOT_FOUND/,
    ],
    [
      'tokens on the default look',
      wrong([look('bold', { tokens: {} }), calm]),
      /looks\[0\]\.tokens — the default look is tokens\.json itself/,
    ],
    ['a member it does not know', { ...two, version: 1 }, /version — unknown key/],
    [
      'one of a look',
      wrong([look('bold'), look('calm', { css: '' })]),
      /looks\[1\]\.css — unknown/,
    ],
    ['a key written twice', '{"default":"a","default":"b"}', /duplicate object key "default"/],
  ])('is refused with %s', (_name, looks, message) => {
    const dir = theme(looks);
    const { manifest, errors } = scanTheme({ themeDir: dir });
    expect(manifest).toBeNull();
    expect(errors.join('\n')).toMatch(message);
    expect(errors.every((error) => error.startsWith('looks.json: '))).toBe(true);
    expect(readThemeLooks(dir)).toBeUndefined();
  });
});
