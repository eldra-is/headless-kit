// @vitest-environment jsdom
//
// What signing in could not do is said once, by the app shell, on any page
// (`app/composables/useAccountNotices.ts`, called from `app/app.vue`): the lines of the account's
// cart the merge left out, grouped by why, and a wishlist the account could not take all of.
import { defineComponent, h } from 'vue';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { useToast } from '@eldrajs/ui';
import { mountOptions } from './support/mountBlock';
import { createDemoStorefront } from '../app/storefront/demo';
import { STOREFRONT_KEY, type StorefrontSource } from '../app/storefront/types';
import {
  CART_LEFT_OUT_TOAST_ID,
  WISHLIST_SIGN_IN_TOAST_ID,
  useAccountNotices,
} from '../app/composables/useAccountNotices';
import { WISHLIST_TOAST_ID } from '../app/storefront/feedback';

const wrappers: VueWrapper[] = [];
afterEach(() => {
  for (const wrapper of wrappers.splice(0)) wrapper.unmount();
  useToast().clear();
});

function shell(locale = 'en-US'): StorefrontSource {
  const storefront = createDemoStorefront({ account: 'signed-out' });
  const base = mountOptions({ entry: { id: 'unused', data: {} } }, { locale });
  const Harness = defineComponent({
    setup() {
      useAccountNotices({ cartHref: () => '/cart' });
      return () => h('div');
    },
  });
  wrappers.push(
    mount(Harness, {
      global: { ...base.global, provide: { ...base.global.provide, [STOREFRONT_KEY]: storefront } },
    })
  );
  return storefront;
}

function toast(id: string) {
  return useToast().toasts.value.find((item) => item.id === id);
}

describe('useAccountNotices', () => {
  it('names the lines left out of the cart, by why, once', async () => {
    const storefront = shell();
    storefront.cart.leftOut.value = [
      { productId: 'a', variantId: 'a', quantity: 1, title: 'Oak stool', reason: 'UNAVAILABLE' },
      { productId: 'b', variantId: 'b', quantity: 1, title: 'Ash mug', reason: 'UNAVAILABLE' },
      {
        productId: 'c',
        variantId: 'c',
        quantity: 2,
        title: 'Tea towel',
        reason: 'INSUFFICIENT_STOCK',
      },
      {
        productId: 'd',
        variantId: 'd',
        quantity: 1,
        title: 'Linen',
        reason: 'NOT_SOLD_IN_CURRENCY',
      },
      { productId: 'e', variantId: 'e', quantity: 1, title: 'Lamp', reason: 'SOMETHING_NEW' },
    ];
    await flushPromises();

    const shown = toast(CART_LEFT_OUT_TOAST_ID);
    expect(shown?.title).toBe('Some products from your account were not added to your cart');
    expect(shown?.text).toBe(
      'No longer for sale: Oak stool and Ash mug. Not enough in stock: Tea towel. ' +
        "Not sold in this cart's currency: Linen. Could not be added: Lamp."
    );
    expect(shown?.variant).toBe('warning');
    expect(storefront.cart.leftOut.value).toBeNull();
  });

  it('words it in Icelandic on an Icelandic page', async () => {
    const storefront = shell('is-IS');
    storefront.cart.leftOut.value = [
      { productId: 'a', variantId: 'a', quantity: 1, title: 'Eikarkollur', reason: 'UNAVAILABLE' },
    ];
    await flushPromises();

    const shown = toast(CART_LEFT_OUT_TOAST_ID);
    expect(shown?.title).toBe('Sumum vörum af aðganginum þínum var ekki bætt í körfuna');
    expect(shown?.text).toBe('Ekki lengur til sölu: Eikarkollur.');
  });

  it('says nothing for a merge that left nothing out', async () => {
    const storefront = shell();
    storefront.cart.leftOut.value = [];
    await flushPromises();

    expect(toast(CART_LEFT_OUT_TOAST_ID)).toBeUndefined();
    expect(storefront.cart.leftOut.value).toBeNull();
  });

  it('says once that the wishlist was full at sign-in', async () => {
    const storefront = shell();
    storefront.wishlist.notice.value = { kind: 'full', limit: 500, atSignIn: true };
    await flushPromises();

    expect(toast(WISHLIST_SIGN_IN_TOAST_ID)?.title).toBe(
      'Your wishlist is full, so some products saved on this device were not added.'
    );
    expect(storefront.wishlist.notice.value).toBeNull();
  });

  it('replaces the heart’s own toast with a save the account refused', async () => {
    const storefront = shell();
    useToast().show({ id: WISHLIST_TOAST_ID, title: 'Saved to wishlist' });
    storefront.wishlist.notice.value = { kind: 'full', limit: 500, atSignIn: false };
    await flushPromises();
    expect(toast(WISHLIST_TOAST_ID)?.title).toBe(
      'Your wishlist is full. Remove a product to save this one.'
    );

    storefront.wishlist.notice.value = { kind: 'failed' };
    await flushPromises();
    expect(toast(WISHLIST_TOAST_ID)?.title).toBe('Your wishlist could not be changed. Try again.');
    expect(useToast().toasts.value.filter((item) => item.id === WISHLIST_TOAST_ID)).toHaveLength(1);
  });
});
