import type { Story } from './story';

/**
 * Three stories to read after one: of its own section with a picture, then any news with a picture,
 * then news without one, the newest first of each.
 */
export function pickRelated(sameSection: readonly Story[], news: readonly Story[]): Story[] {
  const withPicture = ({ image }: Story) => image !== null;
  const ordered = [
    ...sameSection.filter(withPicture),
    ...news.filter(withPicture),
    ...sameSection,
    ...news,
  ];
  return [...new Map(ordered.map((story) => [story.id, story])).values()].slice(0, 3);
}
