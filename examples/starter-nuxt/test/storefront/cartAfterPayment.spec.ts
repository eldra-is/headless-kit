// @vitest-environment jsdom
import { flushPromises } from '@vue/test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import type { CartStore } from '../../app/storefront/cart';
import { CART_COMPARISON_KEY, saysKeptAfterOrder } from '../../app/storefront/cartComparison';
import { CHECKOUT_CART_KEY } from '../../app/storefront/checkoutCart';
import { createGatewayStorefront } from '../../app/storefront/gateway';
import type { StorefrontRoute } from '../../app/storefront/types';
import { createCartBackend } from '../support/cartBackend';

/**
 * The cart after payment (docs/starter-kit.md): the order's cart is read again, never dropped. One
 * `localStorage` for every storefront built here, which is what the tabs of one browser share.
 */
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
/** What the build knew of the platform. */
let contractVersion: string | null;

/** A page load: a new storefront over the browser's storage. */
async function openTab(): Promise<CartStore> {
  const { cart } = createGatewayStorefront(backend.client(), { route, contractVersion });
  await flushPromises();
  return cart;
}

const add = (cart: CartStore, variantId: string, quantity = 1) =>
  cart.add({ productId: `product-${variantId}`, variantId, quantity });
const held = (cart: CartStore): Array<[string, number]> =>
  cart.lines.value.map((line) => [line.variantId, line.quantity]);

/** A shopper with a mug in the cart who has gone to the checkout, in a tab of their own. */
async function atCheckout(): Promise<CartStore> {
  const shop = await openTab();
  await add(shop, 'mug', 2);
  shop.beginCheckout();
  return shop;
}

beforeEach(() => {
  localStorage.clear();
});

/** The platform, and what the site's build knew of it. */
const PLATFORMS = [
  { name: 'a platform that says what was kept', saysKept: true, version: '6.60.0' },
  { name: 'the same, on a site built before it said so', saysKept: true, version: '6.59.0' },
  { name: 'the same, on a site that could not read the version', saysKept: true, version: null },
  { name: 'an older platform', saysKept: false, version: '6.59.0' },
];

describe.each(PLATFORMS)('the cart after payment: $name', ({ saysKept, version }) => {
  beforeEach(() => {
    backend = createCartBackend({ saysKept });
    contractVersion = version;
  });

  it('starts fresh when nothing was added: the platform closed the cart', async () => {
    await atCheckout();
    backend.order('cart-1')();

    const back = await openTab();
    expect(held(back)).toEqual([]);
    expect(back.loadState.value).toBe('none');
    expect(back.loadFailed.value).toBe(false);
    expect(back.addedWhilePaying.value).toBe(false);
    expect(localStorage.getItem('eldra.cartId')).toBeNull();
    expect(localStorage.getItem('eldra.cartAccessToken.cart-1')).toBeNull();
    expect(localStorage.getItem(CHECKOUT_CART_KEY)).toBeNull();
    expect(localStorage.getItem(CART_COMPARISON_KEY)).toBeNull();

    await add(back, 'bowl');
    expect(localStorage.getItem('eldra.cartId')).toBe('cart-2');
  });

  it('keeps what was added in another tab, and says it is not in the order', async () => {
    const other = await openTab();
    await atCheckout();
    await other.recheck();
    const pay = backend.order('cart-1');
    await add(other, 'bowl');
    pay();

    const back = await openTab();
    expect(held(back)).toEqual([['bowl', 1]]);
    expect(back.addedWhilePaying.value).toBe(true);
    expect(localStorage.getItem('eldra.cartId')).toBe('cart-1');
    // It stays said on the next page, until the shopper changes the cart.
    const next = await openTab();
    expect(next.addedWhilePaying.value).toBe(true);
    await add(next, 'plate');
    expect(next.addedWhilePaying.value).toBe(false);
    expect((await openTab()).addedWhilePaying.value).toBe(false);
  });

  it('keeps one more of the same product', async () => {
    await atCheckout();
    const pay = backend.order('cart-1');
    await add(await openTab(), 'mug', 1);
    pay();

    const back = await openTab();
    expect(held(back)).toEqual([['mug', 1]]);
    expect(back.addedWhilePaying.value).toBe(true);
  });

  it('sends the cart token on every call that names the cart, the read after payment included', async () => {
    await atCheckout();
    const pay = backend.order('cart-1');
    await add(await openTab(), 'bowl');
    pay();
    backend.calls.length = 0;
    await openTab();
    expect(backend.calls).toEqual([
      { method: 'GET', path: '/shopping-cart/v1/cart/cart-1', token: 'token-1' },
    ]);
  });

  it('says nothing to a shopper who came back without paying', async () => {
    await atCheckout();
    const other = await openTab();
    await add(other, 'bowl');
    const back = await openTab();
    expect(held(back)).toEqual([
      ['mug', 2],
      ['bowl', 1],
    ]);
    expect(back.addedWhilePaying.value).toBe(false);
  });

  it('does not take a product the shopper removed for one that was ordered', async () => {
    const shop = await atCheckout();
    await add(shop, 'bowl');
    await shop.remove('line-mug');
    expect(shop.addedWhilePaying.value).toBe(false);
    expect((await openTab()).addedWhilePaying.value).toBe(false);
  });

  it('does not take one line removed at the checkout for a paid order', async () => {
    const shop = await openTab();
    await add(shop, 'mug');
    await add(shop, 'bowl');
    shop.beginCheckout();
    backend.removeAtCheckout('cart-1', 'mug');
    const back = await openTab();
    expect(held(back)).toEqual([['bowl', 1]]);
    expect(back.addedWhilePaying.value).toBe(false);
  });

  it('starts fresh once what was kept has been ordered too', async () => {
    await atCheckout();
    const pay = backend.order('cart-1');
    await add(await openTab(), 'bowl');
    pay();
    (await openTab()).beginCheckout();
    backend.order('cart-1')();
    expect(held(await openTab())).toEqual([]);
  });

  it('shows the cart as it is when storage holds something else', async () => {
    const shop = await openTab();
    await add(shop, 'mug');
    for (const value of ['not json', '1', '{"cartId":"cart-1"}']) {
      localStorage.setItem(CART_COMPARISON_KEY, value);
      localStorage.setItem(CHECKOUT_CART_KEY, value);
      const back = await openTab();
      expect(held(back)).toEqual([['mug', 1]]);
      expect(back.addedWhilePaying.value).toBe(false);
    }
  });
});

describe.each(PLATFORMS)(
  'a tab that stayed open while another one paid: $name',
  ({ saysKept, version }) => {
    beforeEach(() => {
      backend = createCartBackend({ saysKept });
      contractVersion = version;
    });

    it('reads the cart again on recheck, and only then', async () => {
      const shop = await atCheckout();
      const pay = backend.order('cart-1');
      await add(await openTab(), 'bowl');
      pay();
      expect(held(shop)).toEqual([['mug', 2]]);
      await shop.recheck();
      expect(held(shop)).toEqual([['bowl', 1]]);
      expect(shop.addedWhilePaying.value).toBe(true);
    });

    it('asks nothing for a shopper who never went to the checkout', async () => {
      const shop = await openTab();
      await add(shop, 'mug');
      backend.calls.length = 0;
      await shop.recheck();
      expect(backend.calls).toEqual([]);
    });

    it('lets the closed cart go after another tab did, and follows that tab to its new cart', async () => {
      const stale = await atCheckout();
      const second = await openTab();
      backend.order('cart-1')();
      const back = await openTab();
      await stale.recheck();
      expect(held(stale)).toEqual([]);

      await add(back, 'bowl');
      await second.recheck();
      expect(held(second)).toEqual([['bowl', 1]]);
      expect(localStorage.getItem('eldra.cartId')).toBe('cart-2');
    });
  }
);

/** The shopper adds a bowl in the shop, then takes the mug out on the checkout's page, unpaid. */
async function emptiedAtCheckout(): Promise<CartStore> {
  await atCheckout();
  await add(await openTab(), 'bowl');
  backend.removeAtCheckout('cart-1', 'mug');
  return openTab();
}

describe('a platform that says what was kept', () => {
  beforeEach(() => {
    backend = createCartBackend();
    contractVersion = '6.60.0';
  });

  it('is taken at its word where the comparison would be wrong', async () => {
    expect((await emptiedAtCheckout()).addedWhilePaying.value).toBe(false);
    expect(localStorage.getItem(CART_COMPARISON_KEY)).toBeNull();
  });

  it('tells a browser that never saw the checkout', async () => {
    await atCheckout();
    const pay = backend.order('cart-1');
    await add(await openTab(), 'bowl');
    pay();
    localStorage.removeItem(CHECKOUT_CART_KEY);
    expect((await openTab()).addedWhilePaying.value).toBe(true);
  });
});

describe('the comparison for an older platform', () => {
  it('mistakes a cart emptied of the rest at the checkout for a paid one', async () => {
    backend = createCartBackend({ saysKept: false });
    contractVersion = '6.59.0';
    expect((await emptiedAtCheckout()).addedWhilePaying.value).toBe(true);
  });

  it.each([
    ['6.60.0', true],
    ['6.61.3', true],
    ['7.0.0', true],
    ['6.59.9', false],
    ['5.99.0', false],
    ['6.60', false],
    ['', false],
    [null, false],
    [undefined, false],
  ])('is left out from the first version that says so: %s', (version, says) => {
    expect(saysKeptAfterOrder(version)).toBe(says);
  });
});
