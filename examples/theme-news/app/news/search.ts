import { stripStega } from '@eldrajs/theme-core/stega';
import type { Story } from './story';

const LETTERS: Readonly<Record<string, string>> = { þ: 'th', ð: 'd', æ: 'ae', ø: 'o' };

/** One character as the search compares it: lower case and without its accent, as the platform folds. */
const foldCharacter = (character: string): string =>
  character
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[þðæø]/g, (letter) => LETTERS[letter]!);

export const fold = (text: string): string => [...stripStega(text)].map(foldCharacter).join('');

const wordsOf = (query: string): string[] => fold(query).split(/\s+/).filter(Boolean);

/** The stories with every word of the query in them, in the order they came. */
export function findStories(
  stories: readonly Story[],
  query: string,
  sectionName: (story: Story) => string
): Story[] {
  const words = wordsOf(query);
  if (words.length === 0) return [];
  return stories.filter((story) => {
    const text = fold(
      [story.headline, story.standfirst, sectionName(story), story.author].join('\n')
    );
    return words.every((word) => text.includes(word));
  });
}

/** A text cut where the words of the query stand in it, to mark them. */
export function highlight(text: string, query: string): Array<{ text: string; hit: boolean }> {
  const characters = [...stripStega(text)];
  // A folded letter can be two characters long, so each remembers the one it came from.
  const from: number[] = [];
  let folded = '';
  characters.forEach((character, index) => {
    const piece = foldCharacter(character);
    folded += piece;
    for (let at = 0; at < piece.length; at += 1) from.push(index);
  });

  const hits = new Set<number>();
  for (const word of wordsOf(query)) {
    for (let at = folded.indexOf(word); at !== -1; at = folded.indexOf(word, at + word.length)) {
      for (let index = at; index < at + word.length; index += 1) hits.add(from[index]!);
    }
  }

  const parts: Array<{ text: string; hit: boolean }> = [];
  characters.forEach((character, index) => {
    const hit = hits.has(index);
    const last = parts.at(-1);
    if (last?.hit === hit) last.text += character;
    else parts.push({ text: character, hit });
  });
  return parts;
}
