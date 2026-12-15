import { describe, expect, it } from 'vitest';
import { formatMinorAmount } from '../format/number';
import {
  collectLiveIds,
  currencySentencesJson,
  currencyTextAttributes,
  formatLiveMoney,
  liveBelowListAttributes,
  liveBelowListPercent,
  liveBelowListPercentAttributes,
  liveCustomerPrice,
  liveCustomerPriceAttributes,
  liveMarker,
  liveMoneyAttributes,
  liveOnSale,
  livePercentOff,
  livePercentOffAttributes,
  liveSaleAttributes,
  liveSaving,
  liveSoldAttributes,
  liveSoldHidden,
  liveStateAttributes,
  parseCurrencySentences,
  parseCurrencyTexts,
  parseLiveMarker,
  parseLiveSaleMarker,
  parseLiveSoldMarker,
  percentOffText,
} from '../live';

describe('formatMinorAmount', () => {
  it.each([
    [4800, 'ISK', 'is-IS', false, '4.800 kr.'],
    [4800, 'ISK', 'en-US', false, 'ISK 4,800'],
    [4800, 'ISK', 'en-US', true, 'kr 4,800'],
    [4800, 'USD', 'en-US', false, '$48.00'],
    [4850, 'EUR', 'en-US', false, '€48.50'],
    [4800, 'USD', 'is-IS', true, '48,00 $'],
  ])('%i %s under %s (narrow %s) is %j', (minor, currency, locale, narrowSymbol, text) => {
    expect(formatMinorAmount(minor, { currency, locale, narrowSymbol })).toBe(text);
  });

  it('writes a plain decimal at two digits with no currency, and appends a rejected code', () => {
    expect(formatMinorAmount(123456, { locale: 'en-US' })).toBe('1,234.56');
    expect(formatMinorAmount(123456, { locale: 'en-US', currency: '' })).toBe('1,234.56');
    expect(formatMinorAmount(123456, { locale: 'en-US', currency: 'XYZ1' })).toBe('1,234.56 XYZ1');
  });
});

describe('live markers', () => {
  it('writes and reads back the grammar', () => {
    expect(liveMarker('variant', 'v_1', 'price')).toBe('variant:v_1:price');
    expect(parseLiveMarker('product:3fa85f64-5717-4562-b3fc-2c963f66afa6:available')).toEqual({
      kind: 'product',
      id: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
      field: 'available',
    });
  });

  it('refuses ids and fields outside the grammar', () => {
    expect(liveMarker('product', 'a:b', 'price')).toBeNull();
    expect(liveMarker('product', 'a"b', 'price')).toBeNull();
    expect(liveMarker('product', '', 'price')).toBeNull();
    expect(parseLiveMarker('product:p1')).toBeNull();
    expect(parseLiveMarker('order:p1:price')).toBeNull();
    expect(parseLiveMarker('product:p1:title')).toBeNull();
    expect(
      liveMoneyAttributes({ kind: 'product', id: 'a b', field: 'price', minor: 1, locale: 'en-US' })
    ).toEqual({});
  });

  it('carries the baked amount, currency and locale on a money value', () => {
    expect(
      liveMoneyAttributes({
        kind: 'variant',
        id: 'v1',
        field: 'compareAt',
        minor: 4800,
        currency: 'USD',
        locale: 'en-US',
        narrowSymbol: true,
      })
    ).toEqual({
      'data-eldra-live': 'variant:v1:compareAt',
      'data-eldra-minor': '4800',
      'data-eldra-currency': 'USD',
      'data-eldra-locale': 'en-US',
      'data-eldra-narrow': '',
    });
  });

  it('carries the baked state on a state value', () => {
    expect(
      liveStateAttributes({ kind: 'product', id: 'p1', field: 'available', state: false })
    ).toEqual({
      'data-eldra-live': 'product:p1:available',
      'data-eldra-state': 'false',
    });
    expect(
      liveStateAttributes({ kind: 'variant', id: 'v1', field: 'stock', state: 'low', quantity: 3 })
    ).toEqual({
      'data-eldra-live': 'variant:v1:stock',
      'data-eldra-state': 'low',
      'data-eldra-quantity': '3',
    });
  });

  it('formats a fresh amount from the attributes the build wrote', () => {
    const attrs = liveMoneyAttributes({
      kind: 'product',
      id: 'p1',
      field: 'price',
      minor: 4800,
      currency: 'ISK',
      locale: 'is-IS',
    });
    const read = (name: string) => attrs[name] ?? null;
    expect(formatLiveMoney(read, 3900)).toBe('3.900 kr.');
    const state = liveStateAttributes({
      kind: 'product',
      id: 'p1',
      field: 'available',
      state: true,
    });
    expect(formatLiveMoney((name) => state[name] ?? null, 1)).toBeNull();
  });

  it('collects every marked id from rendered HTML, once each, sorted', () => {
    const html = `<article data-eldra-live="product:p2:available" data-eldra-state="true">
      <span data-eldra-live="product:p2:minPrice" data-eldra-minor="100">1</span>
      <span data-eldra-live='variant:v9:price'>9</span>
      <span data-eldra-live=variant:v1:stock>x</span>
      <span data-eldra-live="product:p1:price">x</span>
      <span data-eldra-live="nonsense">x</span>
      <span data-eldra-lively="product:p3:price">x</span>
    </article>`;
    expect(collectLiveIds(html)).toEqual({ product: ['p1', 'p2'], variant: ['v1', 'v9'] });
    expect(collectLiveIds('<p>none</p>')).toEqual({ product: [], variant: [] });
  });
});

describe('a page served in another currency (WS-1943)', () => {
  it('formats a fresh amount in the currency the values are in, not the baked one', () => {
    const attrs = liveMoneyAttributes({
      kind: 'product',
      id: 'p1',
      field: 'price',
      minor: 480000,
      currency: 'ISK',
      locale: 'en-US',
    });
    expect(formatLiveMoney((name) => attrs[name] ?? null, 3250, 'EUR')).toBe('€32.50');
  });

  it('marks the saving, a money field the router derives from the price and the compare-at', () => {
    expect(liveMarker('product', 'p1', 'saving')).toBe('product:p1:saving');
    expect(parseLiveMarker('variant:v1:saving')).toEqual({
      kind: 'variant',
      id: 'v1',
      field: 'saving',
    });
    expect(liveSaving({ price: 3000, compareAt: 4000 }, 'price')).toBe(1000);
    expect(liveSaving({ minPrice: 3000, compareAt: 3000 }, 'minPrice')).toBeNull();
    expect(liveSaving({ price: 3000 }, 'price')).toBeNull();
  });

  it('marks a sale part with the price it compares and whether it is on sale', () => {
    expect(
      liveSaleAttributes({ kind: 'product', id: 'p1', field: 'minPrice', onSale: true })
    ).toEqual({
      'data-eldra-sale': 'product:p1:minPrice',
      'data-eldra-on-sale': 'true',
    });
    expect(
      liveSaleAttributes({ kind: 'variant', id: 'v1', field: 'price', onSale: false })
    ).toEqual({
      'data-eldra-sale': 'variant:v1:price',
      'data-eldra-on-sale': 'false',
    });
    expect(
      liveSaleAttributes({ kind: 'product', id: 'a:b', field: 'price', onSale: true })
    ).toEqual({});
    expect(parseLiveSaleMarker('product:p1:minPrice')).toEqual({
      kind: 'product',
      id: 'p1',
      field: 'minPrice',
    });
    expect(parseLiveSaleMarker('product:p1:compareAt')).toBeNull();
  });

  it('is on sale only with a compare-at above the price', () => {
    expect(liveOnSale({ price: 3000, compareAt: 4000 }, 'price')).toBe(true);
    expect(liveOnSale({ price: 3000, compareAt: 3000 }, 'price')).toBe(false);
    expect(liveOnSale({ price: 3000, compareAt: null }, 'price')).toBe(false);
    expect(liveOnSale({ minPrice: 100 }, 'minPrice')).toBe(false);
  });

  it('writes a text per currency, leaving out a currency with none', () => {
    const attrs = currencyTextAttributes({ ISK: 'ISK', EUR: 'EUR', USD: null, GBP: undefined });
    expect(attrs).toEqual({ 'data-eldra-by-currency': '{"EUR":"EUR","ISK":"ISK"}' });
    expect(parseCurrencyTexts(attrs['data-eldra-by-currency']!)).toEqual({
      EUR: 'EUR',
      ISK: 'ISK',
    });
    expect(currencyTextAttributes({})).toEqual({});
    expect(parseCurrencyTexts('{"eur":"x","EUR":1,"USD":"$1"}')).toEqual({ USD: '$1' });
    expect(parseCurrencyTexts('nonsense')).toBeNull();
  });

  it('writes the page’s sentences per currency as inline JSON a script cannot break out of', () => {
    const json = currencySentencesJson([
      { text: 'Free over 15.000 kr.</script>', by: { EUR: 'Free over €100.00', USD: '' } },
      { text: '', by: { EUR: 'never matched' } },
      { text: 'Same', by: { EUR: 'Same' } },
    ]);
    expect(json).not.toContain('</script>');
    expect(parseCurrencySentences(JSON.parse(json ?? 'null'))).toEqual([
      { text: 'Free over 15.000 kr.</script>', by: { EUR: 'Free over €100.00', USD: '' } },
    ]);
    expect(currencySentencesJson([])).toBeNull();
    expect(parseCurrencySentences({ version: 2, sentences: [] })).toBeNull();
  });

  it('rounds a sale to its percentage off, and is null off a sale or at 0', () => {
    expect(livePercentOff({ price: 4800, compareAt: 6000 }, 'price')).toBe(20);
    // A product's `price` falls back to its `minPrice`; a card's `minPrice` does not take `price`.
    expect(livePercentOff({ minPrice: 4800, compareAt: 6000 }, 'price')).toBe(20);
    expect(livePercentOff({ price: 4800, compareAt: 6000 }, 'minPrice')).toBeNull();
    expect(livePercentOff({ price: 6667, compareAt: 10000 }, 'price')).toBe(33);
    expect(livePercentOff({ price: 9999, compareAt: 10000 }, 'price')).toBeNull();
    expect(livePercentOff({ price: 6000, compareAt: 6000 }, 'price')).toBeNull();
    expect(livePercentOff({ price: 6000, compareAt: null }, 'price')).toBeNull();
    expect(percentOffText(20)).toBe('\u221220%');
  });

  it('marks a percentage off with the price it compares', () => {
    expect(livePercentOffAttributes({ kind: 'product', id: 'p1', field: 'minPrice' })).toEqual({
      'data-eldra-percent-off': 'product:p1:minPrice',
    });
    expect(livePercentOffAttributes({ kind: 'product', id: 'a b', field: 'price' })).toEqual({});
  });

  it('marks a part by whether the record is sold in the page’s currency', () => {
    expect(liveSoldAttributes({ kind: 'product', id: 'p1', when: true })).toEqual({
      'data-eldra-sold': 'product:p1:true',
    });
    expect(liveSoldAttributes({ kind: 'variant', id: 'v1', when: false })).toEqual({
      'data-eldra-sold': 'variant:v1:false',
    });
    expect(liveSoldAttributes({ kind: 'product', id: 'a:b', when: true })).toEqual({});
    expect(liveSoldHidden(true, true)).toBe(false);
    expect(liveSoldHidden(true, false)).toBe(true);
    expect(liveSoldHidden(false, false)).toBe(false);
    expect(liveSoldHidden(false, true)).toBe(true);
    expect(parseLiveSoldMarker('product:p1:false')).toEqual({
      kind: 'product',
      id: 'p1',
      when: false,
    });
    expect(parseLiveSoldMarker('product:p1:yes')).toBeNull();
  });

  it('collects the ids a sold or percentage-off part names', () => {
    expect(
      collectLiveIds(
        '<p data-eldra-sold="product:p8:false" hidden></p><span data-eldra-percent-off="product:p9:minPrice">−20%</span>'
      )
    ).toEqual({ product: ['p8', 'p9'], variant: [] });
  });

  it('collects the ids a sale part names', () => {
    expect(
      collectLiveIds('<s data-eldra-sale="product:p7:price" data-eldra-on-sale="false"></s>')
    ).toEqual({
      product: ['p7'],
      variant: [],
    });
  });
});

describe('liveListPath (WS-2046)', () => {
  it('spells a list as the client sends it, less the page, the facets switch and the currency', async () => {
    const { liveListPath, liveListAttributes, LIVE_LIST_ATTRIBUTE } = await import('../live');
    expect(
      liveListPath('/catalog/v1/products/list', {
        page: 2,
        pageSize: 24,
        sort: ['-createdAt'],
        categoryId: ['a', 'b'],
        filter: ['status:eq:ACTIVE'],
        facets: true,
        currency: 'EUR',
        brandId: undefined,
      })
    ).toBe(
      '/catalog/v1/products/list?sort=-createdAt&categoryId=a&categoryId=b&filter=status%3Aeq%3AACTIVE'
    );
    expect(liveListPath('/catalog/v1/collections/winter/products', { page: 1 })).toBe(
      '/catalog/v1/collections/winter/products'
    );
    expect(liveListPath('/cms/v1/entries', {})).toBeNull();
    expect(liveListPath('/catalog/v1/products/list', { q: 'x'.repeat(3000) })).toBeNull();
    expect(liveListAttributes('/catalog/v1/products/list')).toEqual({
      [LIVE_LIST_ATTRIBUTE]: '/catalog/v1/products/list',
    });
    expect(liveListAttributes(null)).toEqual({});
  });
});

describe('collectLiveIds — listings (WS-2046)', () => {
  it('names each listing a page marks, its entities decoded, sorted and without repeats', () => {
    const html =
      '<section data-eldra-live-list="/catalog/v1/products/list?categoryId=a&amp;categoryId=b">' +
      '<span data-eldra-live="product:p1:minPrice" data-eldra-minor="100">1</span></section>' +
      "<section data-eldra-live-list='/catalog/v1/collections/winter/products'></section>" +
      '<section data-eldra-live-list="/catalog/v1/products/list?categoryId=a&amp;categoryId=b"></section>' +
      '<section data-eldra-live-list="/cms/v1/entries"></section>';
    expect(collectLiveIds(html)).toEqual({
      product: ['p1'],
      variant: [],
      list: [
        '/catalog/v1/collections/winter/products',
        '/catalog/v1/products/list?categoryId=a&categoryId=b',
      ],
    });
  });
});

describe("a signed-in customer's price in the served page (WS-2095)", () => {
  const id = '31ac6c7f-b217-4dfb-80af-588a6ef3ae3a';

  it('is a customer price only when the list price is above the price it compares', () => {
    expect(liveCustomerPrice({ price: 6950, listPrice: 13900 }, 'price')).toBe(true);
    expect(liveCustomerPrice({ minPrice: 6950, listPrice: 13900 }, 'minPrice')).toBe(true);
    expect(liveCustomerPrice({ price: 6950, listPrice: 6950 }, 'price')).toBe(false);
    expect(liveCustomerPrice({ price: 6950 }, 'price')).toBe(false);
    expect(liveCustomerPrice({ price: 6950, listPrice: null }, 'price')).toBe(false);
  });

  it('rounds the percentage below list down and leaves out less than 1%', () => {
    expect(liveBelowListPercent({ price: 6950, listPrice: 13900 }, 'price')).toBe(50);
    expect(liveBelowListPercent({ price: 2001, listPrice: 3000 }, 'price')).toBe(33);
    expect(liveBelowListPercent({ price: 9950, listPrice: 10000 }, 'price')).toBeNull();
    expect(liveBelowListPercent({ price: 6950 }, 'price')).toBeNull();
  });

  it('marks the parts, and nothing for an id outside the grammar', () => {
    expect(liveCustomerPriceAttributes({ kind: 'product', id, field: 'price', on: false })).toEqual(
      {
        'data-eldra-customer-price': `product:${id}:price`,
        'data-eldra-on-customer-price': 'false',
      }
    );
    expect(liveBelowListAttributes({ kind: 'variant', id, field: 'price', on: true })).toEqual({
      'data-eldra-below-list': `variant:${id}:price`,
      'data-eldra-on-customer-price': 'true',
    });
    expect(liveBelowListPercentAttributes({ kind: 'product', id, field: 'minPrice' })).toEqual({
      'data-eldra-below-list-percent': `product:${id}:minPrice`,
    });
    expect(
      liveCustomerPriceAttributes({ kind: 'product', id: 'a:b', field: 'price', on: true })
    ).toEqual({});
  });

  it('takes the list price as a money field', () => {
    expect(parseLiveMarker(`product:${id}:listPrice`)).toEqual({
      kind: 'product',
      id,
      field: 'listPrice',
    });
  });

  it('collects the ids the customer-price parts name', () => {
    const html = `<span data-eldra-customer-price="product:${id}:price" data-eldra-on-customer-price="false">Your price</span>`;
    expect(collectLiveIds(html).product).toEqual([id]);
  });
});
