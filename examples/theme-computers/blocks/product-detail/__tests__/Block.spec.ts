// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { watch } from 'vue';
import { axe } from '../../../test/support/axe';
import { mountOptions } from '../../../test/support/mountBlock';
import { createDemoStorefront } from '../../../app/storefront/demo';
import { STOREFRONT_KEY, type StorefrontProduct } from '../../../app/storefront/types';
import Block from '../Block.vue';

async function mountProduct({
  locale = 'en-US',
  change = (_product: StorefrontProduct) => {},
} = {}) {
  const storefront = createDemoStorefront({ productHandle: 'skerva-blaer-15' });
  const { product } = storefront.catalog;
  storefront.catalog.product = (handle) => {
    const result = product(handle);
    watch(result.data, (found) => found && change(found), { flush: 'sync', immediate: true });
    return result;
  };
  const options = mountOptions({ entry: { id: 'product', data: {} } }, { locale });
  options.global.provide[STOREFRONT_KEY] = storefront;
  const page = mount(Block, { ...options, attachTo: document.body });
  await flushPromises();
  await flushPromises();
  return { page, storefront };
}
type Page = Awaited<ReturnType<typeof mountProduct>>['page'];
const pick = async (page: Page, value: string) => {
  const radio = page
    .findAll<HTMLInputElement>('input[type=radio]')
    .find(
      ({ element }) => element.value === value || element.labels?.[0]?.textContent?.includes(value)
    )!;
  await radio.setValue(true);
  await flushPromises();
};
const buy = (page: Page) => page.get('form button[type=submit]');

describe('the page of a product', () => {
  it('has no axe violation in either language', async () => {
    for (const locale of ['en-US', 'is-IS']) {
      const { page } = await mountProduct({ locale });
      expect(await axe(page.element.parentElement!)).toHaveNoViolations();
      page.unmount();
    }
  });

  it('adds the version that was picked, at its price', async () => {
    const { page, storefront } = await mountProduct();
    const before = page.get('[data-part=current]').text();
    await pick(page, '32 GB');
    expect(page.get('[data-part=current]').text()).not.toBe(before);
    await page.get('form').trigger('submit');
    await vi.waitFor(() => expect(storefront.cart.count.value).toBe(1));
    expect(storefront.cart.lines.value[0]!.variantLabel).toContain('32 GB');
  });

  it('says nothing of the stock of another version when nothing is sold with these choices', async () => {
    const { page } = await mountProduct({
      change: (product) => {
        product.variants = product.variants!.filter(({ options }) => options!.memory !== '32 GB');
      },
    });
    expect(page.text()).toContain('Where is it in stock?');
    await pick(page, '32 GB');
    expect(page.text()).not.toContain('Where is it in stock?');
    expect(buy(page).text()).toBe('Sold out');
  });
});
