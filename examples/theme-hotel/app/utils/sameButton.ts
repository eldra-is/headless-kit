/** An address inside a quoted CSS string: everything that could end it is written as its code. */
const quoted = (href: string): string =>
  href.replace(/[^\w/.~-]/gu, (letter) => `\\${letter.codePointAt(0)!.toString(16)} `);

/**
 * The header's button comes at 62.5625rem of the page, and a window counts its scrollbar too, so this waits a
 * little longer: two buttons for a few pixels, never none.
 *
 * The calm look leaves the opening's button out where the header has one to the same place. Two blocks do
 * not know of each other, and a stylesheet does; only it cannot compare two addresses, so the opening says
 * its own. It holds in the built page too, whichever of the two is drawn first.
 */
export const sameButtonCss = (words: string, href: string): string =>
  `@media (width >= 64rem) {` +
  `:root:not([data-eldra-look='bold']):has(.header-button[data-goes-to="${quoted(href)}"]) ` +
  `#${words} .button-fits { display: none } }`;
