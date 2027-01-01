// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { mountOptions } from '../../../test/support/mountBlock';
import { DEMO_SOURCE_KEY, type DemoSource } from '../../../stories/support/demoProvides';
import Block from '../Block.vue';

function draw(productHandle?: string) {
  const options = mountOptions({ entry: { id: 'product', data: { productHandle } } });
  const storefront = options.global.provide[DEMO_SOURCE_KEY as symbol] as DemoSource;
  const add = vi.spyOn(storefront.cart, 'add');
  return { add, wrapper: mount(Block, options) };
}

describe('product', () => {
  it('shows the product and adds it to the cart', async () => {
    const { add, wrapper } = draw('first-product');
    await flushPromises();
    expect(wrapper.get('h1').text()).toBe('First product');
    await wrapper.get('button').trigger('click');
    await flushPromises();
    expect(add).toHaveBeenCalledWith(
      expect.objectContaining({ productId: 'first-product', quantity: 1 })
    );
  });

  it('does not sell one that is sold out', async () => {
    const { wrapper } = draw('sold-out-product');
    await flushPromises();
    expect(wrapper.get('button').attributes('disabled')).toBeDefined();
  });

  it('draws nothing where there is no product', async () => {
    const { wrapper } = draw('unheard-of');
    await flushPromises();
    expect(wrapper.find('section').exists()).toBe(false);
  });
});
