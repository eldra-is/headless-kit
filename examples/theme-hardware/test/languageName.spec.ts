import { expect, it } from 'vitest';
import { languageName } from '../app/utils/languageName';

it.each([
  ['íslenska (Ísland)', 'is-IS', 'Íslenska'],
  ['English (United States)', 'en-US', 'English'],
  ['Deutsch', 'de', 'Deutsch'],
])('writes %s as a language', (name, locale, written) => {
  expect(languageName(name, locale)).toBe(written);
});
