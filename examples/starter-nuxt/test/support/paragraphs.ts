/** What a browser ends an open `<p>` for. `Price` of `@eldrajs/ui` is a `<p>`. */
const ENDS_A_PARAGRAPH = new Set(
  (
    'address article aside blockquote center details dialog dir div dl fieldset figcaption figure footer ' +
    'form h1 h2 h3 h4 h5 h6 header hgroup hr main menu nav ol p pre search section summary table ul li dd dt'
  ).split(' ')
);
/** A `<p>` outside one of these is not the one such an element would end. */
const BOUNDARY = new Set('button td th caption object template foreignobject'.split(' '));
const VOID = new Set('area base br col embed hr img input link meta source track wbr'.split(' '));
/** A comment or an element of plain text, whole, or one tag. */
const TAG =
  /<!--[\s\S]*?-->|<(script|style|textarea)\b[\s\S]*?<\/\1\s*>|<(\/?)([a-z][a-z0-9-]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/gi;

/**
 * Block markup inside a paragraph, one line each. A browser that reads the built page ends the
 * paragraph there, so the page is not the one Vue drew: it throws the built markup away and draws it
 * again on load. Put it in a `<div>`, or a price beside other words in a `<div>` of its own.
 */
export function blocksInParagraphs(html: string): string[] {
  const found: string[] = [];
  const open: Array<{ name: string; tag: string }> = [];
  for (const [tag, , closes, written, rest] of html.matchAll(TAG)) {
    if (!written) continue;
    const name = written.toLowerCase();
    if (closes) {
      const at = open.findLastIndex((one) => one.name === name);
      if (at !== -1) open.length = at;
      continue;
    }
    if (ENDS_A_PARAGRAPH.has(name)) {
      const within = open.findLast((one) => one.name === 'p' || BOUNDARY.has(one.name));
      if (within?.name === 'p') found.push(`${short(tag)} in ${short(within.tag)}`);
    }
    if (!VOID.has(name) && !rest!.trimEnd().endsWith('/')) open.push({ name, tag });
  }
  return found;
}

const short = (tag: string) => (tag.length > 120 ? `${tag.slice(0, 120)}…` : tag);
