import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createLiveIdsCollector, LIVE_IDS_PATH } from '../src/runtime/liveIds';

/** A product page and a collection page as the starter prerenders them, cut down to the markers. */
const PRODUCT_PAGE = `<!DOCTYPE html><html><body>
  <p data-part="root"><span data-part="current"><span data-eldra-ui data-part="currentValue"
    data-eldra-live="product:p1:price" data-eldra-minor="4800" data-eldra-locale="en-US"
    data-eldra-currency="USD">$48.00</span></span></p>
  <span data-eldra-ui data-part="root" data-eldra-live="variant:v1:stock" data-eldra-state="low"
    data-eldra-quantity="2">Only 2 left</span>
  <button data-eldra-live="product:p1:available" data-eldra-state="true">Add to cart ·
    <span data-eldra-live="product:p1:price" data-eldra-minor="4800">$48.00</span></button>
</body></html>`;
const COLLECTION_PAGE = `<article data-eldra-live="product:p3:available" data-eldra-state="false">
  <span data-eldra-live="product:p3:minPrice" data-eldra-minor="100">$1.00</span></article>
  <article data-eldra-live="product:p2:available" data-eldra-state="true"></article>`;

let dir: string | undefined;
afterEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = undefined;
});

describe('live ids', () => {
  it('keeps a page that marks only a listing, with its list (WS-2046)', () => {
    const collector = createLiveIdsCollector();
    collector.add({
      route: '/categories/empty',
      contents:
        '<section data-eldra-live-list="/catalog/v1/products/list?categoryId=c1"></section>',
    });
    expect(collector.toJSON().routes).toEqual({
      '/categories/empty': {
        product: [],
        variant: [],
        list: ['/catalog/v1/products/list?categoryId=c1'],
      },
    });
  });

  it('lists the records each prerendered page marks, and leaves out pages that mark none', () => {
    const collector = createLiveIdsCollector();
    collector.add({
      route: '/products/oat',
      contents: PRODUCT_PAGE,
      contentType: 'text/html;charset=utf-8',
    });
    collector.add({ route: '/collections/all', contents: COLLECTION_PAGE });
    collector.add({ route: '/about', contents: '<p>About</p>', contentType: 'text/html' });
    // A payload names the same ids in data, not in markup a router rewrites.
    collector.add({
      route: '/products/oat/_payload.json',
      contents: '{"x":"data-eldra-live=\\"product:p9:price\\""}',
      contentType: 'application/json',
    });
    collector.add({ route: '/broken', contents: PRODUCT_PAGE, error: new Error('500') });

    expect(collector.toJSON()).toEqual({
      version: 1,
      routes: {
        '/collections/all': { product: ['p2', 'p3'], variant: [] },
        '/products/oat': { product: ['p1'], variant: ['v1'] },
      },
    });
  });

  it('writes .eldra/live-ids.json into the static output, and starts empty after clear', () => {
    dir = mkdtempSync(join(tmpdir(), 'live-ids-'));
    const collector = createLiveIdsCollector();
    collector.add({ route: '/', contents: COLLECTION_PAGE });
    collector.write(dir);
    expect(JSON.parse(readFileSync(join(dir, LIVE_IDS_PATH), 'utf8'))).toEqual({
      version: 1,
      routes: { '/': { product: ['p2', 'p3'], variant: [] } },
    });
    collector.clear();
    expect(collector.toJSON()).toEqual({ version: 1, routes: {} });
  });
});
