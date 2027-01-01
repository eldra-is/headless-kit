// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useNotAdded } from '../../../app/composables/useNotAdded';
import { createDemoStorefront, DEMO_CART_LINES } from '../../../app/storefront/demo';
import { STOREFRONT_KEY } from '../../../app/storefront/types';
import { axe } from '../../../test/support/axe';
import { mountOptions } from '../../../test/support/mountBlock';
import Block from '../Block.vue';

async function mountCart(variant: 'drawer' | 'page') {
  const storefront = createDemoStorefront({ cartLines: DEMO_CART_LINES });
  const options = mountOptions({ entry: { id: 'cart', data: { variant } } });
  options.global.provide[STOREFRONT_KEY] = storefront;
  const cart = mount(Block, { ...options, attachTo: document.body });
  storefront.cart.drawerOpen.value = variant === 'drawer';
  await flushPromises();
  return cart;
}
const inDrawer = (name: string) =>
  [...document.querySelectorAll<HTMLButtonElement>('dialog button')].find(
    (one) => (one.getAttribute('aria-label') ?? one.textContent!.trim()) === name
  );

afterEach(() => (useNotAdded().value = null));

describe('what the cart says', () => {
  it('lets the visitor put away what could not be added, and keeps the focus in the drawer', async () => {
    useNotAdded().value = { names: ['Mouse'], retry: async () => {} };
    const cart = await mountCart('drawer');
    const dialog = document.querySelector('dialog')!;
    expect(dialog.textContent).toContain('Mouse could not be added.');
    expect(await axe(dialog)).toHaveNoViolations();
    const close = [...dialog.querySelectorAll<HTMLElement>('[role=alert] button')].at(-1)!;
    close.focus();
    close.click();
    await flushPromises();
    expect(dialog.textContent).not.toContain('Mouse could not be added.');
    expect(document.activeElement).toBe(dialog);
    cart.unmount();
  });

  it('keeps the focus in the drawer when trying again has worked', async () => {
    useNotAdded().value = {
      names: ['Mouse'],
      retry: async () => void (useNotAdded().value = null),
    };
    const cart = await mountCart('drawer');
    inDrawer('Try again')!.focus();
    inDrawer('Try again')!.click();
    await flushPromises();
    expect(document.activeElement).toBe(document.querySelector('dialog'));
    cart.unmount();
  });

  it('leaves the delivery to the next step, since the cart cannot know what it will cost', async () => {
    const cart = await mountCart('page');
    expect(cart.get('dl').text()).toContain('DeliveryChoose in the next step');
    expect(cart.get('dl').text()).not.toContain('Free');
    cart.unmount();
  });

  it('has the field ready for another code, and the focus in it', async () => {
    const cart = await mountCart('page');
    const field = () => cart.get<HTMLInputElement>('input[name=discountCode]');
    await field().setValue('WINTER15');
    await cart.get('form').trigger('submit');
    await vi.waitFor(() => expect(cart.find('[data-take-off]').exists()).toBe(true));
    await flushPromises();
    expect(document.activeElement).toBe(field().element);
    expect(field().element.value).toBe('');
    await cart.get('[data-take-off]').trigger('click');
    await vi.waitFor(() => expect(cart.find('[data-take-off]').exists()).toBe(false));
    await flushPromises();
    expect(document.activeElement).toBe(field().element);
    cart.unmount();
  });
});

it('takes a discount code and a gift card in one field, and says what is left to pay', async () => {
  const wrapper = await mountCart('page');
  const code = async (value: string) => {
    await wrapper.get('input[name=discountCode]').setValue(value);
    await wrapper.get('form').trigger('submit');
    await flushPromises();
  };
  await code('WINTER15');
  await vi.waitFor(() => expect(wrapper.text()).toContain('WINTER15'));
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
  await storefront.cart.applyDiscount('WINTER15');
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
