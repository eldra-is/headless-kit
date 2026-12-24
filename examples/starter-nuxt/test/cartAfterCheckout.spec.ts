// @vitest-environment jsdom
import { mount } from '@vue/test-utils';
import { defineComponent, h, nextTick } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useCartAfterCheckout } from '../app/composables/useCartAfterCheckout';
import { createDemoStorefront } from '../app/storefront/demo';
import { STOREFRONT_KEY } from '../app/storefront/types';

function mountShell() {
  const storefront = createDemoStorefront();
  const recheck = vi.fn(async () => {});
  storefront.cart.recheck = recheck;
  const Shell = defineComponent({
    setup() {
      useCartAfterCheckout();
      return () => h('div');
    },
  });
  const wrapper = mount(Shell, { global: { provide: { [STOREFRONT_KEY]: storefront } } });
  return { cart: storefront.cart, recheck, wrapper };
}

function pageShow(persisted: boolean): void {
  window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted }));
}

function show(state: DocumentVisibilityState): void {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state);
  document.dispatchEvent(new Event('visibilitychange'));
}

afterEach(() => vi.restoreAllMocks());

describe('useCartAfterCheckout', () => {
  it('rechecks the cart when the shopper is back, and at no other time', async () => {
    const { cart, recheck, wrapper } = mountShell();
    pageShow(false);
    show('hidden');
    expect(recheck).toHaveBeenCalledTimes(0);
    pageShow(true);
    expect(recheck).toHaveBeenCalledTimes(1);
    show('visible');
    expect(recheck).toHaveBeenCalledTimes(2);
    cart.drawerOpen.value = true;
    await nextTick();
    expect(recheck).toHaveBeenCalledTimes(3);
    cart.drawerOpen.value = false;
    await nextTick();
    wrapper.unmount();
    pageShow(true);
    show('visible');
    expect(recheck).toHaveBeenCalledTimes(3);
  });
});
