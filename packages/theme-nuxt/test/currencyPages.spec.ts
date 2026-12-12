import { describe, expect, it } from 'vitest';
import {
  CURRENCY_PAGES_MAX_PAGE_FILES,
  currencyCopyPath,
  currencyPagesFile,
  currencyPagesFit,
  currencySharedCache,
  payloadRoute,
  planCurrencyPages,
  resolveCurrencyPagesMode,
  servedCurrency,
  splitCurrencyCopy,
} from '../src/runtime/currencyPages';

const ISK = { currency: 'ISK', taxInclusivePricing: true, defaultTaxRate: 0.24 };

describe('planCurrencyPages', () => {
  it('plans a copy per offered currency other than the default, in the store order', () => {
    expect(planCurrencyPages({ ...ISK, currencies: ['ISK', 'EUR', 'USD', 'EUR'] })).toEqual({
      defaultCurrency: 'ISK',
      currencies: ['EUR', 'USD'],
    });
  });

  it('builds the unprefixed pages in defaultCurrency when the store names one', () => {
    expect(
      planCurrencyPages({ ...ISK, defaultCurrency: 'EUR', currencies: ['ISK', 'EUR'] })
    ).toEqual({ defaultCurrency: 'EUR', currencies: ['ISK'] });
  });

  it('plans nothing for one currency, no record, or malformed codes', () => {
    expect(planCurrencyPages(ISK)).toBeNull();
    expect(planCurrencyPages({ ...ISK, currencies: ['ISK'] })).toBeNull();
    expect(planCurrencyPages({ ...ISK, currencies: ['eur', 'EURO'] })).toBeNull();
    expect(planCurrencyPages(null)).toBeNull();
    expect(planCurrencyPages(undefined)).toBeNull();
  });
});

describe('copy paths', () => {
  it('puts a copy under the hidden prefix and splits it back', () => {
    expect(currencyCopyPath('EUR', '/products/x/')).toBe('/_c/EUR/products/x/');
    expect(currencyCopyPath('EUR', '/')).toBe('/_c/EUR/');
    expect(splitCurrencyCopy('/_c/EUR/products/x/', ['EUR'])).toEqual({
      currency: 'EUR',
      path: '/products/x/',
    });
  });

  it('reads the home copy with and without its slash, and keeps a query', () => {
    expect(splitCurrencyCopy('/_c/EUR', ['EUR'])).toEqual({ currency: 'EUR', path: '/' });
    expect(splitCurrencyCopy('/_c/EUR/', ['EUR'])).toEqual({ currency: 'EUR', path: '/' });
    expect(splitCurrencyCopy('/_c/EUR?x=1', ['EUR'])).toEqual({ currency: 'EUR', path: '/?x=1' });
  });

  it('is not a copy outside the prefix, for an unplanned currency, or a longer segment', () => {
    expect(splitCurrencyCopy('/products/x/', ['EUR'])).toBeNull();
    expect(splitCurrencyCopy('/_c/USD/x/', ['EUR'])).toBeNull();
    expect(splitCurrencyCopy('/_c/EURO/x/', ['EUR'])).toBeNull();
  });

  it('names payloads as Nuxt does', () => {
    expect(payloadRoute('/')).toBe('/_payload.json');
    expect(payloadRoute('/_c/EUR/products/x/')).toBe('/_c/EUR/products/x/_payload.json');
  });
});

describe('the file budget', () => {
  const plan = { defaultCurrency: 'ISK', currencies: ['EUR', 'USD'] };

  it('fits while HTML and payload, once per currency, stay within the budget', () => {
    expect(currencyPagesFit(CURRENCY_PAGES_MAX_PAGE_FILES / 6, plan)).toBe(true);
    expect(currencyPagesFit(CURRENCY_PAGES_MAX_PAGE_FILES / 6 + 1, plan)).toBe(false);
  });

  it('writes the file the router reads', () => {
    expect(currencyPagesFile(plan)).toEqual({
      version: 1,
      defaultCurrency: 'ISK',
      currencies: ['EUR', 'USD'],
      prefix: '/_c/',
    });
  });
});

describe('currencySharedCache', () => {
  /** Nuxt's shared prerender data: one map of `useAsyncData` keys across every prerendered page. */
  const nuxtCache = () => {
    const items = new Map<string, unknown>();
    return {
      items,
      get: (key: string) => items.get(key),
      set: (key: string, value: unknown) => items.set(key, value),
    };
  };

  it('never hands a copy what a page in another currency read under the same key', () => {
    const cache = nuxtCache();
    cache.set('eldra-page:/products/x', 'ISK read');
    const eur = currencySharedCache(cache, 'EUR');
    expect(eur.get('eldra-page:/products/x')).toBeUndefined();
    eur.set('eldra-page:/products/x', 'EUR read');
    expect(cache.get('eldra-page:/products/x')).toBe('ISK read');
    expect(currencySharedCache(cache, 'USD').get('eldra-page:/products/x')).toBeUndefined();
  });

  it('still shares a read between copies in one currency', () => {
    const cache = nuxtCache();
    currencySharedCache(cache, 'EUR').set('storefront:catalog.category:[null]', 'EUR list');
    expect(currencySharedCache(cache, 'EUR').get('storefront:catalog.category:[null]')).toBe(
      'EUR list'
    );
  });
});

describe('one prerender for every currency (WS-1943)', () => {
  it('builds copies by default, and takes the option over ELDRA_CURRENCY_PAGES', () => {
    expect(resolveCurrencyPagesMode(undefined, undefined)).toBe('copies');
    expect(resolveCurrencyPagesMode(true, 'router')).toBe('copies');
    expect(resolveCurrencyPagesMode(false, 'copies')).toBe('off');
    expect(resolveCurrencyPagesMode('router', 'off')).toBe('router');
    expect(resolveCurrencyPagesMode(undefined, 'router')).toBe('router');
    expect(resolveCurrencyPagesMode(undefined, ' Off ')).toBe('off');
    expect(resolveCurrencyPagesMode(undefined, 'copies')).toBe('copies');
    expect(resolveCurrencyPagesMode(undefined, 'something')).toBe('copies');
  });

  it('writes a manifest with no copies for the router to write every currency', () => {
    expect(
      currencyPagesFile({ defaultCurrency: 'ISK', currencies: ['EUR', 'USD'] }, { copies: false })
    ).toEqual({
      version: 1,
      defaultCurrency: 'ISK',
      currencies: ['EUR', 'USD'],
      prefix: '/_c/',
      copies: false,
    });
  });

  it('starts the app in the currency the router wrote the page in, when the store sells in it', () => {
    const offered = ['ISK', 'EUR', 'USD'];
    expect(servedCurrency('EUR', offered)).toBe('EUR');
    expect(servedCurrency('GBP', offered)).toBeNull();
    expect(servedCurrency('eur', offered)).toBeNull();
    expect(servedCurrency(undefined, offered)).toBeNull();
    expect(servedCurrency({ currency: 'EUR' }, offered)).toBeNull();
  });
});
