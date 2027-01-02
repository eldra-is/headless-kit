import { plainText } from './plainText';

/** How wide each capital of the narrow cut is, in thousandths of the letter size (`CREDITS.md`, the font). */
const WIDTHS: Record<number, string> = {
  136: '·',
  143: ' ',
  208: "'",
  213: '|',
  231: 'IÌÍÎÏĪĮİ',
  232: ',.:;’',
  249: '!¡',
  292: '/\\',
  304: 'J',
  330: '1',
  357: '-()[]',
  385: 'LĹĻĽ',
  387: 'F',
  411: '?¿',
  418: 'EÈÉÊËĒĖĘĚ2',
  425: 'TŤȚ',
  438: '345',
  441: 'SŚŞŠ',
  453: 'ZŹŻŽB8',
  458: 'PRÞŔŖŘXŁ',
  476: 'AVÀÁÂÃÄÅĀĂĄ069',
  490: 'YÝŶŸCÇĆĊČKUÙÚÛÜĶŪŬŮŰŲ',
  506: 'GĞĠĢH',
  516: 'NÑŃŅŇDĎ',
  525: 'OÒÓÔÕÖØŌŐÐĐ',
  531: 'Q',
  544: '+',
  581: '&',
  660: 'WŴ',
  693: 'M',
  694: 'Æ',
  768: '@',
};
const WIDTH_OF = new Map(
  Object.entries(WIDTHS).flatMap(([width, letters]) =>
    [...letters].map((letter) => [letter, Number(width)] as const)
  )
);
const UNKNOWN = 560;
/** Letters stand closer than the font has them, and pairs as "VA" closer still. */
const TIGHTER = 27;

/** A name under this width is written again beside itself, so that it can run across a row of pictures. */
const MIN_RUN = 2400;
/** The large name of the footer grows no taller than this width makes it, and then stands at the left. */
const MIN_FOOTER = 2200;

/** The box a name is drawn in: from the top of "Á" to just under the line the letters stand on. */
export const WORD_HEIGHT = 950;
export const WORD_LINE = 938;
/** The space the font has at the left of an upright letter. */
export const WORD_LEFT = -50;

export interface Wordmark {
  text: string;
  /** How wide the name is drawn. It is set on the text, so that it fits in any typeface. */
  length: number;
  /** The width of the box around it. */
  width: number;
}

const lengthOf = (text: string): number =>
  [...text].reduce((sum, letter) => sum + (WIDTH_OF.get(letter) ?? UNKNOWN) - TIGHTER, 0);

const drawn = (text: string, atLeast = 0): Wordmark => {
  const length = lengthOf(text);
  return { text, length, width: Math.max(length + WORD_LEFT, atLeast) };
};

const capitals = (name: string | null | undefined): string =>
  plainText(name).replace(/\s+/g, ' ').toLocaleUpperCase('is');

/** The name as the end of the page has it, or `null` without one. */
export function footerWord(name: string | null | undefined): Wordmark | null {
  const text = capitals(name);
  return text === '' ? null : drawn(text, MIN_FOOTER);
}

/** The name as it runs across the pictures that are not there yet. */
export function slotWord(name: string | null | undefined): Wordmark | null {
  const text = capitals(name);
  if (text === '') return null;
  const times = Math.ceil(MIN_RUN / lengthOf(`${text} `));
  return drawn(Array.from({ length: times }, () => text).join(' '));
}
