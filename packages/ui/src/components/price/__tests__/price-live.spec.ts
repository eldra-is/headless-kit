import { formatMinorAmount } from '@eldrajs/sdk/format';
import { collectLiveIds } from '@eldrajs/sdk/live';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { afterEach, describe, expect, it } from 'vitest';
import { mountWith } from '../../../test/mount';
import { currencyFractionDigits, formatCurrency } from '../../../utils/number-format';
import StockBadge from '../../badge/StockBadge.vue';
import ProductCard from '../../product-card/ProductCard.vue';
import Price from '../Price.vue';

afterEach(() => {
  document.body.innerHTML = '';
});

const CASES = [
  ['ISK', 'is-IS'],
  ['ISK', 'en-US'],
  ['EUR', 'en-US'],
  ['EUR', 'is-IS'],
  ['USD', 'en-US'],
  ['USD', 'is-IS'],
] as const;
const AMOUNTS = [0, 5, 4800, 123456, 99999999];

/** What `Price` wrote before it formatted through `formatMinorAmount` (WS-1525). */
function legacyText(minor: number, currency: string, locale: string, narrow: boolean): string {
  const digits = currencyFractionDigits(currency, locale);
  return formatCurrency(minor / 10 ** digits, locale, currency, narrow, digits, digits);
}

describe('Price — the shared formatter', () => {
  for (const narrowSymbol of [false, true]) {
    it.each(CASES)(
      `%s under %s (narrow ${narrowSymbol}) reads as formatMinorAmount`,
      (currency, locale) => {
        for (const amount of AMOUNTS) {
          const wrapper = mountWith(Price, {
            props: { amount, compareAt: amount + 100, currency, locale, narrowSymbol },
          });
          const shared = formatMinorAmount(amount, { currency, locale, narrowSymbol });
          expect(wrapper.get('[data-part="currentValue"]').text()).toBe(shared);
          expect(wrapper.get('[data-part="compareAtValue"]').text()).toBe(
            formatMinorAmount(amount + 100, { currency, locale, narrowSymbol })
          );
          expect(shared).toBe(legacyText(amount, currency, locale, narrowSymbol));
          wrapper.unmount();
        }
      }
    );
  }

  it('keeps the no-currency and rejected-code fallbacks', () => {
    expect(
      mountWith(Price, { props: { amount: 123456, locale: 'en-US' } })
        .get('[data-part="currentValue"]')
        .text()
    ).toBe('1,234.56');
    expect(
      mountWith(Price, { props: { amount: 123456, locale: 'en-US', currency: 'XYZ1' } })
        .get('[data-part="currentValue"]')
        .text()
    ).toBe('1,234.56 XYZ1');
  });
});

describe('Price — live value markers', () => {
  it('marks nothing without a liveId', () => {
    const wrapper = mountWith(Price, {
      props: { amount: 4800, compareAt: 6000, currency: 'USD', locale: 'en-US' },
    });
    expect(wrapper.html()).not.toContain('data-eldra-live');
    expect(wrapper.html()).not.toContain('data-eldra-minor');
  });

  it('marks the current and compare-at amounts on the elements holding their text', () => {
    const wrapper = mountWith(Price, {
      props: {
        amount: 4800,
        compareAt: 6000,
        currency: 'USD',
        locale: 'en-US',
        liveId: 'v1',
        liveKind: 'variant',
      },
    });
    const current = wrapper.get('[data-part="currentValue"]');
    expect(current.attributes()).toMatchObject({
      'data-eldra-live': 'variant:v1:price',
      'data-eldra-minor': '4800',
      'data-eldra-currency': 'USD',
      'data-eldra-locale': 'en-US',
    });
    expect(current.attributes()).not.toHaveProperty('data-eldra-narrow');
    expect(current.text()).toBe('$48.00');
    const compareAt = wrapper.get('[data-part="compareAtValue"]');
    expect(compareAt.attributes('data-eldra-live')).toBe('variant:v1:compareAt');
    expect(compareAt.attributes('data-eldra-minor')).toBe('6000');
  });

  it('marks a "from" price as minPrice, and says when the sign is narrow', () => {
    const wrapper = mountWith(Price, {
      props: {
        amount: 4800,
        from: true,
        currency: 'ISK',
        locale: 'en-US',
        narrowSymbol: true,
        liveId: 'p1',
      },
    });
    const current = wrapper.get('[data-part="currentValue"]');
    expect(current.attributes('data-eldra-live')).toBe('product:p1:minPrice');
    expect(current.attributes('data-eldra-narrow')).toBe('');
  });

  it("renders a customer's price parts in every state, hidden until a router turns them on (WS-2095)", () => {
    const plain = mountWith(Price, {
      props: { amount: 6950, currency: 'ISK', locale: 'is-IS', liveId: 'p1' },
    });
    const yourPrice = plain.get('[data-part="yourPrice"]');
    expect(yourPrice.attributes()).toMatchObject({
      'data-eldra-customer-price': 'product:p1:price',
      'data-eldra-on-customer-price': 'false',
    });
    expect(yourPrice.classes()).toContain('eldra:data-[eldra-on-customer-price=false]:hidden');
    expect(yourPrice.text()).toBe('Your price');
    expect(plain.get('[data-part="listPrice"]').attributes('data-eldra-on-customer-price')).toBe(
      'false'
    );
    const listValue = plain.get('[data-part="listPriceValue"]');
    expect(listValue.attributes('data-eldra-live')).toBe('product:p1:listPrice');
    expect(listValue.attributes('data-eldra-minor')).toBe('6950');
    const below = plain.get('[data-part="belowList"]');
    expect(below.attributes()).toMatchObject({
      'data-eldra-below-list': 'product:p1:price',
      'data-eldra-on-customer-price': 'false',
    });
    const percent = plain.get('[data-part="belowListPercent"]');
    expect(percent.attributes('data-eldra-below-list-percent')).toBe('product:p1:price');
    expect(below.text()).toBe('0% below list price');

    const member = mountWith(Price, {
      props: { amount: 6950, listPrice: 13900, currency: 'ISK', locale: 'is-IS', liveId: 'p1' },
    });
    expect(member.get('[data-part="yourPrice"]').attributes('data-eldra-on-customer-price')).toBe(
      'true'
    );
    expect(member.get('[data-part="listPriceValue"]').attributes('data-eldra-minor')).toBe('13900');
    expect(member.get('[data-part="belowList"]').attributes('data-eldra-on-customer-price')).toBe(
      'true'
    );
    expect(member.get('[data-part="belowListPercent"]').text()).toBe('50');
    expect(member.get('[data-part="belowList"]').text()).toBe('50% below list price');
  });

  it('leaves the customer parts out of a price with no live id', () => {
    const plain = mountWith(Price, { props: { amount: 6950, currency: 'ISK', locale: 'is-IS' } });
    expect(plain.find('[data-part="yourPrice"]').exists()).toBe(false);
    expect(plain.find('[data-part="belowList"]').exists()).toBe(false);
  });

  it('renders the sale parts in every state, hidden by the sale attribute when not on sale (WS-1943)', () => {
    const plain = mountWith(Price, {
      props: { amount: 4800, from: true, currency: 'ISK', locale: 'en-US', liveId: 'p1' },
    });
    const compareAt = plain.get('[data-part="compareAt"]');
    expect(compareAt.attributes()).toMatchObject({
      'data-eldra-sale': 'product:p1:minPrice',
      'data-eldra-on-sale': 'false',
    });
    expect(compareAt.classes()).toContain('eldra:data-[eldra-on-sale=false]:hidden');
    expect(plain.get('[data-part="compareAtValue"]').attributes('data-eldra-live')).toBe(
      'product:p1:compareAt'
    );
    expect(plain.findAll('[data-part="srText"][data-eldra-sale]')).toHaveLength(2);
    for (const label of plain.findAll('[data-part="srText"][data-eldra-sale]')) {
      expect(label.attributes('data-eldra-on-sale')).toBe('false');
    }
    expect(plain.get('[data-part="current"]').attributes('data-eldra-on-sale')).toBe('false');

    const sale = mountWith(Price, {
      props: { amount: 4800, compareAt: 6000, currency: 'ISK', locale: 'en-US', liveId: 'p1' },
    });
    expect(sale.get('[data-part="compareAt"]').attributes()).toMatchObject({
      'data-eldra-sale': 'product:p1:price',
      'data-eldra-on-sale': 'true',
    });
    expect(sale.get('[data-part="current"]').classes()).toContain(
      'eldra:data-[eldra-on-sale=true]:text-accent'
    );
  });

  it('keeps the sale parts out of a price with no liveId, as before', () => {
    const wrapper = mountWith(Price, { props: { amount: 4800, currency: 'ISK' } });
    expect(wrapper.find('[data-part="compareAt"]').exists()).toBe(false);
    expect(wrapper.html()).not.toContain('data-eldra-sale');
  });

  it('marks nothing for an id outside the grammar', () => {
    const wrapper = mountWith(Price, { props: { amount: 4800, currency: 'USD', liveId: 'a:b' } });
    expect(wrapper.html()).not.toContain('data-eldra-live');
  });
});

describe('StockBadge — live value markers', () => {
  it('marks nothing without a liveId', () => {
    expect(mountWith(StockBadge, { props: { level: 'low', quantity: 3 } }).html()).not.toContain(
      'data-eldra-live'
    );
  });

  it('marks the root with the level and quantity', () => {
    const wrapper = mountWith(StockBadge, {
      props: { level: 'low', quantity: 3, liveId: 'v2', liveKind: 'variant' },
    });
    expect(wrapper.attributes()).toMatchObject({
      'data-eldra-live': 'variant:v2:stock',
      'data-eldra-state': 'low',
      'data-eldra-quantity': '3',
    });
  });
});

describe('ProductCard — live value markers', () => {
  const product = {
    title: 'Oat jumper',
    url: '/products/oat',
    price: { amount: 4800, compareAt: 6000, from: true },
  };

  it('marks nothing without a liveId', () => {
    const wrapper = mountWith(ProductCard, { props: { product, currency: 'USD' } });
    expect(wrapper.html()).not.toContain('data-eldra-live');
  });

  it('marks availability on the root and the price inside', () => {
    const wrapper = mountWith(ProductCard, {
      props: { product: { ...product, liveId: 'p7', available: false }, currency: 'USD' },
    });
    expect(wrapper.get('article').attributes()).toMatchObject({
      'data-eldra-live': 'product:p7:available',
      'data-eldra-state': 'false',
    });
    expect(wrapper.get('[data-part="currentValue"]').attributes('data-eldra-live')).toBe(
      'product:p7:minPrice'
    );
    expect(wrapper.get('[data-part="compareAtValue"]').attributes('data-eldra-live')).toBe(
      'product:p7:compareAt'
    );
  });
});

describe('live value markers — server render', () => {
  it('renders markers a build can collect without a DOM', async () => {
    const html = await renderToString(
      createSSRApp({
        render: () =>
          h('div', [
            h(ProductCard, {
              product: { title: 'Oat', url: '/p/oat', price: { amount: 4800 }, liveId: 'p1' },
              currency: 'USD',
            }),
            h(StockBadge, { level: 'in', liveId: 'v1', liveKind: 'variant' }),
            h(Price, { amount: 100, currency: 'USD' }),
          ]),
      })
    );
    expect(collectLiveIds(html)).toEqual({ product: ['p1'], variant: ['v1'] });
    expect(html).toContain('data-eldra-live="product:p1:price" data-eldra-minor="4800"');
  });
});
