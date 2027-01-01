/** Whether a count takes the singular: 1, and in Icelandic also 21, 31 and 101, but not 11. */
export function isSingular(count: number, locale: string): boolean {
  return locale.startsWith('is') ? count % 10 === 1 && count % 100 !== 11 : count === 1;
}
