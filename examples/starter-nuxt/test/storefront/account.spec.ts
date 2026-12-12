// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import {
  createEldraAccountSession,
  createEldraClient,
  EldraHttpError,
  type EldraAccountSessionClient,
  type EldraHttpRequest,
} from '@eldrajs/sdk';
import {
  accountFailure,
  accountOrderHref,
  cardBrandName,
  cardExpiry,
  createGatewayAccount,
  mapOrderDetail,
  mapProfile,
  mapSalesOrderDetail,
} from '../../app/storefront/account';

const SIGNED_IN = {
  signedIn: true,
  user: { email: 'a@example.is', firstName: 'Ásta', lastName: 'Jóns' },
  activeCustomer: { id: 'cust-2', name: 'Fyrirtæki ehf.', type: 'COMPANY', role: 'BUYER' },
  customers: [{ id: 'cust-2', name: 'Fyrirtæki ehf.', type: 'COMPANY', role: 'BUYER' }],
};

function sessions(overrides: Partial<EldraAccountSessionClient> = {}): EldraAccountSessionClient {
  return {
    loginUrl: createEldraAccountSession().loginUrl,
    session: vi.fn(async () => SIGNED_IN),
    logout: vi.fn(async () => undefined),
    setActiveCustomer: vi.fn(async () => undefined),
    checkoutHandoff: vi.fn(async () => 'h-code'),
    ...overrides,
  };
}

function gateway(answer: (request: EldraHttpRequest) => unknown) {
  const requests: EldraHttpRequest[] = [];
  const client = createEldraClient({
    apiBaseUrl: 'https://shop.example/_eldra/api',
    orgId: 'org-1',
    cartAccessTokens: false,
    httpClient: (async (request: EldraHttpRequest) => {
      requests.push(request);
      return answer(request);
    }) as never,
  });
  return { client, requests };
}

function problem(status: number, errorId: string, errors?: Record<string, unknown>): Response {
  return new Response(JSON.stringify({ status, errorId, ...(errors ? { errors } : {}) }), {
    status,
    headers: { 'Content-Type': 'application/problem+json' },
  });
}

describe('createGatewayAccount', () => {
  it('is unavailable without the router: no session read, every call refused', async () => {
    const session = sessions();
    const { client, requests } = gateway(() => ({}));
    const account = createGatewayAccount(client, {
      available: false,
      locale: () => 'is-IS',
      session,
    });

    await expect(account.loadSession()).resolves.toBeNull();
    await expect(account.profile()).resolves.toEqual({ ok: false, reason: 'unavailable' });
    expect(session.session).not.toHaveBeenCalled();
    expect(requests).toHaveLength(0);
  });

  it('marks sign-in unavailable when the shop has no session route, never as a failure', async () => {
    const outcomes: Array<[string, () => Promise<never | null>, boolean]> = [
      ['a 404 (no router, or no customer accounts)', async () => null, true],
      [
        'FEATURE_DISABLED',
        async () => {
          throw new EldraHttpError(problem(403, 'FEATURE_DISABLED'), {
            errorId: 'FEATURE_DISABLED',
          });
        },
        true,
      ],
      [
        'a 503',
        async () => {
          throw new EldraHttpError(problem(503, 'SESSION_UNAVAILABLE'), {});
        },
        true,
      ],
      [
        'a network failure',
        async () => {
          throw new TypeError('Failed to fetch');
        },
        false,
      ],
    ];
    for (const [label, answer, unavailable] of outcomes) {
      const { client } = gateway(() => ({}));
      const account = createGatewayAccount(client, {
        available: true,
        locale: () => 'is-IS',
        session: sessions({ session: vi.fn(answer) }),
      });
      await expect(account.loadSession(), label).resolves.toBeNull();
      expect(account.signInUnavailable.value, label).toBe(unavailable);
      expect(account.session.value, label).toBeNull();
    }
  });

  it('reads the session once and acts for its active customer', async () => {
    const session = sessions();
    const { client, requests } = gateway(() => ({ data: [], meta: { page: 1, totalPages: 0 } }));
    const account = createGatewayAccount(client, {
      available: true,
      locale: () => 'is-IS',
      session,
    });

    await Promise.all([account.loadSession(), account.loadSession()]);
    await account.orders('SALES_ORDER', 2);

    expect(session.session).toHaveBeenCalledOnce();
    expect(account.session.value?.activeCustomer?.id).toBe('cust-2');
    expect(requests[0]!.url).toBe(
      'https://shop.example/_eldra/api/account/v1/orders?kind=SALES_ORDER&page=2&pageSize=10'
    );
    expect(requests[0]!.headers.get('X-Customer-Id')).toBe('cust-2');
  });

  it("lists this site's orders, and a business customer's sales orders whole (WS-1919)", async () => {
    const { client, requests } = gateway(() => ({ data: [], meta: { page: 1, totalPages: 0 } }));
    const account = createGatewayAccount(client, {
      available: true,
      locale: () => 'is-IS',
      session: sessions(),
    });

    await account.orders('ORDER', 1);
    await account.orders('SALES_ORDER', 1);

    expect(requests[0]!.url).toBe(
      'https://shop.example/_eldra/api/account/v1/orders?kind=ORDER&page=1&pageSize=10&site=CURRENT'
    );
    expect(requests[1]!.url).toBe(
      'https://shop.example/_eldra/api/account/v1/orders?kind=SALES_ORDER&page=1&pageSize=10'
    );
  });

  it('reads a sales order through the sales order route', async () => {
    const { client, requests } = gateway(() => ({ id: 'so-1', orderNumber: 9, lines: [] }));
    const account = createGatewayAccount(client, {
      available: true,
      locale: () => 'en-US',
      session: sessions(),
    });

    const result = await account.order('so-1', 'SALES_ORDER');
    expect(requests[0]!.url).toBe('https://shop.example/_eldra/api/sales-order/v1/so-1');
    expect(result).toMatchObject({ ok: true, data: { kind: 'SALES_ORDER', number: '9' } });
  });

  it('turns refusals into reasons, and a 401 into a signed-out session', async () => {
    let next: Response = problem(401, 'SHOP_TOKEN_INVALID');
    const client = createEldraClient({
      apiBaseUrl: 'https://shop.example/_eldra/api',
      orgId: 'org-1',
      cartAccessTokens: false,
      retry: { attempts: 0 },
      fetch: (async () => next.clone()) as typeof fetch,
    });
    const account = createGatewayAccount(client, {
      available: true,
      locale: () => 'en-US',
      session: sessions(),
    });
    await account.loadSession();

    await expect(account.profile()).resolves.toEqual({
      ok: false,
      reason: 'signed-out',
      errorId: 'SHOP_TOKEN_INVALID',
    });
    expect(account.session.value?.signedIn).toBe(false);

    next = problem(400, 'ACCOUNT_PROFILE_INVALID', { field: 'phone' });
    await expect(account.updateProfile({ phone: 'x' })).resolves.toEqual({
      ok: false,
      reason: 'invalid',
      errorId: 'ACCOUNT_PROFILE_INVALID',
      field: 'phone',
    });
    next = problem(429, 'ACCOUNT_MAIL_TOO_SOON');
    await expect(account.requestPasswordMail()).resolves.toMatchObject({ reason: 'too-soon' });
    next = problem(409, 'ACCOUNT_DELETE_BUSINESS_LOGIN');
    await expect(account.deleteAccount()).resolves.toMatchObject({
      reason: 'conflict',
      errorId: 'ACCOUNT_DELETE_BUSINESS_LOGIN',
    });
    next = problem(403, 'FEATURE_DISABLED');
    await expect(account.addresses()).resolves.toMatchObject({ reason: 'unavailable' });
  });

  it('reads a sign-in too old to delete as reauth, never as signed out', async () => {
    let next: Response = problem(403, 'SHOP_REAUTH_REQUIRED', { maxAgeSeconds: 900 });
    const client = createEldraClient({
      apiBaseUrl: 'https://shop.example/_eldra/api',
      orgId: 'org-1',
      cartAccessTokens: false,
      retry: { attempts: 0 },
      fetch: (async () => next.clone()) as typeof fetch,
    });
    const account = createGatewayAccount(client, {
      available: true,
      locale: () => 'is-IS',
      session: sessions(),
    });
    await account.loadSession();

    await expect(account.deleteAccount()).resolves.toEqual({
      ok: false,
      reason: 'reauth',
      errorId: 'SHOP_REAUTH_REQUIRED',
    });
    await expect(account.deleteCard('card-1')).resolves.toMatchObject({ reason: 'reauth' });
    expect(account.session.value?.signedIn).toBe(true);

    // A 403 that signing in again does not cure stays forbidden.
    next = problem(403, 'SHOP_SESSION_CHECKOUT_ONLY');
    await expect(account.deleteCard('card-1')).resolves.toMatchObject({ reason: 'forbidden' });
    expect(accountFailure(new Error('SHOP_REAUTH_REQUIRED'))).toEqual({
      ok: false,
      reason: 'failed',
    });
  });

  it('signs in again in the page’s language, with the person’s email', async () => {
    const { client } = gateway(() => undefined);
    const account = createGatewayAccount(client, {
      available: true,
      locale: () => 'is-IS',
      session: sessions(),
    });
    expect(account.reauthHref('/account', 'a@example.is')).toBe(
      '/_eldra/account/login?returnTo=%2Faccount&reauth=1&email=a%40example.is&locale=is-IS'
    );
    expect(account.reauthHref('https://evil.example/')).toBe(
      '/_eldra/account/login?returnTo=%2F&reauth=1&locale=is-IS'
    );
  });

  it('lists and removes saved cards as the person, never for a customer', async () => {
    const { client, requests } = gateway((request) =>
      request.method === 'GET'
        ? {
            data: [
              {
                id: 'c-1',
                brand: 'VISA',
                last4: '1111',
                expiryMonth: 3,
                expiryYear: 2030,
                createdAt: '2026-12-11T10:00:00Z',
              },
              { id: 'c-2', brand: '', last4: '', expiryMonth: 0, expiryYear: 0 },
            ],
          }
        : undefined
    );
    const account = createGatewayAccount(client, {
      available: true,
      locale: () => 'is-IS',
      session: sessions(),
    });
    await account.loadSession();

    await expect(account.cards()).resolves.toEqual({
      ok: true,
      data: [
        { id: 'c-1', brand: 'VISA', last4: '1111', expiryMonth: 3, expiryYear: 2030 },
        { id: 'c-2', brand: '', last4: '', expiryMonth: 0, expiryYear: 0 },
      ],
    });
    await expect(account.deleteCard('c-1')).resolves.toEqual({ ok: true, data: null });
    expect(requests.map((request) => `${request.method} ${request.url}`)).toEqual([
      'GET https://shop.example/_eldra/api/account/v1/cards',
      'DELETE https://shop.example/_eldra/api/account/v1/cards/c-1',
    ]);
    expect(requests.every((request) => request.headers.get('X-Customer-Id') === null)).toBe(true);
  });

  it('keeps the errorId of a card removal the provider refused or that found nothing', async () => {
    let next: Response = problem(503, 'PAYMENT_SAVED_CARD_PROVIDER_UNAVAILABLE');
    const client = createEldraClient({
      apiBaseUrl: 'https://shop.example/_eldra/api',
      orgId: 'org-1',
      cartAccessTokens: false,
      retry: { attempts: 0 },
      fetch: (async () => next.clone()) as typeof fetch,
    });
    const account = createGatewayAccount(client, {
      available: true,
      locale: () => 'en-US',
      session: sessions(),
    });

    await expect(account.deleteCard('c-1')).resolves.toMatchObject({
      ok: false,
      errorId: 'PAYMENT_SAVED_CARD_PROVIDER_UNAVAILABLE',
    });
    next = problem(404, 'PAYMENT_SAVED_CARD_NOT_FOUND');
    await expect(account.deleteCard('c-1')).resolves.toMatchObject({
      ok: false,
      reason: 'not-found',
      errorId: 'PAYMENT_SAVED_CARD_NOT_FOUND',
    });
  });

  it('lists, keeps and removes favourites as the person, never for a customer', async () => {
    const { client, requests } = gateway((request) => {
      if (request.method === 'GET')
        return {
          data: [
            { productId: 'p-1', variantId: 'v-1', addedAt: '2026-12-12T10:00:00Z' },
            { productId: 'p-2', addedAt: '2026-12-11T10:00:00Z' },
          ],
        };
      if (request.method === 'PUT') return { productId: 'p-3', addedAt: '2026-12-12T11:00:00Z' };
      return undefined;
    });
    const account = createGatewayAccount(client, {
      available: true,
      locale: () => 'is-IS',
      session: sessions(),
    });
    await account.loadSession();

    await expect(account.favourites()).resolves.toEqual({
      ok: true,
      data: [
        { productId: 'p-1', variantId: 'v-1', addedAt: '2026-12-12T10:00:00Z' },
        { productId: 'p-2', variantId: null, addedAt: '2026-12-11T10:00:00Z' },
      ],
    });
    await expect(account.addFavourite('p-3')).resolves.toEqual({
      ok: true,
      data: { productId: 'p-3', variantId: null, addedAt: '2026-12-12T11:00:00Z' },
    });
    await account.addFavourite('p-4', 'v-4');
    await expect(account.removeFavourite('p-1')).resolves.toEqual({ ok: true, data: null });

    expect(requests.map((request) => `${request.method} ${request.url}`)).toEqual([
      'GET https://shop.example/_eldra/api/account/v1/favourites',
      'PUT https://shop.example/_eldra/api/account/v1/favourites/p-3',
      'PUT https://shop.example/_eldra/api/account/v1/favourites/p-4',
      'DELETE https://shop.example/_eldra/api/account/v1/favourites/p-1',
    ]);
    expect(requests[1]!.body).toBeUndefined();
    expect(JSON.parse(requests[2]!.body as string)).toEqual({ variantId: 'v-4' });
    expect(requests.every((request) => request.headers.get('X-Customer-Id') === null)).toBe(true);
  });

  it('keeps the errorId and the limit of a favourite refused on a full list', async () => {
    const client = createEldraClient({
      apiBaseUrl: 'https://shop.example/_eldra/api',
      orgId: 'org-1',
      cartAccessTokens: false,
      retry: { attempts: 0 },
      fetch: (async () => problem(409, 'ACCOUNT_FAVOURITE_LIMIT', { limit: 500 })) as typeof fetch,
    });
    const account = createGatewayAccount(client, {
      available: true,
      locale: () => 'en-US',
      session: sessions(),
    });

    await expect(account.addFavourite('p-1')).resolves.toEqual({
      ok: false,
      reason: 'conflict',
      errorId: 'ACCOUNT_FAVOURITE_LIMIT',
      limit: 500,
    });
  });

  it('merges the cart for the active customer, in the page’s language', async () => {
    const { client, requests } = gateway(() => ({
      cart: { id: 'cart-1', items: [] },
      merged: true,
      paymentPending: false,
      leftOut: [
        {
          productId: 'p-1',
          variantId: 'v-1',
          quantity: 2,
          title: 'Eikarkollur',
          reason: 'INSUFFICIENT_STOCK',
        },
      ],
    }));
    const account = createGatewayAccount(client, {
      available: true,
      locale: () => 'is-IS',
      session: sessions(),
    });
    await account.loadSession();

    await expect(account.mergeCart('cart-1')).resolves.toEqual({
      ok: true,
      data: {
        cartId: 'cart-1',
        merged: true,
        paymentPending: false,
        leftOut: [
          {
            productId: 'p-1',
            variantId: 'v-1',
            quantity: 2,
            title: 'Eikarkollur',
            reason: 'INSUFFICIENT_STOCK',
          },
        ],
      },
    });
    await account.mergeCart(null);

    expect(requests.map((request) => `${request.method} ${request.url}`)).toEqual([
      'POST https://shop.example/_eldra/api/account/v1/cart/merge?locale=is-IS',
      'POST https://shop.example/_eldra/api/account/v1/cart/merge?locale=is-IS',
    ]);
    expect(JSON.parse(requests[0]!.body as string)).toEqual({ cartId: 'cart-1' });
    expect(JSON.parse(requests[1]!.body as string)).toEqual({});
    expect(requests.every((request) => request.headers.get('X-Customer-Id') === 'cust-2')).toBe(
      true
    );
  });

  it('reads an account with no cart, and keeps the errorId of a merge refused', async () => {
    let next: Response = new Response(
      JSON.stringify({ merged: false, paymentPending: false, leftOut: [] }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
    const client = createEldraClient({
      apiBaseUrl: 'https://shop.example/_eldra/api',
      orgId: 'org-1',
      cartAccessTokens: false,
      retry: { attempts: 0 },
      fetch: (async () => next.clone()) as typeof fetch,
    });
    const account = createGatewayAccount(client, {
      available: true,
      locale: () => 'en-US',
      session: sessions(),
    });

    await expect(account.mergeCart(null)).resolves.toEqual({
      ok: true,
      data: { cartId: null, merged: false, paymentPending: false, leftOut: [] },
    });
    next = problem(403, 'CART_ACCESS_DENIED');
    await expect(account.mergeCart('cart-1')).resolves.toMatchObject({
      ok: false,
      reason: 'forbidden',
      errorId: 'CART_ACCESS_DENIED',
    });
    next = problem(503, 'CART_MERGE_UNAVAILABLE');
    await expect(account.mergeCart('cart-1')).resolves.toMatchObject({
      ok: false,
      reason: 'unavailable',
      errorId: 'CART_MERGE_UNAVAILABLE',
    });
  });

  it('words a card brand and its expiry', () => {
    expect(cardBrandName('VISA')).toBe('Visa');
    expect(cardBrandName('MASTERCARD')).toBe('Mastercard');
    expect(cardBrandName('AMERICAN_EXPRESS')).toBe('American Express');
    expect(cardBrandName('DINERS_CLUB')).toBe('Diners Club');
    expect(cardBrandName('UNIONPAY')).toBe('UnionPay');
    // A provider's own code, a value this theme does not know, or none: the caller's "Card".
    expect(cardBrandName('VI')).toBeNull();
    expect(cardBrandName('visa')).toBeNull();
    expect(cardBrandName('NEW_SCHEME')).toBeNull();
    expect(cardBrandName('toString')).toBeNull();
    expect(cardBrandName('')).toBeNull();
    expect(cardExpiry({ expiryMonth: 3, expiryYear: 2030 })).toBe('03/2030');
    expect(cardExpiry({ expiryMonth: 0, expiryYear: 2030 })).toBeNull();
    expect(cardExpiry({ expiryMonth: 12, expiryYear: 0 })).toBeNull();
    expect(cardExpiry({ expiryMonth: 13, expiryYear: 2030 })).toBeNull();
  });

  it('signs in in the page’s language and signs out through the session routes', async () => {
    let locale = 'is-IS';
    const session = sessions();
    const { client } = gateway(() => undefined);
    const account = createGatewayAccount(client, {
      available: true,
      locale: () => locale,
      session,
    });
    await account.loadSession();

    expect(account.signInHref('/account')).toBe(
      '/_eldra/account/login?returnTo=%2Faccount&locale=is-IS'
    );
    locale = 'en-US';
    expect(account.signInHref('/account-orders')).toBe(
      '/_eldra/account/login?returnTo=%2Faccount-orders&locale=en-US'
    );
    expect('register' in account).toBe(false);
    await expect(account.signOut()).resolves.toEqual({ ok: true, data: null });
    expect(session.logout).toHaveBeenCalledOnce();
    expect(account.session.value?.signedIn).toBe(false);
  });
});

describe('createGatewayAccount().checkoutHandoff', () => {
  it('asks for a code only for a session it knows is signed in', async () => {
    const session = sessions();
    const { client } = gateway(() => ({}));
    const account = createGatewayAccount(client, {
      available: true,
      locale: () => 'is-IS',
      session,
    });
    const controller = new AbortController();

    await expect(account.checkoutHandoff('cart-1')).resolves.toBeNull();
    expect(session.checkoutHandoff).not.toHaveBeenCalled();

    await account.loadSession();
    await expect(account.checkoutHandoff('cart-1', { signal: controller.signal })).resolves.toBe(
      'h-code'
    );
    expect(session.checkoutHandoff).toHaveBeenCalledWith('cart-1', { signal: controller.signal });
  });

  it('asks for nothing for a signed-out visitor or where nobody signs in', async () => {
    const signedOut = sessions({ session: vi.fn(async () => ({ signedIn: false }) as never) });
    const { client } = gateway(() => ({}));
    const visitor = createGatewayAccount(client, {
      available: true,
      locale: () => 'is-IS',
      session: signedOut,
    });
    await visitor.loadSession();
    await expect(visitor.checkoutHandoff('cart-1')).resolves.toBeNull();
    expect(signedOut.checkoutHandoff).not.toHaveBeenCalled();

    const noRouter = sessions();
    const unavailable = createGatewayAccount(client, {
      available: false,
      locale: () => 'is-IS',
      session: noRouter,
    });
    await unavailable.loadSession();
    await expect(unavailable.checkoutHandoff('cart-1')).resolves.toBeNull();
    expect(noRouter.checkoutHandoff).not.toHaveBeenCalled();
  });
});

describe('mapProfile', () => {
  const me = { user: { email: 'a@example.is', firstName: 'Ásta', lastName: 'Jóns' } };

  it('reads how the login signs in', () => {
    expect(mapProfile({ ...me, signInMethod: 'CODE' }).signInMethod).toBe('CODE');
    expect(mapProfile({ ...me, signInMethod: 'PASSWORD' }).signInMethod).toBe('PASSWORD');
  });

  it('reads a platform that does not say, or says something else, as not knowing', () => {
    expect(mapProfile(me).signInMethod).toBeNull();
    expect(mapProfile({ ...me, signInMethod: 'code' }).signInMethod).toBeNull();
    expect(mapProfile({ ...me, signInMethod: 1 }).signInMethod).toBeNull();
  });
});

describe('the account order mappers', () => {
  it('maps a web order, leaving shipping out of a till sale', () => {
    const order = mapOrderDetail({
      id: 'o-1',
      orderNumber: 12,
      channel: 'POS',
      placedAt: '2026-10-01T10:00:00Z',
      currency: 'ISK',
      status: 'PAID',
      subtotalAmount: 1000,
      discountAmount: 0,
      shippingAmount: 0,
      taxAmount: 194,
      totalAmount: 1000,
      lines: [
        {
          productId: 'p',
          productName: 'Kaffi',
          sku: 'K1',
          quantity: 2,
          unitPrice: 500,
          discountAmount: 0,
          finalPrice: 1000,
        },
      ],
    });
    expect(order.totals.shipping).toBeNull();
    expect(order.address).toEqual([]);
    expect(order.lines[0]).toMatchObject({ title: 'Kaffi', quantity: 2, lineTotal: 1000 });
  });

  it('maps a web order’s address and delivery', () => {
    const order = mapOrderDetail({
      id: 'o-2',
      orderNumber: 13,
      channel: 'ONLINE_STORE',
      shippingAddress: {
        name: 'Ásta',
        address: 'Laugavegur 1',
        postalCode: '101',
        town: 'Reykjavík',
      },
      delivery: { kind: 'PICKUP_POINT', carrier: 'Dropp', place: 'Kringlan' },
      lines: [],
    });
    expect(order.address).toEqual(['Ásta', 'Laugavegur 1', '101 Reykjavík']);
    expect(order.delivery).toEqual({ kind: 'PICKUP_POINT', carrier: 'Dropp', place: 'Kringlan' });
  });

  it('maps a sales order with its purchase order number', () => {
    const order = mapSalesOrderDetail({
      id: 'so-1',
      orderNumber: 5,
      salesStatus: 'OPEN',
      purchaseOrderNumber: 'PO-1',
      currency: 'ISK',
      subtotalAmount: 100,
      taxAmount: 24,
      totalAmount: 124,
      delivery: { name: 'Lager', address: 'Höfði 2', postalCode: '110', town: 'Reykjavík' },
      lines: [
        { lineId: 'l1', sku: 'S', title: 'Kassi', quantity: 1, unitPrice: 100, finalPrice: 100 },
      ],
    });
    expect(order).toMatchObject({
      kind: 'SALES_ORDER',
      channel: 'ON_ACCOUNT',
      status: 'OPEN',
      reference: 'PO-1',
      address: ['Lager', 'Höfði 2', '110 Reykjavík'],
    });
  });

  it('links an order to its page, naming a sales order’s kind', () => {
    expect(accountOrderHref({ id: 'o 1', kind: 'ORDER' })).toBe('/account-order?id=o+1');
    expect(accountOrderHref({ id: 'so-1', kind: 'SALES_ORDER' })).toBe(
      '/account-order?id=so-1&kind=SALES_ORDER'
    );
  });
});
