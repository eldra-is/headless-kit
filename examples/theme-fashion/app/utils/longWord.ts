import { plainText } from './plainText';

/** How many letters the longest word of a heading has, for `text-poster`, which grows no larger than that
 *  word has room for. So a long Icelandic word is never cut in two on a phone. */
export const longWord = (heading: string | null | undefined): { '--letters': number } => ({
  '--letters': Math.max(
    1,
    ...plainText(heading)
      .split(/[\s-]+/)
      .map((word) => word.length)
  ),
});
