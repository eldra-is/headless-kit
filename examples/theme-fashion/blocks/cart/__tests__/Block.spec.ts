// @vitest-environment jsdom
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { beforeEach, expect, it, vi } from 'vitest';
import { axe } from '../../../test/support/axe';
import { mountOptions } from '../../../test/support/mountBlock';
import { useCartNews } from '../../../app/composables/useCartNews';
import { createDemoStorefront, DEMO_CART_LINES } from '../../../app/storefront/demo';
import { STOREFRONT_KEY } from '../../../app/storefront/types';
import Block from '../Block.vue';

async function mountCart(variant: 'page' | 'drawer' = 'page') {
  const storefront = createDemoStorefront({ cartLines: DEMO_CART_LINES });
  const options = mountOptions({
    entry: { id: 'cart', data: { variant, showDiscountField: true } },
  });
  Object.assign(options.global.provide, { [STOREFRONT_KEY]: storefront });
  const wrapper = mount(Block, { ...options, attachTo: document.body });
  await flushPromises();
  return { wrapper, cart: storefront.cart };
}
const removes = (wrapper: VueWrapper) =>
  wrapper.findAll<HTMLElement>('button').filter((one) => one.text().startsWith('Remove'));

beforeEach(() => {
  document.body.innerHTML = '';
  useCartNews().value = '';
});

it('takes a line out, keeps the focus in the list, and is empty after the last', async () => {
  const { wrapper } = await mountCart();
  const lines = removes(wrapper).length;
  expect(lines).toBeGreaterThan(1);
  for (let left = lines; left > 0; left -= 1) {
    await removes(wrapper)[0]!.trigger('click');
    await flushPromises();
    await vi.waitFor(() => expect(removes(wrapper)).toHaveLength(left - 1));
    await vi.waitFor(() =>
      expect(wrapper.element.parentElement!.contains(document.activeElement)).toBe(true)
    );
    expect(document.activeElement).not.toBe(document.body);
  }
  expect(wrapper.get('h1').text()).toBe('Your cart is empty');
  expect(await axe(wrapper.element.parentElement!)).toHaveNoViolations();
});

it('says what was put in when it opens beside the page', async () => {
  const { wrapper } = await mountCart('drawer');
  useCartNews().value = 'The outfit is in your cart.';
  await flushPromises();
  expect(wrapper.text()).toContain('The outfit is in your cart.');
});

it('takes a discount code and a gift card in one field, and says what is left to pay', async () => {
  const { wrapper } = await mountCart();
  const code = async (value: string) => {
    await wrapper.get('input[name=discountCode]').setValue(value);
    await wrapper.get('form').trigger('submit');
    await flushPromises();
  };
  await code('WINTER10');
  await vi.waitFor(() => expect(wrapper.text()).toContain('WINTER10'));
  await code('gc-demo1-00x9k');
  await vi.waitFor(() => expect(wrapper.text()).toContain('Gift card ending in 0X9K'));
  expect(wrapper.text()).toContain('Left to pay');
  expect(await axe(wrapper.element.parentElement!)).toHaveNoViolations();
  await code('NOTHING');
  await vi.waitFor(() => expect(wrapper.text()).toContain("NOTHING isn't a valid code"));
  const takeOff = wrapper
    .findAll<HTMLElement>('button')
    .find((one) =>
      `${one.attributes('aria-label') ?? ''}${one.text()}`.includes('Remove gift card')
    )!;
  await takeOff.trigger('click');
  await vi.waitFor(() => expect(wrapper.text()).not.toContain('Left to pay'));
  wrapper.unmount();
});

it('calls the sum of the products in the drawer what it is, before a discount', async () => {
  const storefront = createDemoStorefront({ cartLines: DEMO_CART_LINES });
  const options = mountOptions({ entry: { id: 'cart', data: { variant: 'drawer' } } });
  options.global.provide[STOREFRONT_KEY] = storefront;
  const cart = mount(Block, { ...options, attachTo: document.body });
  storefront.cart.drawerOpen.value = true;
  await storefront.cart.applyDiscount('WINTER10');
  await flushPromises();
  const { subtotal, total } = storefront.cart.totals.value!;
  expect(total).toBeLessThan(subtotal);
  const sum = [...document.querySelectorAll('dialog span')].find(
    (one) => one.textContent === 'Subtotal'
  )!.parentElement!;
  expect(sum.textContent!.replace(/\D/g, '')).toContain(String(subtotal).replace(/\D/g, ''));
  expect(document.querySelector('dialog')!.textContent).not.toContain('Total');
  cart.unmount();
});
