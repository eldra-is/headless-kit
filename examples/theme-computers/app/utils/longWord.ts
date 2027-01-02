import { stripStega } from '@eldrajs/theme-core/stega';

/** How many letters the longest word of a text has: `.word-room` and `.word-fit` make the text small enough
 *  for that word, so a long Icelandic one is never cut in two on a phone. */
export const longWord = (text: string | null | undefined): { '--letters': number } => ({
  '--letters': Math.max(
    1,
    ...stripStega(text ?? '')
      .split(/[\s-]+/)
      .map((word) => word.length)
  ),
});
