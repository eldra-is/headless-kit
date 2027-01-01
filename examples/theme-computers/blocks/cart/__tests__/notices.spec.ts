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

  it('moves the focus along when a code takes the place of the field, and back', async () => {
    const cart = await mountCart('page');
    await cart.get('input[name=discountCode]').setValue('WINTER15');
    await cart.get('form').trigger('submit');
    await vi.waitFor(() => expect(cart.find('[data-take-off]').exists()).toBe(true));
    await flushPromises();
    expect(document.activeElement).toBe(cart.get('[data-take-off]').element);
    await cart.get('[data-take-off]').trigger('click');
    await vi.waitFor(() => expect(cart.find('input[name=discountCode]').exists()).toBe(true));
    await flushPromises();
    expect(document.activeElement).toBe(cart.get('input[name=discountCode]').element);
    cart.unmount();
  });
});
