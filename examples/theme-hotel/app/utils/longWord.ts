/** How many letters the longest word of a heading has: headings grow no larger than that
 *  word has room for, so a long Icelandic one is never cut in two on a phone. */
export const longWord = (heading: string): { '--letters': number } => ({
  '--letters': Math.max(1, ...heading.split(/[\s-]+/).map((word) => word.length)),
});
