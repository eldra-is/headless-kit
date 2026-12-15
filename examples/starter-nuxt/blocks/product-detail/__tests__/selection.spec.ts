import { describe, expect, it } from 'vitest';
import {
  findVariant,
  otherValueAvailable,
  valueAvailable,
  type SelectableVariant,
} from '../selection';

const NAMES = ['colour', 'size'];

function variant(id: string, colour: string, size: string, buyable: boolean): SelectableVariant {
  return { id, options: { colour, size }, buyable };
}

/** Oat sells in S and M; Moss is sold out in every size; Coal sells in M only. */
const VARIANTS = [
  variant('oat-s', 'oat', 's', true),
  variant('oat-m', 'oat', 'm', true),
  variant('moss-s', 'moss', 's', false),
  variant('moss-m', 'moss', 'm', false),
  variant('coal-s', 'coal', 's', false),
  variant('coal-m', 'coal', 'm', true),
];

describe('findVariant', () => {
  it('finds the variant with exactly the selected values', () => {
    expect(findVariant(VARIANTS, NAMES, { colour: 'coal', size: 'm' })?.id).toBe('coal-m');
  });

  it('finds nothing for a combination no variant has', () => {
    expect(findVariant(VARIANTS, NAMES, { colour: 'coal', size: 'xl' })).toBeUndefined();
  });
});

describe('valueAvailable', () => {
  it('marks the first option by any of its variants, whatever size is selected', () => {
    const selection = { colour: 'oat', size: 's' };
    expect(valueAvailable(VARIANTS, NAMES, 0, 'coal', selection)).toBe(true);
    expect(valueAvailable(VARIANTS, NAMES, 0, 'moss', selection)).toBe(false);
  });

  it('crosses out every size of a colour that is sold out in all of them', () => {
    const selection = { colour: 'moss', size: 's' };
    expect(valueAvailable(VARIANTS, NAMES, 1, 's', selection)).toBe(false);
    expect(valueAvailable(VARIANTS, NAMES, 1, 'm', selection)).toBe(false);
  });

  it('marks a size by the selected colour, not by any colour', () => {
    const selection = { colour: 'coal', size: 'm' };
    expect(valueAvailable(VARIANTS, NAMES, 1, 's', selection)).toBe(false);
    expect(valueAvailable(VARIANTS, NAMES, 1, 'm', selection)).toBe(true);
  });
});

describe('otherValueAvailable', () => {
  it('is true when another size of the selected colour can be bought', () => {
    expect(otherValueAvailable(VARIANTS, NAMES, { colour: 'coal', size: 's' })).toBe(true);
  });

  it('is false when no other size of the selected colour can be bought', () => {
    expect(otherValueAvailable(VARIANTS, NAMES, { colour: 'moss', size: 's' })).toBe(false);
  });

  it('is false for a product with no options', () => {
    expect(otherValueAvailable([], [], {})).toBe(false);
  });
});
