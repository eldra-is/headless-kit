import { expect, it } from 'vitest';
import { footerWord, slotWord, WORD_LEFT } from '../app/utils/wordmark';

const LONG = 'Fataverslun Guðrúnar og Sigríðar á horninu';

it('draws a long name as wide as its letters, so that it always ends at the edge', () => {
  const word = footerWord(LONG)!;
  expect(word.text).toBe(LONG.toLocaleUpperCase('is'));
  expect(word.width - word.length).toBe(WORD_LEFT);
});

it('gives a short name more room than it needs, so that it does not fill a screen', () => {
  const word = footerWord('Ró')!;
  expect(word.width).toBeGreaterThan(word.length * 2);
});

it('repeats a short name in the empty pictures, and a long one never', () => {
  expect(slotWord('Ró')!.text.split(' ').length).toBeGreaterThan(1);
  expect(slotWord(LONG)!.text).toBe(LONG.toLocaleUpperCase('is'));
});

it('knows no letter and still gives it a width, and draws nothing without a name', () => {
  expect(slotWord('店')!.length).toBeGreaterThan(0);
  expect(footerWord('  ')).toBeNull();
  expect(slotWord(undefined)).toBeNull();
});
