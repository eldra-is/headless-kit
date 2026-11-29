import { describe, expect, it } from 'vitest';
import { formatMinorAmount } from '../format/number';
import {
  collectLiveIds,
  formatLiveMoney,
  liveMarker,
  liveMoneyAttributes,
  liveStateAttributes,
  parseLiveMarker,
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
