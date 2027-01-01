import { describe, expect, it } from 'vitest';
import type { StorefrontSearchProduct } from '../app/storefront/types';
import { byPrice } from '../app/utils/searchResults';

const product = (handle: string, price: StorefrontSearchProduct['price']) =>
  ({ handle, price }) as StorefrontSearchProduct;
const PRODUCTS = [
  product('none', null),
  product('abroad', { amount: 1, soldInCurrency: false }),
  product('dear', { amount: 900 }),
  product('cheap', { amount: 100 }),
];

describe('what a search found', () => {
  it('has the products without a price last, whichever way the prices go', () => {
    const order = (way: 'low' | 'high') => byPrice(PRODUCTS, way).map(({ handle }) => handle);
    expect(order('low')).toEqual(['cheap', 'dear', 'none', 'abroad']);
    expect(order('high')).toEqual(['dear', 'cheap', 'none', 'abroad']);
  });
});
