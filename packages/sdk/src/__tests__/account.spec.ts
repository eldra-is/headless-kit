import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createEldraAccountSession,
  createEldraClient,
  EldraHttpError,
  isEldraError,
  safeReturnTo,
} from '../index';
import type { EldraHttpRequest } from '../index';
import { toAccountSession } from '../session';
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
    expect(session.loginUrl('/account', { email: '  ', locale: '' })).toBe(
      '/_eldra/account/login?returnTo=%2Faccount'
    );
    expect(session.loginUrl('https://evil.example/', { email: 'a@example.test' })).toBe(
      '/_eldra/account/login?returnTo=%2F&email=a%40example.test'
    );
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
});
