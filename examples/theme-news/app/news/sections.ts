import { selectValue } from '@eldrajs/theme-core';

/** What an article can be filed under: the options of `section` in `blocks/article/block.json`. */
export const SECTIONS = [
  'town',
  'harbour',
  'schools',
  'culture',
  'sport',
  'business',
  'nature',
  'opinion',
  'people',
] as const;

export type Section = (typeof SECTIONS)[number];

/** The sections that are news: opinion and interviews have places and looks of their own. */
export const NEWS_SECTIONS: readonly Section[] = SECTIONS.filter(
  (section) => section !== 'opinion' && section !== 'people'
);

export function toSection(value: unknown): Section | null {
  const option = selectValue(value);
  return SECTIONS.find((section) => section === option) ?? null;
}
