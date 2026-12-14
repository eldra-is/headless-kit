import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import {
  createEldraAccountSession,
  createEldraClient,
  EldraHttpError,
  isEldraError,
  isReauthRequired,
  safeReturnTo,
  withCheckoutHandoff,
} from '../index';
import type { EldraHttpRequest } from '../index';
import { toAccountSession } from '../session';
import { createCartAccessTokens } from '../storage';
import { stubHttpClient } from './support';

function recording(response: unknown = {}) {
  const requests: EldraHttpRequest[] = [];
  const client = createEldraClient({
    apiBaseUrl: 'https://api.example.test/api',
    orgId: 'org-123',
    cartAccessTokens: false,
    httpClient: stubHttpClient((request) => {
      requests.push(request);
      return response;
    }),
  });
  return { client, requests };
}

describe('client.account', () => {
  it('reads and changes the profile at /account/v1/me', async () => {
    const { client, requests } = recording({ user: { email: 'a@example.test' }, customers: [] });

    await client.account.me();
    await client.account.updateMe({ firstName: 'Ásta', phone: '' });
    await client.account.deleteMe();

    expect(requests.map((request) => `${request.method} ${request.url}`)).toEqual([
      'GET https://api.example.test/api/account/v1/me',
      'PATCH https://api.example.test/api/account/v1/me',
      'DELETE https://api.example.test/api/account/v1/me',
    ]);
    expect(JSON.parse(requests[1]!.body as string)).toEqual({ firstName: 'Ásta', phone: '' });
    expect(requests.every((request) => request.headers.get('X-Org-Id') === 'org-123')).toBe(true);
  });

  it('manages addresses, escaping the id', async () => {
    const { client, requests } = recording({ data: [] });

    await client.account.addresses();
    await client.account.createAddress({ name: 'Home', city: 'Reykjavík' });
    await client.account.updateAddress('a/1', { isDefault: true });
    await client.account.deleteAddress('a/1');

    expect(requests.map((request) => `${request.method} ${request.url}`)).toEqual([
      'GET https://api.example.test/api/account/v1/addresses',
      'POST https://api.example.test/api/account/v1/addresses',
      'PATCH https://api.example.test/api/account/v1/addresses/a%2F1',
      'DELETE https://api.example.test/api/account/v1/addresses/a%2F1',
    ]);
    expect(JSON.parse(requests[2]!.body as string)).toEqual({ isDefault: true });
  });

  it('keeps data entries, escaping the id and acting for the active customer', async () => {
    const { client, requests } = recording({ items: [], revealed: false });
    const as = { headers: { 'X-Customer-Id': 'cust-1' } };

    await client.account.dataEntries(as);
    await client.account.createDataEntry(
      { typeKey: 'pet', label: 'Rex', values: { name: 'Rex' }, consent: { noticeVersion: 'v1' } },
      as
    );
    await client.account.updateDataEntry('e/1', { values: { name: null } }, as);
    await client.account.removeDataEntry('e/1', as);
    await client.account.dataConsentNotice({ locale: 'is-IS' }, as);
    await client.account.dataConsentNotice(undefined, as);

    expect(requests.map((request) => `${request.method} ${request.url}`)).toEqual([
      'GET https://api.example.test/api/account/v1/data',
      'POST https://api.example.test/api/account/v1/data',
      'PATCH https://api.example.test/api/account/v1/data/e%2F1',
      'DELETE https://api.example.test/api/account/v1/data/e%2F1',
      'GET https://api.example.test/api/account/v1/data/consent-notice?locale=is-IS',
      'GET https://api.example.test/api/account/v1/data/consent-notice',
    ]);
    expect(JSON.parse(requests[1]!.body as string)).toEqual({
      typeKey: 'pet',
      label: 'Rex',
      values: { name: 'Rex' },
      consent: { noticeVersion: 'v1' },
    });
    expect(JSON.parse(requests[2]!.body as string)).toEqual({ values: { name: null } });
    expect(requests.every((request) => request.headers.get('X-Customer-Id') === 'cust-1')).toBe(
      true
    );
  });

  it('reads the shop data type definitions', async () => {
    const { client, requests } = recording({ data: [] });

    await client.dataTypes({ usedOn: 'ACCOUNTS', locale: 'is-IS' });
    await client.dataTypes();

    expect(requests.map((request) => request.url)).toEqual([
      'https://api.example.test/api/customer/v1/data-types?usedOn=ACCOUNTS&locale=is-IS',
      'https://api.example.test/api/customer/v1/data-types',
    ]);
  });

  it('lists saved cards and removes one, escaping the id', async () => {
    const { client, requests } = recording({ data: [] });

    await expect(client.account.cards()).resolves.toEqual({ data: [] });
    await expect(client.account.deleteCard('c/1')).resolves.toBeUndefined();

    expect(requests.map((request) => `${request.method} ${request.url}`)).toEqual([
      'GET https://api.example.test/api/account/v1/cards',
      'DELETE https://api.example.test/api/account/v1/cards/c%2F1',
    ]);
    expect(requests[1]!.body).toBeUndefined();
  });

  it('rejects a card the provider kept with its errorId, so a caller can say try again', async () => {
    const client = createEldraClient({
      apiBaseUrl: 'https://api.example.test/api',
      orgId: 'org-123',
      retry: { attempts: 0 },
      fetch: (async () =>
        new Response(
          JSON.stringify({ status: 503, errorId: 'PAYMENT_SAVED_CARD_PROVIDER_UNAVAILABLE' }),
          { status: 503, headers: { 'Content-Type': 'application/problem+json' } }
        )) as typeof fetch,
    });

    const error = await client.account.deleteCard('c-1').catch((caught: unknown) => caught);

    expect(isEldraError(error, 'PAYMENT_SAVED_CARD_PROVIDER_UNAVAILABLE')).toBe(true);
    expect((error as EldraHttpError).status).toBe(503);
  });

  it('lists, keeps and removes favourites, escaping the product id', async () => {
    const { client, requests } = recording({ data: [] });

    await expect(client.account.favourites()).resolves.toEqual({ data: [] });
    await client.account.addFavourite('p/1', { variantId: 'v-1' });
    await client.account.addFavourite('p-2');
    await expect(client.account.deleteFavourite('p/1')).resolves.toBeUndefined();

    expect(requests.map((request) => `${request.method} ${request.url}`)).toEqual([
      'GET https://api.example.test/api/account/v1/favourites',
      'PUT https://api.example.test/api/account/v1/favourites/p%2F1',
      'PUT https://api.example.test/api/account/v1/favourites/p-2',
      'DELETE https://api.example.test/api/account/v1/favourites/p%2F1',
    ]);
    expect(JSON.parse(requests[1]!.body as string)).toEqual({ variantId: 'v-1' });
    expect(requests[2]!.body).toBeUndefined();
    expect(requests[3]!.body).toBeUndefined();
  });

  it('rejects a new favourite on a full list with its errorId and limit', async () => {
    const client = createEldraClient({
      apiBaseUrl: 'https://api.example.test/api',
      orgId: 'org-123',
      retry: { attempts: 0 },
      fetch: (async () =>
        new Response(
          JSON.stringify({
            status: 409,
            errorId: 'ACCOUNT_FAVOURITE_LIMIT',
            errors: { limit: 500 },
          }),
          { status: 409, headers: { 'Content-Type': 'application/problem+json' } }
        )) as typeof fetch,
    });

    const error = await client.account.addFavourite('p-1').catch((caught: unknown) => caught);

    expect(isEldraError(error, 'ACCOUNT_FAVOURITE_LIMIT')).toBe(true);
    if (isEldraError(error, 'ACCOUNT_FAVOURITE_LIMIT')) expect(error.errors?.limit).toBe(500);
  });

  describe('mergeCart', () => {
    const cartId = '7b1c4f0e-0000-4000-8000-000000000001';

    function merging(answer: unknown, held: Record<string, string> = {}) {
      const store = new Map(Object.entries(held));
      const cartAccessTokens = createCartAccessTokens({
        storage: {
          getItem: (key) => store.get(key) ?? null,
          setItem: (key, value) => void store.set(key, value),
          removeItem: (key) => void store.delete(key),
        },
        keyPrefix: '',
      });
      const requests: EldraHttpRequest[] = [];
      const client = createEldraClient({
        apiBaseUrl: 'https://api.example.test/api',
        orgId: 'org-123',
        cartAccessTokens,
        httpClient: stubHttpClient((request) => {
          requests.push(request);
          return answer;
        }),
      });
      return { client, requests, store };
    }

    it('merges the cart on screen with the token this client kept for it', async () => {
      const answer = { cart: { id: cartId }, merged: true, paymentPending: false, leftOut: [] };
      const { client, requests } = merging(answer, { [cartId]: 'kept-token' });

      await expect(
        client.account.mergeCart(
          { cartId, locale: 'is-IS' },
          { headers: { 'X-Customer-Id': 'cust-1' } }
        )
      ).resolves.toEqual(answer);

      expect(requests[0]!.method).toBe('POST');
      expect(requests[0]!.url).toBe(
        'https://api.example.test/api/account/v1/cart/merge?locale=is-IS'
      );
      expect(JSON.parse(requests[0]!.body as string)).toEqual({ cartId });
      expect(requests[0]!.headers.get('X-Cart-Token')).toBe('kept-token');
      expect(requests[0]!.headers.get('X-Customer-Id')).toBe('cust-1');
    });

    it('sends the token it is given over the one it kept', async () => {
      const { client, requests } = merging({}, { [cartId]: 'kept-token' });

      await client.account.mergeCart({ cartId, cartToken: 'given-token' });

      expect(requests[0]!.headers.get('X-Cart-Token')).toBe('given-token');
    });

    it('asks for the account cart with no cart and no token, and keeps the token it answers', async () => {
      const { client, requests, store } = merging({
        cart: { id: cartId, accessToken: 'new-token' },
        merged: false,
        paymentPending: false,
        leftOut: [],
      });

      await client.account.mergeCart();

      expect(requests[0]!.url).toBe('https://api.example.test/api/account/v1/cart/merge');
      expect(JSON.parse(requests[0]!.body as string)).toEqual({});
      expect(requests[0]!.headers.has('X-Cart-Token')).toBe(false);
      expect(store.get(cartId)).toBe('new-token');
    });

    it('keeps nothing when the account has no cart', async () => {
      const { client, store } = merging({ merged: false, paymentPending: false, leftOut: [] });

      await expect(client.account.mergeCart()).resolves.toEqual({
        merged: false,
        paymentPending: false,
        leftOut: [],
      });
      expect(store.size).toBe(0);
    });

    it('rejects a cart that is not the customer’s with its errorId', async () => {
      const client = createEldraClient({
        apiBaseUrl: 'https://api.example.test/api',
        orgId: 'org-123',
        cartAccessTokens: false,
        retry: { attempts: 0 },
        fetch: (async () =>
          new Response(JSON.stringify({ status: 403, errorId: 'CART_ACCESS_DENIED' }), {
            status: 403,
            headers: { 'Content-Type': 'application/problem+json' },
          })) as typeof fetch,
      });

      const error = await client.account.mergeCart({ cartId }).catch((caught: unknown) => caught);

      expect(isEldraError(error, 'CART_ACCESS_DENIED')).toBe(true);
    });
  });

  it('lists orders by kind and page, and reads one', async () => {
    const { client, requests } = recording({ data: [], meta: {} });

    await client.account.orders({ kind: 'SALES_ORDER', page: 2, pageSize: 10 });
    await client.account.orders();
    await client.account.order('o-1');

    expect(requests.map((request) => request.url)).toEqual([
      'https://api.example.test/api/account/v1/orders?kind=SALES_ORDER&page=2&pageSize=10',
      'https://api.example.test/api/account/v1/orders',
      'https://api.example.test/api/account/v1/orders/o-1',
    ]);
  });

  it('posts the password mail and sign out everywhere with no body', async () => {
    const { client, requests } = recording(undefined);

    await expect(client.account.requestPasswordMail()).resolves.toBeUndefined();
    await expect(client.account.signOutEverywhere()).resolves.toBeUndefined();

    expect(requests.map((request) => `${request.method} ${request.url}`)).toEqual([
      'POST https://api.example.test/api/account/v1/password',
      'POST https://api.example.test/api/account/v1/sign-out-everywhere',
    ]);
    expect(requests.every((request) => request.body === undefined)).toBe(true);
  });

  it('passes a customer header through for a login that acts for several', async () => {
    const { client, requests } = recording({ data: [] });

    await client.account.addresses({ headers: { 'X-Customer-Id': 'cust-2' } });

    expect(requests[0]!.headers.get('X-Customer-Id')).toBe('cust-2');
  });

  it('rejects with the refusal’s errorId and detail', async () => {
    const client = createEldraClient({
      apiBaseUrl: 'https://api.example.test/api',
      orgId: 'org-123',
      retry: { attempts: 0 },
      fetch: (async () =>
        new Response(
          JSON.stringify({
            status: 400,
            errorId: 'ACCOUNT_PROFILE_INVALID',
            errors: { field: 'phone' },
          }),
          { status: 400, headers: { 'Content-Type': 'application/problem+json' } }
        )) as typeof fetch,
    });

    const error = await client.account.updateMe({ phone: 'x' }).catch((caught: unknown) => caught);

    expect(isEldraError(error, 'ACCOUNT_PROFILE_INVALID')).toBe(true);
    expect((error as EldraHttpError).errors).toEqual({ field: 'phone' });
  });
});

describe('a same-origin API base', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('resolves a path against the page in a browser', async () => {
    vi.stubGlobal('location', { origin: 'https://shop.example' });
    const urls: string[] = [];
    const client = createEldraClient({
      apiBaseUrl: '/_eldra/api',
      orgId: 'org-123',
      cartAccessTokens: false,
      httpClient: stubHttpClient((request) => {
        urls.push(request.url);
        return {};
      }),
    });

    await client.account.me();

    expect(urls).toEqual(['https://shop.example/_eldra/api/account/v1/me']);
  });

  it('refuses a path where there is no page to resolve it against', async () => {
    vi.stubGlobal('location', undefined);
    const client = createEldraClient({
      apiBaseUrl: '/_eldra/api',
      orgId: 'org-123',
      cartAccessTokens: false,
      httpClient: stubHttpClient(() => ({})),
    });

    await expect(client.account.me()).rejects.toThrow(/only a page in a browser/);
  });
});

describe('createEldraAccountSession', () => {
  function stubFetch(answer: (url: string, init: RequestInit) => Response) {
    const calls: Array<{ url: string; init: RequestInit }> = [];
    const fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      calls.push({ url, init: init ?? {} });
      return answer(url, init ?? {});
    }) as typeof globalThis.fetch;
    return { fetch, calls };
  }

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });

  it('builds the login URL with a same-site returnTo', () => {
    const session = createEldraAccountSession();
    expect(session.loginUrl('/account?tab=orders')).toBe(
      '/_eldra/account/login?returnTo=%2Faccount%3Ftab%3Dorders'
    );
    expect(session.loginUrl()).toBe('/_eldra/account/login?returnTo=%2F');
    expect(createEldraAccountSession({ origin: 'https://shop.example/' }).loginUrl('/x')).toBe(
      'https://shop.example/_eldra/account/login?returnTo=%2Fx'
    );
  });

  it('passes the email and the locale on to the sign-in page only when given', () => {
    const session = createEldraAccountSession();
    expect(session.loginUrl('/account', { email: ' a+b@example.test ', locale: 'is-IS' })).toBe(
      '/_eldra/account/login?returnTo=%2Faccount&email=a%2Bb%40example.test&locale=is-IS'
    );
    expect(session.loginUrl('/account', { locale: 'en-US' })).toBe(
      '/_eldra/account/login?returnTo=%2Faccount&locale=en-US'
    );
    expect(session.loginUrl('/account', { locale: ' is_IS ' })).toBe(
      '/_eldra/account/login?returnTo=%2Faccount&locale=is-IS'
    );
    expect(session.loginUrl('/account', { email: '  ', locale: '' })).toBe(
      '/_eldra/account/login?returnTo=%2Faccount'
    );
    expect(session.loginUrl('/account', { locale: '  ' })).toBe(
      '/_eldra/account/login?returnTo=%2Faccount'
    );
    expect(session.loginUrl('https://evil.example/', { email: 'a@example.test' })).toBe(
      '/_eldra/account/login?returnTo=%2F&email=a%40example.test'
    );
  });

  it('asks for a fresh sign-in only when told to', () => {
    const session = createEldraAccountSession();
    expect(
      session.loginUrl('/account', { reauth: true, email: 'a@example.test', locale: 'is-IS' })
    ).toBe(
      '/_eldra/account/login?returnTo=%2Faccount&reauth=1&email=a%40example.test&locale=is-IS'
    );
    expect(session.loginUrl('/account', { reauth: false })).toBe(
      '/_eldra/account/login?returnTo=%2Faccount'
    );
  });

  it('tells a sign-in too old for the action from the refusals signing in again does not cure', () => {
    const refusal = (status: number, errorId: string) =>
      new EldraHttpError(new Response(null, { status }), {
        status,
        errorId,
        errors: { maxAgeSeconds: 900 },
      });
    expect(isReauthRequired(refusal(403, 'SHOP_REAUTH_REQUIRED'))).toBe(true);
    expect(isReauthRequired(refusal(403, 'SHOP_SESSION_CHECKOUT_ONLY'))).toBe(false);
    expect(isReauthRequired(refusal(403, 'SHOP_CUSTOMER_NOT_MEMBER'))).toBe(false);
    expect(isReauthRequired(refusal(401, 'SHOP_REAUTH_REQUIRED'))).toBe(false);
    expect(isReauthRequired(new Error('SHOP_REAUTH_REQUIRED'))).toBe(false);
    expect(isReauthRequired(undefined)).toBe(false);
  });

  it('never returns a visitor anywhere but this site', () => {
    expect(safeReturnTo('https://evil.example/')).toBe('/');
    expect(safeReturnTo('//evil.example/')).toBe('/');
    expect(safeReturnTo('/\\evil.example')).toBe('/');
    expect(safeReturnTo('/a\nb')).toBe('/');
    expect(safeReturnTo(undefined)).toBe('/');
    expect(safeReturnTo(' /account ')).toBe('/account');
  });

  it('reads the session with the cookie and no cache', async () => {
    const { fetch, calls } = stubFetch(() =>
      json({
        signedIn: true,
        user: { email: 'a@example.test', firstName: 'Ásta', lastName: 'Jóns' },
        activeCustomer: { id: 'c-1', name: 'Ásta Jóns', type: 'PERSON' },
        customers: [{ id: 'c-1', name: 'Ásta Jóns', type: 'PERSON', role: 'ADMIN' }, { id: 1 }],
      })
    );

    const session = await createEldraAccountSession({ fetch }).session();

    expect(calls[0]!.url).toBe('/_eldra/account/session');
    expect(calls[0]!.init).toMatchObject({
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    });
    expect(session).toEqual({
      signedIn: true,
      user: { email: 'a@example.test', firstName: 'Ásta', lastName: 'Jóns' },
      activeCustomer: { id: 'c-1', name: 'Ásta Jóns', type: 'PERSON' },
      customers: [{ id: 'c-1', name: 'Ásta Jóns', type: 'PERSON', role: 'ADMIN' }],
    });
  });

  it('reads anything but a signed-in user as signed out', () => {
    const signedOut = { signedIn: false, user: null, activeCustomer: null, customers: [] };
    expect(toAccountSession({ signedIn: false })).toEqual(signedOut);
    expect(toAccountSession({ signedIn: true })).toEqual(signedOut);
    expect(toAccountSession({ signedIn: 'yes', user: { email: 'a' } })).toEqual(signedOut);
    expect(toAccountSession('<html>')).toEqual(signedOut);
  });

  it('posts logout and the active customer as JSON', async () => {
    const { fetch, calls } = stubFetch(() => new Response(null, { status: 204 }));
    const session = createEldraAccountSession({ fetch });

    await session.logout();
    await session.setActiveCustomer('c-2');

    expect(calls.map((call) => `${call.init.method} ${call.url}`)).toEqual([
      'POST /_eldra/account/logout',
      'POST /_eldra/account/active-customer',
    ]);
    expect(calls[0]!.init.body).toBeUndefined();
    expect(new Headers(calls[1]!.init.headers).get('Content-Type')).toBe('application/json');
    expect(JSON.parse(calls[1]!.init.body as string)).toEqual({ customerId: 'c-2' });
    expect(calls.every((call) => call.init.credentials === 'include')).toBe(true);
  });

  it('has no registration: a first sign-in by code creates the account', () => {
    expect('register' in createEldraAccountSession()).toBe(false);
  });

  it('answers null where this host signs nobody in', async () => {
    const notFound = stubFetch(
      () => new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain' } })
    );
    expect(await createEldraAccountSession({ fetch: notFound.fetch }).session()).toBeNull();

    // A static host with no router may answer every path with its HTML page.
    const html = stubFetch(
      () =>
        new Response('<!doctype html>', { status: 200, headers: { 'Content-Type': 'text/html' } })
    );
    expect(await createEldraAccountSession({ fetch: html.fetch }).session()).toBeNull();
  });

  it('rejects any other refusal with an EldraHttpError', async () => {
    const { fetch } = stubFetch(() => json({ errorId: 'SESSION_UNAVAILABLE' }, 503));

    const error = await createEldraAccountSession({ fetch })
      .session()
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(EldraHttpError);
    expect((error as EldraHttpError).status).toBe(503);
  });

  describe('checkoutHandoff', () => {
    const cartId = '7b1c4f0e-0000-4000-8000-000000000001';

    function tokens(entries: Record<string, string> = {}) {
      const store = new Map(Object.entries(entries));
      return createCartAccessTokens({
        storage: {
          getItem: (key) => store.get(key) ?? null,
          setItem: (key, value) => void store.set(key, value),
          removeItem: (key) => void store.delete(key),
        },
        keyPrefix: '',
      });
    }

    it('posts the cart with the cookie and the cart token, and answers the code', async () => {
      const { fetch, calls } = stubFetch(() =>
        json({ code: 'h-abc', expiresAt: '2026-12-11T12:01:00Z' })
      );
      const controller = new AbortController();

      const code = await createEldraAccountSession({
        fetch,
        cartAccessTokens: tokens({ [cartId]: 'cart-token' }),
      }).checkoutHandoff(cartId, { signal: controller.signal });

      expect(code).toBe('h-abc');
      expect(calls[0]!.url).toBe('/_eldra/account/handoff');
      expect(calls[0]!.init).toMatchObject({
        method: 'POST',
        credentials: 'include',
        cache: 'no-store',
        signal: controller.signal,
      });
      expect(JSON.parse(calls[0]!.init.body as string)).toEqual({ cartId });
      const headers = new Headers(calls[0]!.init.headers);
      expect(headers.get('Content-Type')).toBe('application/json');
      expect(headers.get('X-Cart-Token')).toBe('cart-token');
    });

    it('sends no cart token when the browser holds none, or when told to keep none', async () => {
      const held = stubFetch(() => json({ code: 'h-1' }));
      await createEldraAccountSession({
        fetch: held.fetch,
        cartAccessTokens: tokens(),
      }).checkoutHandoff(cartId);
      expect(new Headers(held.calls[0]!.init.headers).has('X-Cart-Token')).toBe(false);

      const none = stubFetch(() => json({ code: 'h-1' }));
      await createEldraAccountSession({
        fetch: none.fetch,
        cartAccessTokens: false,
      }).checkoutHandoff(cartId);
      expect(new Headers(none.calls[0]!.init.headers).has('X-Cart-Token')).toBe(false);
    });

    it('answers null when nobody is signed in or the host signs nobody in', async () => {
      const signedOut = stubFetch(() => json({ errorId: 'SHOP_SESSION_INVALID' }, 401));
      expect(
        await createEldraAccountSession({ fetch: signedOut.fetch }).checkoutHandoff(cartId)
      ).toBeNull();

      const noRouter = stubFetch(
        () => new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain' } })
      );
      expect(
        await createEldraAccountSession({ fetch: noRouter.fetch }).checkoutHandoff(cartId)
      ).toBeNull();
    });

    it('answers null for an answer that carries no usable code', async () => {
      for (const answer of [
        json({}),
        json({ code: '' }),
        json({ code: 42 }),
        json(null),
        json('h-abc'),
        new Response('<!doctype html>', { status: 200, headers: { 'Content-Type': 'text/html' } }),
      ]) {
        const { fetch } = stubFetch(() => answer);
        expect(await createEldraAccountSession({ fetch }).checkoutHandoff(cartId)).toBeNull();
      }
    });

    it('rejects any other refusal with an EldraHttpError', async () => {
      const { fetch } = stubFetch(() =>
        json({ status: 409, errorId: 'ACCOUNT_HANDOFF_CART_NOT_YOURS' }, 409)
      );

      const error = await createEldraAccountSession({ fetch })
        .checkoutHandoff(cartId)
        .catch((caught: unknown) => caught);

      expect(error).toBeInstanceOf(EldraHttpError);
      expect((error as EldraHttpError).status).toBe(409);
      expect((error as EldraHttpError).errorId).toBe('ACCOUNT_HANDOFF_CART_NOT_YOURS');
    });
  });
});

describe('withCheckoutHandoff', () => {
  const base = 'https://checkout.eldra.app/checkout/org-1/cart-1?lang=is-IS';

  it('adds the code after the cart token', () => {
    expect(withCheckoutHandoff(`${base}#t=tok%2Fen`, 'h-abc')).toBe(`${base}#t=tok%2Fen&h=h-abc`);
  });

  it('makes the fragment when the link carries no token', () => {
    expect(withCheckoutHandoff(base, 'h-abc')).toBe(`${base}#h=h-abc`);
    expect(withCheckoutHandoff(`${base}#`, 'h-abc')).toBe(`${base}#h=h-abc`);
  });

  it('encodes the code', () => {
    expect(withCheckoutHandoff(base, 'a&b=c#d e')).toBe(`${base}#h=a%26b%3Dc%23d%20e`);
  });

  it('replaces an earlier code, which the checkout would read first', () => {
    expect(withCheckoutHandoff(`${base}#h=old&t=tok`, 'new')).toBe(`${base}#t=tok&h=new`);
  });

  it('leaves the link as it was for a blank code', () => {
    expect(withCheckoutHandoff(`${base}#t=tok`, '')).toBe(`${base}#t=tok`);
  });

  it('works on a relative link', () => {
    expect(withCheckoutHandoff('/checkout/demo-cart', 'h-1')).toBe('/checkout/demo-cart#h=h-1');
  });
});

describe('typed refusals of the data entries', () => {
  it('types errors by each DATA_* id', () => {
    const error: unknown = null;
    if (isEldraError(error, 'DATA_TYPE_VALUES_INVALID')) {
      expectTypeOf(error.errors?.fields).toEqualTypeOf<Record<string, string> | undefined>();
    }
    if (isEldraError(error, 'DATA_ENTRY_LIMIT_REACHED')) {
      expectTypeOf(error.errors?.limit).toEqualTypeOf<number | undefined>();
    }
    if (isEldraError(error, 'DATA_ENTRY_LABEL_INVALID')) {
      expectTypeOf(error.errors?.reason).toEqualTypeOf<'REQUIRED' | 'LENGTH' | undefined>();
    }
    expect(true).toBe(true);
  });
});
