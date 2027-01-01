import { expect, it } from 'vitest';
import { productSlugOf } from '../app/utils/productSlug';

it.each([
  ['/products/snow-shovel', 'snow-shovel'],
  ['/is-IS/products/sk%C3%B3fla/', 'skófla'],
  ['/products/100%', null],
  ['/categories/tools', null],
])('reads the product of %s', (href, slug) => {
  expect(productSlugOf({ href, label: '', newTab: false })).toBe(slug);
});
