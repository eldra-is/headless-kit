import { describe, expect, it } from 'vitest';
import {
  CURRENCY_PAGES_MAX_PAGE_FILES,
  currencyCopyPath,
  currencyPagesFile,
  currencyPagesFit,
  payloadRoute,
  planCurrencyPages,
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
