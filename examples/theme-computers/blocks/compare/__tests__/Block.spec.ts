// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { computed, toRaw } from 'vue';
import { encodeStega } from '@eldrajs/theme-core/stega';
import { axe } from '../../../test/support/axe';
import { mountOptions } from '../../../test/support/mountBlock';
import { createDemoStorefront } from '../../../app/storefront/demo';
import { STOREFRONT_KEY, type StorefrontProduct } from '../../../app/storefront/types';
import { createDemoShopReads } from '../../../app/storefront/demoShopReads';
import { SHOP_READS_KEY, type ShopReads } from '../../../app/storefront/shopReads';
import Block from '../Block.vue';

const LAPTOPS = ['skerva-blaer-15', 'skerva-blaer-13', 'norrin-vari-14'];

async function mountCompare(
  handles: string[],
  {
    data = {},
    locale = 'en-US',
    change = (_product: StorefrontProduct) => {},
    reads = createDemoShopReads(),
  }: {
    data?: Record<string, unknown>;
    locale?: string;
    change?: (product: StorefrontProduct) => void;
    reads?: ShopReads;
  } = {}
) {
  const storefront = createDemoStorefront({ filters: { p: [handles.join(',')] } });
  const { product } = storefront.catalog;
  storefront.catalog.product = (handle) => {
    const result = product(handle);
    const data = computed(() => {
      const found = structuredClone(toRaw(result.data.value));
      if (found) change(found);
      return found;
    });
    return { ...result, data };
  };
  const options = mountOptions({ entry: { id: 'compare', data } }, { locale });
  options.global.provide[STOREFRONT_KEY] = storefront;
  options.global.provide[SHOP_READS_KEY] = reads;
  const compare = mount(Block, { ...options, attachTo: document.body });
  await flushPromises();
  await flushPromises();
  return { compare, storefront };
}
type Compare = Awaited<ReturnType<typeof mountCompare>>['compare'];
const rows = (compare: Compare) => compare.findAll('tbody th').map((row) => row.text());
const onPhone = (matches: boolean) =>
  vi.stubGlobal('matchMedia', () => ({ matches, addEventListener() {}, removeEventListener() {} }));

beforeEach(() => {
  localStorage.clear();
  onPhone(false);
});
afterEach(() => vi.unstubAllGlobals());

describe('products side by side', () => {
  it('has no axe violation in either language, on a phone or with nothing to compare', async () => {
    for (const locale of ['en-US', 'is-IS']) {
      for (const handles of [LAPTOPS, []]) {
        for (const isPhone of [false, true]) {
          onPhone(isPhone);
          const { compare } = await mountCompare(handles, { locale });
          expect(await axe(compare.element.parentElement!)).toHaveNoViolations();
          compare.unmount();
        }
      }
    }
  });

  it('shows only what differs when asked, and says how much that is', async () => {
    const { compare } = await mountCompare(LAPTOPS);
    const all = rows(compare);
    expect(all).toContain('Wireless');
    await compare.get('button[role=switch]').trigger('click');
    expect(rows(compare)).not.toContain('Wireless');
    expect(compare.get('p[role=status]').text()).toContain(String(all.length));
  });

  it('puts the rows in the order of the shop, whatever marks the builder adds', async () => {
    const weight = encodeStega('weight', {
      entryId: 'compare',
      fieldPath: 'rows.0',
      locale: 'en-US',
      kind: 'string',
    });
    const { compare } = await mountCompare(LAPTOPS, { data: { rows: [weight, 'Battery'] } });
    expect(rows(compare).slice(0, 2)).toEqual(['weight', 'Battery']);
  });

  it('moves the focus to the next product when one is taken away, and to the heading at the last', async () => {
    const { compare } = await mountCompare(LAPTOPS);
    const crosses = () => compare.findAll<HTMLButtonElement>('[data-take]');
    crosses()[0]!.element.focus();
    await crosses()[0]!.trigger('click');
    await flushPromises();
    expect(crosses()).toHaveLength(2);
    expect(document.activeElement).toBe(crosses()[0]!.element);
    await crosses()[0]!.trigger('click');
    await flushPromises();
    expect(compare.find('table').exists()).toBe(false);
    expect(document.activeElement).toBe(compare.get('h1').element);
  });

  it('lets a phone choose which two are shown', async () => {
    onPhone(true);
    const { compare } = await mountCompare(LAPTOPS);
    expect(compare.findAll('thead th')).toHaveLength(2);
    expect(compare.findAll('thead [role=combobox]')).toHaveLength(2);
  });

  it('sends a shopper to the product to choose between its versions, and adds one that has one', async () => {
    const { compare, storefront } = await mountCompare(LAPTOPS);
    const [several, one] = compare.findAll('thead th');
    expect(several!.get('a[href*="/products/"]:last-of-type').text()).toContain('Skerva');
    expect(several!.text()).toContain('Choose version');
    await one!.findAll('button').at(-1)!.trigger('click');
    await vi.waitFor(() => expect(storefront.cart.count.value).toBe(1));
  });

  it("has no price and no button for what is not sold in the shopper's currency", async () => {
    const { compare } = await mountCompare(LAPTOPS, {
      change: (product) => {
        if (product.handle === 'skerva-blaer-13') product.price.soldInCurrency = false;
      },
    });
    const second = compare.findAll('thead th')[1]!;
    expect(second.text()).toContain('Not available in ISK');
    expect(second.text()).not.toContain('159,990');
    expect(second.text()).not.toContain('Add to cart');
  });

  it('moves the focus once the list has changed, however late the address does', async () => {
    const { compare, storefront } = await mountCompare(LAPTOPS);
    const { route } = storefront;
    const now = route.setQuery.bind(route);
    route.setQuery = (patch) => void setTimeout(() => now(patch), 30);
    const crosses = () => compare.findAll<HTMLButtonElement>('[data-take]');
    const second = crosses()[1]!.attributes('aria-label');
    crosses()[0]!.element.focus();
    await crosses()[0]!.trigger('click');
    await vi.waitFor(() => expect(crosses()).toHaveLength(2));
    await flushPromises();
    expect(document.activeElement).toBe(crosses()[0]!.element);
    expect(crosses()[0]!.attributes('aria-label')).toBe(second);
  });

  const stockRow = (compare: Compare) =>
    compare
      .findAll('tbody tr')
      .at(-1)!
      .findAll('td')
      .map((cell) => cell.text());
  const withStock = (stock: ShopReads['stock']) => ({ ...createDemoShopReads(), stock });

  it('says sold out in the row and on the button alike, going by the stock of the moment', async () => {
    const reads = createDemoShopReads();
    const { compare } = await mountCompare(LAPTOPS, {
      reads: withStock(async (ids) =>
        (await reads.stock(ids)).map((one) =>
          one.variantId.startsWith('skerva-blaer-13')
            ? { ...one, available: false, places: [] }
            : one
        )
      ),
    });
    const button = compare.findAll('thead th')[1]!.findAll('button').at(-1)!;
    expect(button.text()).toContain('Sold out');
    expect(button.attributes()).toHaveProperty('disabled');
    expect(stockRow(compare)[1]).toBe('Sold out');
  });

  it('never says in stock before the stock is known, or when it cannot be read', async () => {
    const waiting = await mountCompare(LAPTOPS, { reads: withStock(() => new Promise(() => {})) });
    expect(stockRow(waiting.compare)[1]).toBe('Loading');
    waiting.compare.unmount();
    const failed = await mountCompare(LAPTOPS, { reads: withStock(() => Promise.resolve([])) });
    expect(stockRow(failed.compare)[1]).toBe('Not given');
  });
});
