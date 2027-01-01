// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { watch } from 'vue';
import { axe } from '../../../test/support/axe';
import { mountOptions } from '../../../test/support/mountBlock';
import { createDemoStorefront } from '../../../app/storefront/demo';
import { STOREFRONT_KEY, type StorefrontShopStock } from '../../../app/storefront/types';
import Block from '../Block.vue';
import StickyBuyBar from '../parts/StickyBuyBar.vue';

type ShopStockReader = (variantId: string) => Promise<StorefrontShopStock[]>;

const SHOVEL = 'snow-shovel';

async function mountProduct(
  readStock?: ShopStockReader,
  locale = 'en-US',
  storefront = createDemoStorefront()
) {
  const options = mountOptions(
    { entry: { id: 'product', data: { productHandle: SHOVEL } } },
    { locale }
  );
  if (readStock) {
    storefront.shops.stock = async (ids) =>
      Promise.all(
        ids.map(async (variantId) => ({
          variantId,
          available: true,
          places: await readStock(variantId),
        }))
      );
  }
  options.global.provide[STOREFRONT_KEY] = storefront;
  const wrapper = mount(Block, { ...options, attachTo: document.body });
  await flushPromises();
  return { wrapper, storefront };
}

describe('the product', () => {
  it('has no axe violation in either language', async () => {
    for (const locale of ['en-US', 'is-IS']) {
      const { wrapper } = await mountProduct(undefined, locale);
      expect(await axe(wrapper.element.parentElement!)).toHaveNoViolations();
      wrapper.unmount();
    }
  });

  it('follows the choice with its price, and puts that one in the cart', async () => {
    const { wrapper, storefront } = await mountProduct();
    const add = vi.spyOn(storefront.cart, 'add');
    const before = wrapper.get('[data-part="current"]').text();
    await wrapper.findAll('input[type="radio"]').at(-1)!.setValue(true);
    await flushPromises();
    expect(wrapper.get('[data-part="current"]').text()).not.toBe(before);
    await wrapper
      .get('button[aria-label="One more"], button[data-part="increase"]')
      .trigger('click');
    await wrapper.get('form').trigger('submit');
    await flushPromises();
    await vi.waitFor(() => expect(add).toHaveBeenCalledOnce());
    expect(add.mock.calls[0]![0]).toMatchObject({
      variantId: expect.stringMatching(/::[2-9]$/),
      quantity: 2,
    });
  });

  it('changes the large picture, and opens it full screen', async () => {
    const { wrapper } = await mountProduct();
    const [large, , second] = wrapper.get('[role="group"]').findAll('button');
    const first = large!.get('img').attributes('src');
    await second!.trigger('click');
    expect(second!.attributes('aria-current')).toBe('true');
    expect(large!.get('img').attributes('src')).not.toBe(first);
    large!.element.focus();
    await large!.trigger('click');
    await flushPromises();
    expect(document.querySelector('dialog[open]')).not.toBeNull();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await flushPromises();
    expect(document.querySelector('dialog[open]')).toBeNull();
  });
});

describe('what each shop has', () => {
  const SHOPS = [
    { name: 'Harbour', quantity: 4, isDefault: true },
    { name: 'Hill', quantity: 0, isDefault: false },
  ];
  const isShown = async (read: ShopStockReader) =>
    (await mountProduct(read)).wrapper.text().includes('Harbour');

  it('is shown for two shops or more', async () => {
    const { wrapper } = await mountProduct(async () => SHOPS);
    expect(wrapper.text()).toMatch(/Harbour.*4.*Hill/s);
  });

  it('is not asked for a combination the shop does not make', async () => {
    const asked: string[] = [];
    const storefront = createDemoStorefront();
    const read = storefront.catalog.product;
    storefront.catalog.product = (handle) => {
      const result = read(handle);
      watch(
        result.data,
        (product) => {
          if (product?.variants && product.variants.length > 1) product.variants.length = 1;
        },
        { flush: 'sync' }
      );
      return result;
    };
    const { wrapper } = await mountProduct(
      async (id) => {
        asked.push(id);
        return SHOPS;
      },
      'en-US',
      storefront
    );
    expect(wrapper.text()).toContain('Harbour');
    await wrapper.findAll('input[type="radio"]').at(-1)!.setValue(true);
    await flushPromises();
    expect(wrapper.text()).not.toContain('Harbour');
    expect(asked).toHaveLength(1);
  });

  it('is left out for one shop, and when it cannot be read', async () => {
    expect(await isShown(async () => SHOPS.slice(0, 1))).toBe(false);
    expect(await isShown(async () => Promise.reject(new Error('offline')))).toBe(false);
  });
});

describe('the bar at the foot of a phone', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('comes when the button has scrolled away, and leaves room for what Tab reaches', async () => {
    let report: (entries: unknown[]) => void = () => {};
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: typeof report) {
          report = callback;
        }
        observe() {}
        disconnect() {}
      }
    );
    const bar = mount(StickyBuyBar, {
      ...mountOptions({ entry: { id: '', data: {} } }),
      props: {
        target: document.createElement('div'),
        title: 'Shovel',
        meta: '120 cm',
        label: 'Add to cart',
        busy: false,
      },
    });
    const scrollRoom = () => document.documentElement.style.scrollPaddingBottom;
    expect(bar.find('[role="region"]').exists()).toBe(false);
    report([{ isIntersecting: false, boundingClientRect: { top: -40 } }]);
    await flushPromises();
    await bar.get('button').trigger('click');
    expect(bar.emitted('add')).toHaveLength(1);
    expect(scrollRoom()).not.toBe('');
    report([{ isIntersecting: false, boundingClientRect: { top: 900 } }]);
    await flushPromises();
    expect(bar.find('[role="region"]').exists()).toBe(false);
    expect(scrollRoom()).toBe('');
  });
});
