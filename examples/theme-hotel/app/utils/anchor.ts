import { stripStega } from '@eldrajs/theme-core/stega';

const LETTERS: Record<string, string> = { ð: 'd', þ: 'th', æ: 'ae', ø: 'o' };

/** A name as the part of an address after `#`: "Fossinn í gilinu" is `fossinn-i-gilinu`. */
function anchorOf(name: string | undefined): string {
  return stripStega(name ?? '')
    .toLowerCase()
    .replace(/[ðþæø]/g, (letter) => LETTERS[letter]!)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** The anchors of a list of names, each of them once: the second "Fossinn" is `fossinn-2`. */
export function anchorsOf(names: ReadonlyArray<string | undefined>): string[] {
  const used = new Set<string>();
  return names.map((name) => {
    const anchor = anchorOf(name) || 'stadur';
    let free = anchor;
    for (let count = 2; used.has(free); count += 1) free = `${anchor}-${count}`;
    used.add(free);
    return free;
  });
}
