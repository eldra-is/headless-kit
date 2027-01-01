// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { computed, toRaw } from 'vue';
import { encodeStega } from '@eldrajs/theme-core/stega';
import { ELDRA_KEY, type EldraContext } from '@eldrajs/theme-vue';
import { axe } from '../../../test/support/axe';
import { mountOptions } from '../../../test/support/mountBlock';
import { createDemoStorefront } from '../../../app/storefront/demo';
import { STOREFRONT_KEY, type StorefrontProduct } from '../../../app/storefront/types';
import { useNotAdded } from '../../../app/composables/useNotAdded';
import Block from '../Block.vue';
import mock from '../mock.json';
import preview from '../preview.json';

const VERSIONS = { kind: 'url', url: '/products/skerva-blaer-15' };
const withVersions = (sku?: string) => ({
  ...preview,
  items: [{ product: VERSIONS, label: 'Laptop', sku }, ...preview.items.slice(1)],
});

async function mountDesk(
  data: Record<string, unknown> = preview,
  { locale = 'en-US', editing = false, change = (_product: StorefrontProduct) => {} } = {}
) {
  const storefront = createDemoStorefront();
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
  const options = mountOptions({ entry: { id: 'desk', data } }, { locale });
  options.global.provide[STOREFRONT_KEY] = storefront;
  const { preview: builder } = options.global.provide[ELDRA_KEY] as EldraContext;
  Object.assign(builder, editing ? { active: true, mode: 'edit' } : {});
  const desk = mount(Block, { ...options, attachTo: document.body });
  await flushPromises();
  return { desk, storefront };
}
type Desk = Awaited<ReturnType<typeof mountDesk>>['desk'];
const shelf = (desk: Desk) => desk.findAll<HTMLButtonElement>('ul button');
const buy = (desk: Desk) => desk.get<HTMLButtonElement>('button.go');

beforeEach(() => sessionStorage.clear());

describe('the desk', () => {
  it('has no axe violation in either language, set up or not', async () => {
    for (const locale of ['en-US', 'is-IS']) {
      for (const data of [preview, mock]) {
        const { desk } = await mountDesk(data, { locale });
        expect(await axe(desk.element.parentElement!)).toHaveNoViolations();
        desk.unmount();
      }
    }
  });

  it('follows each press with the total, and remembers it while the visit lasts', async () => {
    const { desk } = await mountDesk();
    expect(desk.get('[aria-live]').text()).toContain('107,940');
    const mouse = shelf(desk)[1]!;
    expect(mouse.attributes('aria-pressed')).toBe('true');
    await mouse.trigger('click');
    expect(mouse.attributes('aria-pressed')).toBe('false');
    expect(desk.get('[aria-live]').text()).toContain('100,950');
    desk.unmount();
    const again = await mountDesk();
    expect(shelf(again.desk)[1]!.attributes('aria-pressed')).toBe('false');
  });

  it('is worked from the keyboard: each thing on the shelf, then the cart, then what lies there', async () => {
    const { desk } = await mountDesk();
    const stops = desk.findAll<HTMLElement>('a[href], button').map(({ element }) => element);
    expect(stops.every((stop) => stop.tabIndex === 0)).toBe(true);
    const last = stops.indexOf(shelf(desk).at(-1)!.element);
    expect(last).toBe(preview.items.length - 1);
    expect(stops.indexOf(buy(desk).element)).toBe(last + 1);
    expect(stops.indexOf(desk.get('.thing').element as HTMLElement)).toBeGreaterThan(last);
  });

  it('puts everything in the cart and opens it', async () => {
    const { desk, storefront } = await mountDesk();
    storefront.cart.drawerAvailable.value = true;
    await buy(desk).trigger('click');
    expect(buy(desk).text()).toBe('Adding');
    await flushPromises();
    await vi.waitFor(() => expect(storefront.cart.count.value).toBe(6));
    await vi.waitFor(() => expect(storefront.cart.drawerOpen.value).toBe(true));
  });

  it('keeps on the desk only what did not make it into the cart', async () => {
    const { desk, storefront } = await mountDesk();
    const { add } = storefront.cart;
    storefront.cart.add = async (line) =>
      line.variantId === 'ternik-mt5::1' ? 'unknown' : add(line);
    await buy(desk).trigger('click');
    await vi.waitFor(() => expect(storefront.cart.count.value).toBe(5));
    await flushPromises();
    const on = shelf(desk).filter((one) => one.attributes('aria-pressed') === 'true');
    expect(on.map((one) => one.text())).toEqual([expect.stringContaining('Mouse')]);
  });

  it('asks for something when nothing is on it, and adds nothing', async () => {
    const { desk, storefront } = await mountDesk();
    for (const one of shelf(desk)) {
      if (one.attributes('aria-pressed') === 'true') await one.trigger('click');
    }
    expect(buy(desk).text()).toBe('Pick something below');
    await buy(desk).trigger('click');
    await flushPromises();
    expect(storefront.cart.count.value).toBe(0);
  });

  it('never guesses a version: it takes the one the shop chose, or leaves the product out', async () => {
    const { desk } = await mountDesk(withVersions());
    expect(shelf(desk)).toHaveLength(preview.items.length - 1);
    desk.unmount();
    const wrong = await mountDesk(withVersions('no-such-number'));
    expect(shelf(wrong.desk)).toHaveLength(preview.items.length - 1);
    wrong.desk.unmount();
    const chosen = await mountDesk(withVersions('skerva-blaer-15-2'));
    expect(shelf(chosen.desk)[0]!.text()).toContain('Laptop');
  });

  it('tells the shop, in the builder only, which product waits for a version', async () => {
    const { desk } = await mountDesk(withVersions(), { editing: true });
    expect(desk.text()).toContain('Skerva Blær 15 G3 laptop');
    desk.unmount();
    expect((await mountDesk(withVersions())).desk.text()).not.toContain('Skerva');
  });

  it('finds the version by what is written, not by the marks of the builder', async () => {
    const sku = encodeStega('skerva-blaer-15-2', {
      entryId: 'desk',
      fieldPath: 'items.0.sku',
      locale: 'en-US',
      kind: 'string',
    });
    expect(shelf((await mountDesk(withVersions(sku))).desk)[0]!.text()).toContain('Laptop');
  });

  it("leaves out what is not sold in the shopper's currency, and does not count it", async () => {
    const { desk } = await mountDesk(preview, {
      change: (product) => {
        if (product.handle !== 'ternik-mt5') return;
        product.price.soldInCurrency = false;
        product.variants?.forEach((variant) => (variant.soldInCurrency = false));
      },
    });
    expect(desk.text()).not.toContain('Mouse');
    expect(desk.get('[aria-live]').text()).toContain('100,950');
  });

  it('is shapes and a way to the products when nobody has set it up', async () => {
    const { desk } = await mountDesk(mock);
    expect(desk.find('ul').exists()).toBe(false);
    expect(desk.get('a').attributes('href')).toBe('/products');
  });

  it('tries again with what failed, not with what has been put on the desk since', async () => {
    const { desk, storefront } = await mountDesk();
    const { add } = storefront.cart;
    const asked: string[] = [];
    let isBroken = true;
    storefront.cart.add = async (line) => {
      asked.push(line.variantId);
      return isBroken && line.variantId === 'ternik-mt5::1' ? 'unknown' : add(line);
    };
    await buy(desk).trigger('click');
    await vi.waitFor(() => expect(useNotAdded().value?.names).toEqual(['Mouse']));
    await shelf(desk).at(-1)!.trigger('click');
    asked.length = 0;
    isBroken = false;
    await useNotAdded().value!.retry();
    await flushPromises();
    expect(asked).toEqual(['ternik-mt5::1']);
    expect(useNotAdded().value).toBeNull();
    const on = shelf(desk).filter((one) => one.attributes('aria-pressed') === 'true');
    expect(on.map((one) => one.text())).toEqual([expect.stringContaining('USB cable')]);
  });

  it('sets nothing for the cart to say once the visitor has left', async () => {
    const { desk, storefront } = await mountDesk();
    storefront.cart.drawerAvailable.value = true;
    let answer = (_failure: 'unknown') => {};
    storefront.cart.add = () => new Promise((resolve) => (answer = resolve as never));
    await buy(desk).trigger('click');
    desk.unmount();
    for (let n = 0; n < preview.items.length; n += 1) {
      answer('unknown');
      await flushPromises();
    }
    expect(useNotAdded().value).toBeNull();
    expect(storefront.cart.drawerOpen.value).toBe(false);
  });
});
