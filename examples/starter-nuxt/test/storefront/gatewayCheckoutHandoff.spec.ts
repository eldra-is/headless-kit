// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EldraClient } from '@eldrajs/sdk';
import { createGatewayStorefront } from '../../app/storefront/gateway';
import type { StorefrontRoute } from '../../app/storefront/types';

/**
 * The checkout handoff end to end on the gateway storefront: the session routes are the SDK's real
 * `createEldraAccountSession()` over a stubbed `fetch`, the cart a remembered one, and Check out the
 * cart store's `goToCheckout`. `checkout.spec.ts` proves the click rules themselves.
 */

const CART_ID = '03302070-0000-4000-8000-000000000000';
const PLAIN = `https://checkout.eldra.app/checkout/org-1/${CART_ID}#t=cart-token`;

function route(): StorefrontRoute {
  return {
    productHandle: null,
    collectionHandle: null,
    orderToken: null,
    query: null,
    page: 1,
    sort: null,
    columns: null,
    filters: {},
    setQuery: () => {},
  } as unknown as StorefrontRoute;
}

function client(): EldraClient {
  const cart = {
    id: CART_ID,
    currency: 'ISK',
    items: [
      {
        id: 'line-1',
        price: 28,
        productId: 'p-1',
        variantId: 'v-1',
        quantity: 1,
        title: 'Ash glaze mug',
      },
    ],
    totals: { discount: 0, subtotal: 28, taxAmount: 5, total: 28 },
  };
  return {
    cart: { get: async () => cart, addItem: async () => cart },
    checkout: {
      url: async ({ cartId }: { cartId: string }) =>
        `https://checkout.eldra.app/checkout/org-1/${cartId}#t=cart-token`,
    },
  } as unknown as EldraClient;
}

function click(): MouseEvent {
  return new MouseEvent('click', { button: 0, cancelable: true });
}

function stubSessionRoutes(signedIn: boolean) {
  const calls: Array<{ url: string; init: RequestInit }> = [];
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
      const url = String(input);
      calls.push({ url, init });
      if (url === '/_eldra/account/session') {
        return json(
          signedIn
            ? { signedIn: true, user: { email: 'a@example.is' }, customers: [] }
            : { signedIn: false }
        );
      }
      if (url === '/_eldra/account/handoff') {
        return json({ code: 'h-abc', expiresAt: '2026-12-11T12:01:00Z' });
      }
      return json({}, 404);
    })
  );
  return calls;
}

let assign: ReturnType<typeof vi.fn>;

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('eldra.cartId', CART_ID);
  localStorage.setItem(`eldra.cartAccessToken.${CART_ID}`, 'cart-token');
  assign = vi.fn();
  vi.spyOn(window, 'location', 'get').mockReturnValue({ ...window.location, assign } as Location);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('Check out on the gateway storefront', () => {
  it('reads the session once there is a checkout link, and signs a signed-in shopper in', async () => {
    const calls = stubSessionRoutes(true);
    const storefront = createGatewayStorefront(client(), {
      route: route(),
      account: { available: true },
    });
    await vi.waitFor(() => expect(storefront.cart.checkoutUrl.value).toBe(PLAIN));
    await vi.waitFor(() => expect(storefront.account.session.value?.signedIn).toBe(true));
    await storefront.account.loadSession();

    const event = click();
    expect(storefront.cart.goToCheckout(event)).toBe(true);
    expect(event.defaultPrevented).toBe(true);

    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith(`${PLAIN}&h=h-abc`));
    expect(calls.map((call) => call.url)).toEqual([
      '/_eldra/account/session',
      '/_eldra/account/handoff',
    ]);
    const handoff = calls[1]!;
    expect(JSON.parse(handoff.init.body as string)).toEqual({ cartId: CART_ID });
    expect(new Headers(handoff.init.headers).get('X-Cart-Token')).toBe('cart-token');
    expect(handoff.init.credentials).toBe('include');
  });

  it('leaves a guest on the plain link, asking for no code', async () => {
    const calls = stubSessionRoutes(false);
    const storefront = createGatewayStorefront(client(), {
      route: route(),
      account: { available: true },
    });
    await vi.waitFor(() => expect(storefront.account.session.value?.signedIn).toBe(false));

    const event = click();
    expect(storefront.cart.goToCheckout(event)).toBe(false);

    expect(event.defaultPrevented).toBe(false);
    expect(assign).not.toHaveBeenCalled();
    expect(calls.map((call) => call.url)).toEqual(['/_eldra/account/session']);
  });

  it('reads no session and leaves every click to the link on a site that signs nobody in', async () => {
    const calls = stubSessionRoutes(true);
    const storefront = createGatewayStorefront(client(), { route: route() });
    await vi.waitFor(() => expect(storefront.cart.checkoutUrl.value).toBe(PLAIN));

    const event = click();
    expect(storefront.cart.goToCheckout(event)).toBe(false);

    expect(event.defaultPrevented).toBe(false);
    expect(calls).toEqual([]);
  });
});
