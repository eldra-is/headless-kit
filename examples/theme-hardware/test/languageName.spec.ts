import { expect, it } from 'vitest';
import { languageName } from '../app/utils/languageName';

it.each([
  ['íslenska (Ísland)', 'is-IS', 'Íslenska'],
  ['American English', 'en-US', 'English'],
  ['deutsch (Österreich)', 'de-AT', 'Deutsch'],
  ['Deutsch', 'de', 'Deutsch'],
])('writes %s as a language', (name, locale, written) => {
  expect(languageName(name, locale)).toBe(written);
});
