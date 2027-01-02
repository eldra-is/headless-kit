import { expect, it } from 'vitest';
import type { StorefrontProduct } from '../app/storefront/types';
import { openingVersion, picturesFor, sizeOption, versionsOf } from '../app/utils/versions';

const image = (src: string) => ({ src, alt: '' });
const product = {
  images: [image('a'), image('b'), image('label')],
  optionImages: [
    { option: 'Colour', value: 'rust', images: [image('a')] },
    { option: 'Colour', value: 'grey', images: [image('b')] },
  ],
  options: [
    {
      name: 'Colour',
      label: 'Colour',
      type: 'swatches',
      values: [{ value: 'rust' }, { value: 'grey' }],
    },
    { name: 'Size', label: 'Size', type: 'pills', values: [{ value: 'S' }, { value: 'M' }] },
  ],
  variants: [
    { id: '1', options: { Colour: 'rust', Size: 'S' }, buyable: false },
    { id: '2', options: { Colour: 'rust', Size: 'M' }, buyable: true },
    { id: '3', options: { Colour: 'grey', Size: 'S' }, buyable: true, soldInCurrency: false },
  ],
} as unknown as StorefrontProduct;

it('shows the pictures of the chosen colour, then those of no colour', () => {
  expect(picturesFor(product, { Colour: 'grey' }).map(({ src }) => src)).toEqual(['b', 'label']);
  expect(picturesFor(product, {})).toEqual(product.images);
});

it('opens on the first version that can be bought, in the currency of the visitor', () => {
  expect(versionsOf(product).map(({ id }) => id)).toEqual(['1', '2']);
  expect(openingVersion(versionsOf(product))?.id).toBe('2');
});

it('asks for the size, never for the colour', () => {
  expect(sizeOption(product)?.name).toBe('Size');
  expect(sizeOption({ ...product, options: product.options.slice(0, 1) })).toBeUndefined();
});
