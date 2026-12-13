import { afterEach, describe, expect, it } from 'vitest';
import {
  LISTING_QUERY_ATTRIBUTE,
  listingQueryHeadScript,
  listingQueryKeys,
  listingQueryMarkValue,
  takeListingQueryMark,
} from '../listingQuery';

afterEach(() => {
  document.documentElement.removeAttribute(LISTING_QUERY_ATTRIBUTE);
});

describe('listingQueryKeys', () => {
  it('names the keys that ask a listing for a fresh read, sorted and once each', () => {
    expect(listingQueryKeys('?sort=price-asc&columns=4&price=-14090')).toEqual(['price', 'sort']);
    expect(listingQueryKeys('?fabric=linen&fabric=wool&availability=in')).toEqual([
      'availability',
      'fabric',
    ]);
  });

  it('leaves out tracking, the kit’s own non-listing keys, empty values and page 1', () => {
    expect(
      listingQueryKeys(
        '?utm_source=news&utm_campaign=x&gclid=1&fbclid=2&ref=friend&_gl=3&q=mug&token=t' +
          '&columns=4&locale=is&lang=en&currency=EUR&returnTo=%2F&reauth=1&draft=1&render=1' +
          '&siteId=s&sort=&page=1'
      )
    ).toEqual([]);
    expect(listingQueryKeys('')).toEqual([]);
  });

  it('keeps a later page', () => {
    expect(listingQueryKeys('?page=3')).toEqual(['page']);
  });
});

describe('listingQueryMarkValue', () => {
  it('encodes each key and joins them with a space', () => {
    expect(listingQueryMarkValue('?sort=x&my%20key=1')).toBe('my%20key sort');
  });

  it('is null when nothing asks for a read', () => {
    expect(listingQueryMarkValue('?utm_source=x&columns=3')).toBeNull();
  });
});

/** Runs the head script the way a browser would: on its own, with nothing from this module in scope. */
function runHeadScript(search: string): void {
  // eslint-disable-next-line @typescript-eslint/no-implied-eval -- the point is to prove the inlined source stands alone
  new Function('location', 'document', listingQueryHeadScript())({ search }, document);
}

describe('listingQueryHeadScript', () => {
  it('marks the page with the same value the module computes', () => {
    for (const search of ['?sort=price-asc&price=-14090', '?page=2&fabric=linen', '?a%20b=1']) {
      document.documentElement.removeAttribute(LISTING_QUERY_ATTRIBUTE);
      runHeadScript(search);
      expect(document.documentElement.getAttribute(LISTING_QUERY_ATTRIBUTE)).toBe(
        listingQueryMarkValue(search)
      );
    }
  });

  it('leaves a page without a listing query unmarked', () => {
    runHeadScript('?utm_source=x&columns=4');
    expect(document.documentElement.hasAttribute(LISTING_QUERY_ATTRIBUTE)).toBe(false);
  });

  it('never throws, whatever the page gives it', () => {
    expect(() =>
      // eslint-disable-next-line @typescript-eslint/no-implied-eval -- as above
      new Function('location', listingQueryHeadScript())(undefined)
    ).not.toThrow();
  });

  it('carries no script tags of its own', () => {
    expect(listingQueryHeadScript()).not.toMatch(/<\/?script/i);
  });
});

describe('takeListingQueryMark', () => {
  it('returns the decoded keys and removes the mark after the current pass', async () => {
    document.documentElement.setAttribute(LISTING_QUERY_ATTRIBUTE, 'my%20key sort');
    expect(takeListingQueryMark()).toEqual(['my key', 'sort']);
    // A second listing mounted in the same pass still sees it.
    expect(takeListingQueryMark()).toEqual(['my key', 'sort']);
    await Promise.resolve();
    expect(document.documentElement.hasAttribute(LISTING_QUERY_ATTRIBUTE)).toBe(false);
    expect(takeListingQueryMark()).toBeNull();
  });

  it('is null on an unmarked page and without a document', () => {
    expect(takeListingQueryMark()).toBeNull();
    expect(takeListingQueryMark({} as Document)).toBeNull();
  });
});
