const folded = (text: string): string =>
  [...text]
    .map((letter) => letter.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase())
    .join('');

/** A name split around the part a visitor typed; `null` when it is not in the name. */
export function highlight(
  text: string,
  word: string
): { before: string; match: string; after: string } | null {
  const wanted = folded(word.trim());
  const from = wanted === '' ? -1 : folded(text).indexOf(wanted);
  // A letter that folds into two would put the cut in the wrong place.
  if (from === -1 || folded(text).length !== text.length) return null;
  const to = from + wanted.length;
  return { before: text.slice(0, from), match: text.slice(from, to), after: text.slice(to) };
}
