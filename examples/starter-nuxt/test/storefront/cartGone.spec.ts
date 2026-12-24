// @vitest-environment jsdom
import { flushPromises } from '@vue/test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import type { CartStore } from '../../app/storefront/cart';
import { createGatewayStorefront } from '../../app/storefront/gateway';
import type { StorefrontRoute } from '../../app/storefront/types';
import { createCartBackend } from '../support/cartBackend';

const route: StorefrontRoute = {
  productHandle: null,
  collectionHandle: null,
  orderToken: null,
  query: null,
  page: 1,
  sort: null,
  columns: null,
  filters: {},
  setQuery: () => {},
};

let backend: ReturnType<typeof createCartBackend>;

async function openTab(): Promise<CartStore> {
  const { cart } = createGatewayStorefront(backend.client(), { route });
  await flushPromises();
  return cart;
}

const add = (cart: CartStore, variantId: string) =>
  cart.add({ productId: `product-${variantId}`, variantId, quantity: 1 });
const variants = (cart: CartStore): string[] => cart.lines.value.map((line) => line.variantId);

beforeEach(() => {
  localStorage.clear();
  backend = createCartBackend();
});

describe('a cart the platform closed while a tab still held it', () => {
  it('takes the next product into a new cart instead of failing every add', async () => {
    const stale = await openTab();
    await add(stale, 'mug');
    backend.order('cart-1')();

    expect(await add(stale, 'bowl')).toBeNull();
    expect(variants(stale)).toEqual(['bowl']);
    expect(localStorage.getItem('eldra.cartId')).toBe('cart-2');
    expect(localStorage.getItem('eldra.cartAccessToken.cart-1')).toBeNull();
    expect(backend.calls.at(-1)?.token).toBeNull();
  });

  it("takes it into the cart another tab started since, with that cart's token", async () => {
    const stale = await openTab();
    await add(stale, 'mug');
    backend.order('cart-1')();
    await add(await openTab(), 'plate');

    expect(await add(stale, 'bowl')).toBeNull();
    expect(variants(stale)).toEqual(['plate', 'bowl']);
    expect(backend.calls.at(-1)?.token).toBe('token-2');
  });

  it('does not forget that newer cart when the old one is read', async () => {
    const stale = await openTab();
    await add(stale, 'mug');
    backend.order('cart-1')();
    await add(await openTab(), 'plate');

    await stale.reload();
    expect(variants(stale)).toEqual(['plate']);
    expect(localStorage.getItem('eldra.cartId')).toBe('cart-2');
  });
});
