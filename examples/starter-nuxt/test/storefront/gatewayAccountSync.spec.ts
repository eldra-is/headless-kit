// @vitest-environment jsdom
//
// The gateway storefront end to end, the way a deployed site runs it: a browser with a kept cart
// and a saved wishlist signs in, and the session read is what moves both onto the account; signing
// out lets the cart go. `accountSync.spec.ts` proves the decisions against fakes; this proves the
// wiring: that the cart's token goes with the merge, the account's cart is taken up with its token, the
// wishlist's handles become product ids through the catalogue, and the kept cart is forgotten.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEldraClient, type EldraHttpRequest } from '@eldrajs/sdk';
import { createGatewayStorefront } from '../../app/storefront/gateway';
import type { StorefrontRoute, StorefrontSource } from '../../app/storefront/types';

const SCREEN = '0c0c0c0c-0000-4000-8000-000000000001';
const ACCOUNT = '0c0c0c0c-0000-4000-8000-000000000002';
const SIGNED_IN = {
  signedIn: true,
  user: { email: 'asta@example.is', firstName: 'Ásta', lastName: 'Jóns' },
  activeCustomer: { id: 'cust-1', name: 'Ásta Jóns', type: 'PERSON' },
  customers: [{ id: 'cust-1', name: 'Ásta Jóns', type: 'PERSON' }],
};

function route(): StorefrontRoute {
  return {
    path: '/',
    productHandle: null,
    collectionHandle: null,
    categorySlug: null,
    categoryPath: null,
    orderToken: null,
    query: null,
    page: 1,
    sort: null,
    columns: null,
    filters: {},
    setQuery: () => {},
  } as StorefrontRoute;
}

function cart(id: string, title: string): Record<string, unknown> {
  return {
    id,
    currency: 'ISK',
    items: [{ id: `line-${title}`, productId: 'p', variantId: 'v', quantity: 1, price: 10, title }],
    totals: { subtotal: 10, discount: 0, taxAmount: 0, total: 10 },
  };
}

const PRODUCTS = [
  { id: 'id-oak', slug: 'oak-stool' },
  { id: 'id-mug', slug: 'ash-mug' },
];

let requests: EldraHttpRequest[] = [];
let mergeAnswer: () => Record<string, unknown> = () => ({});

function answer(request: EldraHttpRequest): unknown {
  const url = new URL(request.url);
  const path = url.pathname.replace('/_eldra/api', '');
  if (path === '/account/v1/cart/merge') return mergeAnswer();
  if (path === '/account/v1/favourites' && request.method === 'GET') return { data: [] };
  if (path.startsWith('/account/v1/favourites/')) return { productId: 'x', addedAt: '' };
  if (path === `/shopping-cart/v1/cart/${SCREEN}`) return cart(SCREEN, 'screen');
  if (path === `/shopping-cart/v1/cart/${ACCOUNT}`) return cart(ACCOUNT, 'account');
  if (path === '/catalog/v1/products/list') {
    const filter = url.searchParams.getAll('filter').find((token) => token.includes(':in:')) ?? '';
    const [field, , values = ''] = filter.split(':');
    const wanted = values.split(',');
    return {
      data: PRODUCTS.filter((product) =>
        wanted.includes(field === 'slug' ? product.slug : product.id)
      ),
      meta: {},
    };
  }
  return {};
}

function storefront(): StorefrontSource {
  const client = createEldraClient({
    apiBaseUrl: 'https://shop.example/_eldra/api',
    orgId: 'org-1',
    retry: { attempts: 0 },
    httpClient: (async (request: EldraHttpRequest) => {
      requests.push(request);
      return answer(request);
    }) as never,
  });
  return createGatewayStorefront(client, { route: route(), account: { available: true } });
}

async function settle(): Promise<void> {
  for (let index = 0; index < 20; index += 1) await new Promise((resolve) => setTimeout(resolve));
}

beforeEach(() => {
  localStorage.clear();
  requests = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string) =>
      String(input).endsWith('/session')
        ? new Response(JSON.stringify(SIGNED_IN), {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          })
        : new Response(null, { status: 204 })
    )
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('the gateway storefront at sign-in and sign-out', () => {
  it('merges the kept cart with its token and adds the browser wishlist to the account', async () => {
    localStorage.setItem('eldra.cartId', SCREEN);
    localStorage.setItem(`eldra.cartAccessToken.${SCREEN}`, 'screen-token');
    localStorage.setItem('eldra.storefront.wishlist', JSON.stringify(['oak-stool', 'gone']));
    mergeAnswer = () => ({
      cart: cart(SCREEN, 'screen'),
      merged: true,
      paymentPending: false,
      leftOut: [],
    });
    const source = storefront();

    await source.account.loadSession();
    await settle();

    const merge = requests.find((request) => request.url.includes('/account/v1/cart/merge'))!;
    expect(JSON.parse(merge.body as string)).toEqual({ cartId: SCREEN });
    expect(merge.headers.get('X-Cart-Token')).toBe('screen-token');
    expect(merge.headers.get('X-Customer-Id')).toBe('cust-1');
    expect(localStorage.getItem('eldra.cartId')).toBe(SCREEN);
    expect(source.cart.lines.value.map((line) => line.title)).toEqual(['screen']);

    const puts = requests.filter((request) => request.method === 'PUT');
    expect(puts.map((request) => new URL(request.url).pathname)).toEqual([
      '/_eldra/api/account/v1/favourites/id-oak',
    ]);
    expect(source.wishlist.source.value).toBe('account');
    expect(source.wishlist.items.value).toEqual(['oak-stool']);
    expect(localStorage.getItem('eldra.storefront.wishlist')).toBe('[]');
  });

  it('takes up the account cart and its token on a browser that kept none', async () => {
    mergeAnswer = () => ({
      cart: { ...cart(ACCOUNT, 'account'), accessToken: 'account-token' },
      merged: false,
      paymentPending: false,
      leftOut: [],
    });
    const source = storefront();

    await source.account.loadSession();
    await settle();

    const merge = requests.find((request) => request.url.includes('/account/v1/cart/merge'))!;
    expect(JSON.parse(merge.body as string)).toEqual({});
    expect(merge.headers.has('X-Cart-Token')).toBe(false);
    expect(localStorage.getItem('eldra.cartId')).toBe(ACCOUNT);
    expect(localStorage.getItem(`eldra.cartAccessToken.${ACCOUNT}`)).toBe('account-token');
    expect(source.cart.lines.value.map((line) => line.title)).toEqual(['account']);
  });

  it('signing out forgets the account cart and its token, so the next add starts a guest cart', async () => {
    mergeAnswer = () => ({
      cart: { ...cart(ACCOUNT, 'account'), accessToken: 'account-token' },
      merged: false,
      paymentPending: false,
      leftOut: [],
    });
    const source = storefront();
    await source.account.loadSession();
    await settle();

    await expect(source.account.signOut()).resolves.toEqual({ ok: true, data: null });

    expect(localStorage.getItem('eldra.cartId')).toBeNull();
    expect(localStorage.getItem(`eldra.cartAccessToken.${ACCOUNT}`)).toBeNull();
    await settle();
    expect(source.cart.lines.value).toEqual([]);
    expect(source.wishlist.source.value).toBe('browser');
  });
});
