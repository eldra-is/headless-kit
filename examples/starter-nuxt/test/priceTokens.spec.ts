// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { decodeStega, encodeStega } from '@eldrajs/theme-core/stega';
import { computed, ref } from 'vue';
import { priceNodeResolver, resolveBlockTokens } from '../app/composables/usePriceTokens';
import { formatMoney } from '../app/storefront/money';
import AnnouncementBar from '../blocks/announcement-bar/Block.vue';
import Faq from '../blocks/faq/Block.vue';
import PricingTable from '../blocks/pricing-table/Block.vue';
import Navigation from '../blocks/navigation/Block.vue';
import announcementMock from '../blocks/announcement-bar/mock.json';
import faqMock from '../blocks/faq/preview.json';
import pricingMock from '../blocks/pricing-table/mock.json';
import { mountOptions } from './support/mountBlock';
import { STOREFRONT_KEY, type StorefrontSource } from '../app/storefront/types';

/**
 * Price tokens (WS-1474, WS-1473) resolve in one place, `useBlockData`, for every block: these specs
 * mount real blocks whose seeds carry tokens and read what a shopper sees.
 */

const ISK = {
  currency: 'ISK',
  taxInclusivePricing: true,
  defaultTaxRate: 0.24,
};
const EUR = {
  currency: 'EUR',
  taxInclusivePricing: true,
  defaultTaxRate: 0.21,
};

describe('price tokens in block data', () => {
  it("writes a store setting in the shopper's currency, from the store's own amounts", async () => {
    const wrapper = mount(
      AnnouncementBar,
      mountOptions({ entry: { id: 'a1', data: { ...announcementMock } } })
    );
    await flushPromises();
    expect(wrapper.text()).toContain('Free shipping on orders over $80.00');
    expect(wrapper.text()).not.toContain('⟦');
  });

  it('follows the store currency and the regional format, never converting', async () => {
    const wrapper = mount(
      AnnouncementBar,
      mountOptions(
        { entry: { id: 'a1', data: { ...announcementMock } } },
        {
          commerce: ISK,
          region: {
            countryCode: 'IS',
            formatLocale: 'is-IS',
            timeZone: 'Atlantic/Reykjavik',
          },
        }
      )
    );
    await flushPromises();
    expect(wrapper.text()).toContain(
      `Free shipping on orders over ${formatMoney(15000, 'ISK', 'is-IS')}`
    );
    expect(formatMoney(15000, 'ISK', 'is-IS')).toMatch(/^15\.000\skr\.$/);
  });

  it('drops a header info item whose only sentence names a missing amount, icon and all', async () => {
    const data = {
      infoItems: [
        {
          text: encodeStega('Free delivery over ⟦store freeShippingThreshold⟧', {
            entryId: 'n1',
            fieldPath: 'infoItems.0.text',
            locale: 'en-US',
          }),
          icon: 'truck',
          placement: 'start',
        },
        { text: '30-day returns', icon: 'arrow-back-up', placement: 'start' },
      ],
    };
    // The preview carries the editing payload; a store with no thresholds leaves the item empty.
    const wrapper = mount(
      Navigation,
      mountOptions({ entry: { id: 'n1', data } }, { storeAmounts: null })
    );
    await flushPromises();
    const strip = wrapper.get('[aria-label="Store information"]');
    expect(strip.findAll('li')).toHaveLength(1);
    expect(strip.text()).toContain('30-day returns');
  });

  it("follows the shopper's chosen currency, not the store's base one", async () => {
    const options = mountOptions(
      { entry: { id: 'a1', data: { ...announcementMock } } },
      {
        commerce: { ...ISK, currencies: ['ISK', 'EUR', 'USD'] },
        region: { countryCode: 'IS', formatLocale: 'is-IS', timeZone: 'Atlantic/Reykjavik' },
      }
    );
    const storefront = options.global.provide[STOREFRONT_KEY] as StorefrontSource;
    storefront.currency.started.value = true;
    const wrapper = mount(AnnouncementBar, options);
    await flushPromises();
    expect(wrapper.text()).toContain(formatMoney(15000, 'ISK', 'is-IS'));
    // The shopper picks euros: the store's own euro threshold (€75), never 15.000 kr. converted.
    storefront.currency.choose('EUR');
    await vi.waitFor(() => expect(storefront.currency.active.value).toBe('EUR'));
    await flushPromises();
    expect(wrapper.text()).toContain(formatMoney(75, 'EUR', 'is-IS'));
    expect(wrapper.text()).not.toContain('kr.');
  });

  it('leaves the sentence out when the store has no amount for the currency', async () => {
    const wrapper = mount(
      AnnouncementBar,
      mountOptions({ entry: { id: 'a1', data: { ...announcementMock } } }, { storeAmounts: null })
    );
    await flushPromises();
    expect(wrapper.text()).not.toContain('Free shipping');
    expect(wrapper.text()).not.toContain('⟦');
  });

  it('writes each plan price from its own amount in that currency', async () => {
    const wrapper = mount(
      PricingTable,
      mountOptions({ entry: { id: 'p1', data: { ...pricingMock } } }, { commerce: EUR })
    );
    await flushPromises();
    const text = wrapper.text();
    // EUR=3500 on the monthly plan: the merchant's euro amount, not $38 converted.
    expect(text).toContain(formatMoney(35, 'EUR', 'en-US'));
    expect(text).toContain(`${formatMoney(32, 'EUR', 'en-US')} a box, billed each season.`);
    expect(text).not.toContain('⟦');
  });

  it("writes a rich-text price node, and drops only its paragraph when it can't be", async () => {
    const answer = (faqMock.items as { answer?: unknown }[]).find((item) =>
      JSON.stringify(item.answer).includes('"price"')
    );
    expect(answer).toBeDefined();
    const data = { ...faqMock, items: [answer] };
    const usd = mount(Faq, mountOptions({ entry: { id: 'f1', data } }));
    await flushPromises();
    expect(usd.text()).toContain('Add a handwritten card at checkout for $4.00, and');

    const sek = mount(
      Faq,
      mountOptions(
        { entry: { id: 'f1', data } },
        {
          commerce: {
            currency: 'SEK',
            taxInclusivePricing: true,
            defaultTaxRate: 0.25,
          },
        }
      )
    );
    await flushPromises();
    // The paragraph stays in the tree (the builder's rich-text positions count it) but is hidden.
    const paragraph = sek.findAll('p').find((p) => p.text().includes('handwritten card'));
    expect(paragraph?.attributes('hidden')).toBeDefined();
    expect(sek.text()).not.toContain('⟦');
    expect(
      usd
        .findAll('p')
        .find((p) => p.text().includes('handwritten card'))
        ?.attributes('hidden')
    ).toBeUndefined();
  });
});

describe('resolveBlockTokens', () => {
  const options = {
    currency: 'USD',
    locale: 'en-US',
    storeAmounts: null,
    format: formatMoney,
  };

  it('returns the very same data when nothing holds a token', () => {
    const data = {
      title: 'Hello',
      items: [{ text: 'a' }],
      doc: { type: 'doc', content: [] },
    };
    expect(resolveBlockTokens(data, options)).toBe(data);
  });

  it('resolves at any depth and copies only the path that changed', () => {
    const untouched = { text: 'plain' };
    const data = {
      items: [untouched, { text: 'Card ⟦price#card USD=400⟧.' }],
    };
    const out = resolveBlockTokens(data, options);
    expect(out.items[1]).toEqual({ text: 'Card $4.00.' });
    expect(out.items[0]).toBe(untouched);
    expect(data.items[1]!.text).toBe('Card ⟦price#card USD=400⟧.');
  });

  it('gives the builder the stored text to edit on the canvas, each price as a chip', () => {
    const meta = { entryId: 'e1', fieldPath: 'message', locale: 'en-US' };
    const out = resolveBlockTokens(encodeStega('Card ⟦price#card USD=400⟧.', meta), options);
    // The page shows the written price; the payload carries the stored text the canvas edits.
    expect(decodeStega(out)).toEqual({
      cleaned: 'Card $4.00.',
      meta: {
        ...meta,
        parts: ['Card ', { token: '⟦price#card USD=400⟧', label: '$4.00' }, '.'],
      },
    });
    // A price with no amount in the shopper's currency is a chip the operator can still fix.
    const missing = resolveBlockTokens(
      encodeStega('Hi. Card ⟦price#card EUR=400⟧.', meta),
      options
    );
    expect(decodeStega(missing).meta?.parts).toEqual([
      'Hi. Card ',
      { token: '⟦price#card EUR=400⟧', label: 'No USD price', missing: true },
      '.',
    ]);
    // Every sentence left out: empty, with no payload, so a block's own `trim() === ''` sees it.
    expect(
      resolveBlockTokens(
        encodeStega('Free delivery over ⟦store freeShippingThreshold⟧', meta),
        options
      )
    ).toBe('');
    // A field without a token keeps its payload exactly as Studio sent it.
    const plain = encodeStega('Hello', meta);
    expect(resolveBlockTokens(plain, options)).toBe(plain);
  });
});

describe('price opt-outs (allowPrices: false)', () => {
  interface FieldDef {
    fieldId: string;
    type: string;
    allowPrices?: boolean;
    metadata?: { item?: FieldDef; fields?: FieldDef[] };
  }
  const definitions = import.meta.glob<{ default: { apiId: string; fields: FieldDef[] } }>(
    '../blocks/*/block.json',
    { eager: true }
  );
  const seeds = import.meta.glob<{ default: Record<string, unknown> }>(
    ['../blocks/*/mock.json', '../blocks/*/preview.json'],
    { eager: true }
  );
  const pages = import.meta.glob<{
    default: { blocks: { apiId: string; data: Record<string, unknown> }[] };
  }>('../pages/*.page.json', { eager: true });

  /** A field's own children: a list's item (or the item composite's fields), a composite's fields. */
  const childrenOf = (field: FieldDef): FieldDef[] => {
    const item = field.metadata?.item;
    if (item !== undefined)
      return item.type === 'composite' ? (item.metadata?.fields ?? []) : [item];
    return field.metadata?.fields ?? [];
  };
  const isUrlLike = (id: string): boolean => id === 'href' || /(Href|Url)$/.test(id);

  it('opts out every URL field: a written price there would break the link', () => {
    const missing: string[] = [];
    const walk = (fields: FieldDef[], at: string): void => {
      for (const field of fields) {
        const where = `${at}.${field.fieldId}`;
        if ((field.type === 'string' || field.type === 'text') && isUrlLike(field.fieldId)) {
          if (field.allowPrices !== false) missing.push(where);
        }
        walk(childrenOf(field), where);
      }
    };
    for (const d of Object.values(definitions)) walk(d.default.fields, d.default.apiId);
    expect(missing).toEqual([]);
  });

  it('never seeds a price into a field that opted out, which Core would refuse', () => {
    const found: string[] = [];
    const walk = (value: unknown, field: FieldDef | null, at: string): void => {
      if (typeof value === 'string') {
        if (value.includes('⟦') && field?.allowPrices === false) found.push(at);
        return;
      }
      if (Array.isArray(value)) {
        value.forEach((v, i) => walk(v, field, `${at}.${i}`));
        return;
      }
      if (value === null || typeof value !== 'object' || field?.type === 'rich-text') return;
      for (const [key, v] of Object.entries(value)) {
        const children = field === null ? [] : childrenOf(field);
        walk(v, children.find((f) => f.fieldId === key) ?? null, `${at}.${key}`);
      }
    };
    const check = (apiId: string, data: Record<string, unknown>, where: string): void => {
      const fields = Object.values(definitions).find((d) => d.default.apiId === apiId)!.default
        .fields;
      for (const [key, value] of Object.entries(data)) {
        walk(value, fields.find((f) => f.fieldId === key) ?? null, `${where}:${key}`);
      }
    };
    for (const [path, seed] of Object.entries(seeds))
      check(path.split('/')[2]!, seed.default, path);
    for (const [path, page] of Object.entries(pages)) {
      for (const block of page.default.blocks) check(block.apiId, block.data, path);
    }
    expect(found).toEqual([]);
  });
});

describe('a sentence in every currency (WS-1943)', () => {
  it('lists each sentence as the page writes it and as every other offered currency would', () => {
    const added: Array<{ text: string; by: Record<string, string> }> = [];
    const options = {
      currency: 'ISK',
      locale: 'en-US',
      storeAmounts: { freeShippingThreshold: { ISK: 15000, EUR: 10000 } },
      format: formatMoney,
    };
    const out = resolveBlockTokens(
      {
        title: 'Free shipping over ⟦store freeShippingThreshold⟧. Thanks!',
        items: [{ text: 'No price here' }],
      },
      options,
      { currencies: ['ISK', 'EUR', 'USD'], add: (sentence) => added.push(sentence) }
    );
    expect(out.title).toBe(`Free shipping over ${formatMoney(15000, 'ISK', 'en-US')}. Thanks!`);
    expect(added).toEqual([
      {
        text: out.title,
        by: {
          EUR: `Free shipping over ${formatMoney(100, 'EUR', 'en-US')}. Thanks!`,
          // No threshold in USD: the sentence is left out, as the page would leave it out.
          USD: 'Thanks!',
        },
      },
    ]);
  });

  it('lists nothing in a preview, whose text carries its stega payload', () => {
    const added: unknown[] = [];
    resolveBlockTokens(
      encodeStega('Over ⟦store freeShippingThreshold⟧', {
        entryId: 'n1',
        fieldPath: 'title',
        locale: 'en-US',
      }),
      { currency: 'ISK', locale: 'en-US', storeAmounts: null, format: formatMoney },
      { currencies: ['ISK', 'EUR'], add: (sentence) => added.push(sentence) }
    );
    expect(added).toEqual([]);
  });
});

describe('a rich-text price in every currency (WS-1943)', () => {
  const options = computed(() => ({
    currency: 'ISK',
    locale: 'en-US',
    storeAmounts: { freeShippingThreshold: { ISK: 15000, EUR: 10000 } },
    format: formatMoney,
  }));

  it('writes the price on a span holding its text in every offered currency, formatted alike', () => {
    const resolve = priceNodeResolver(options, ref(['ISK', 'EUR', 'USD']));
    const written = resolve({ id: 'card', amounts: { ISK: 600, EUR: 400 } });
    expect(written).toEqual({
      text: formatMoney(600, 'ISK', 'en-US'),
      attrs: {
        // No amount in USD: left out, and the router hides the span.
        'data-eldra-by-currency': JSON.stringify({
          EUR: formatMoney(4, 'EUR', 'en-US'),
          ISK: formatMoney(600, 'ISK', 'en-US'),
        }),
      },
    });
    // A store setting reads its amounts per currency the same way.
    expect(resolve({ setting: 'freeShippingThreshold' })).toMatchObject({
      text: formatMoney(15000, 'ISK', 'en-US'),
    });
  });

  it("writes a price the page's currency has none of hidden and empty, and none at all as before", () => {
    const resolve = priceNodeResolver(options, ref(['ISK', 'EUR']));
    expect(resolve({ id: 'card', amounts: { EUR: 400 } })).toEqual({
      text: '',
      attrs: {
        'data-eldra-by-currency': JSON.stringify({ EUR: formatMoney(4, 'EUR', 'en-US') }),
        hidden: '',
      },
    });
    expect(resolve({ id: 'card', amounts: { USD: 400 } })).toBeNull();
    // One currency offered: the text alone, as before.
    expect(priceNodeResolver(options, ref(['ISK']))({ id: 'card', amounts: { ISK: 600 } })).toBe(
      formatMoney(600, 'ISK', 'en-US')
    );
  });

  it('marks the price in a block, and leaves its paragraph to the stylesheet', async () => {
    const answer = (faqMock.items as { answer?: unknown }[]).find((item) =>
      JSON.stringify(item.answer).includes('"price"')
    );
    const data = { ...faqMock, items: [answer] };
    const wrapper = mount(
      Faq,
      mountOptions(
        { entry: { id: 'f1', data } },
        {
          commerce: {
            currency: 'USD',
            taxInclusivePricing: true,
            defaultTaxRate: 0,
            currencies: ['USD', 'EUR', 'SEK'],
            defaultCurrency: 'USD',
          },
        }
      )
    );
    await flushPromises();
    const price = wrapper.get('[data-eldra-node="price"]');
    expect(price.text()).toBe(formatMoney(4, 'USD', 'en-US'));
    expect(JSON.parse(price.attributes('data-eldra-by-currency')!)).toEqual({
      EUR: formatMoney(4, 'EUR', 'en-US'),
      USD: formatMoney(4, 'USD', 'en-US'),
    });
    const paragraph = wrapper.findAll('p').find((p) => p.text().includes('handwritten card'));
    expect(paragraph?.attributes('hidden')).toBeUndefined();
  });
});
