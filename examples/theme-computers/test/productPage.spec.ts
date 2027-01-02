import { describe, expect, it } from 'vitest';
import product from '../pages/product.page.json';
import { starterTemplates } from '../app/templates';

describe('the page of a product', () => {
  it('has the comparison bar under the product, on a new site too', () => {
    const seed = starterTemplates().find(({ routePattern }) => routePattern === '/products/:slug')!;
    for (const blocks of [product.blocks, seed.blocks]) {
      const ids = blocks.map((block) => ('apiId' in block ? block.apiId : ''));
      expect(ids[ids.indexOf('product-detail') + 1]).toBe('compare-bar');
    }
  });
});
