import { stripStega } from '@eldrajs/theme-core/stega';

const LETTERS: Record<string, string> = { ð: 'd', þ: 'th', æ: 'ae', ø: 'o' };

/** A name as the part of an address after `#`: "Fossinn í gilinu" is `fossinn-i-gilinu`. */
export function anchorOf(name: string | undefined): string {
  return stripStega(name ?? '')
    .toLowerCase()
    .replace(/[ðþæø]/g, (letter) => LETTERS[letter]!)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}
