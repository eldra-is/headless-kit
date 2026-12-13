/**
 * A click onto a page the site's router guards (WS-1946) lands only when the router served its
 * payload (`audienceGuard.ts`): a signed-out visitor clicking through to a protected page used
 * to see it, because a click never asks the router for the page. The guard reads the payload
 * fetch Nuxt makes anyway, so a click sends nothing more than before.
 */
import { describe, expect, it } from 'vitest';
import {
  answerFor,
  installAudienceGuard,
  payloadPagePath,
  watchPayloadFetches,
  type GuardRoute,
} from '../src/runtime/audienceGuard';

const ORIGIN = 'https://shop.example';

describe('payloadPagePath', () => {
  it('names the page a same-origin payload belongs to', () => {
    expect(payloadPagePath('/account/_payload.json?abc123', ORIGIN)).toBe('/account');
    expect(payloadPagePath(`${ORIGIN}/en-US/members/_payload.json`, ORIGIN)).toBe('/en-US/members');
    expect(payloadPagePath('/_payload.json', ORIGIN)).toBe('/');
    expect(payloadPagePath('/shop/account/_payload.json', ORIGIN, '/shop/')).toBe('/account');
    expect(payloadPagePath('/shop/_payload.json', ORIGIN, '/shop')).toBe('/');
  });

  it('is null for any other request', () => {
    expect(payloadPagePath('/account', ORIGIN)).toBeNull();
    expect(payloadPagePath('https://gateway.example/account/_payload.json', ORIGIN)).toBeNull();
    expect(payloadPagePath('/other/account/_payload.json', ORIGIN, '/shop/')).toBeNull();
    expect(payloadPagePath('http://[bad', ORIGIN)).toBeNull();
  });
});

describe('answerFor', () => {
  it('is served only for the payload itself', () => {
    expect(answerFor({ ok: true, redirected: false })).toBe('served');
    expect(answerFor({ ok: false, redirected: false })).toBe('refused');
    expect(answerFor({ ok: true, redirected: true })).toBe('refused');
  });
});

type Answer = { status: number; redirected?: boolean } | 'network-error';

function setup(baseURL = '/', { nuxtFetches = true } = {}) {
  const answers = new Map<string, Answer>();
  const sent: string[] = [];
  const target = {
    fetch: (async (input: RequestInfo | URL) => {
      const address = String(input instanceof Request ? input.url : input);
      sent.push(address);
      const answer = answers.get(new URL(address, ORIGIN).pathname) ?? { status: 200 };
      if (answer === 'network-error') throw new TypeError('Failed to fetch');
      const response = new Response(answer.status === 204 ? null : '{}', { status: answer.status });
      Object.defineProperty(response, 'redirected', { value: answer.redirected ?? false });
      return response;
    }) as typeof globalThis.fetch,
  };
  const watch = watchPayloadFetches(target, ORIGIN, baseURL);
  const before: Array<(to: GuardRoute, from: GuardRoute) => unknown> = [];
  const resolve: Array<(to: GuardRoute, from: GuardRoute) => unknown> = [];
  const loads: string[] = [];
  let hydrating = false;
  // Nuxt's own payload guard, registered first: it fetches the payload, or joins a prefetch.
  resolve.push(async (to) => {
    if (!nuxtFetches) return;
    const address = `${baseURL.replace(/\/+$/, '')}${to.path.replace(/\/$/, '')}/_payload.json?build`;
    await target.fetch(address).catch(() => null);
  });
  installAudienceGuard(
    { beforeEach: (guard) => before.push(guard), beforeResolve: (guard) => resolve.push(guard) },
    {
      watch,
      baseURL,
      isHydrating: () => hydrating,
      fullLoad: (href) => loads.push(href),
    }
  );
  // Vue Router's order: every beforeEach, the page's components, then every beforeResolve.
  const navigate = async (path: string, from = '/') => {
    const to = { path: path.replace(/[?#].*$/, ''), fullPath: path };
    const origin = { path: from, fullPath: from };
    for (const guard of before) if ((await guard(to, origin)) === false) return false;
    for (const guard of resolve) if ((await guard(to, origin)) === false) return false;
    return true;
  };
  return {
    navigate,
    answers,
    sent,
    loads,
    target,
    hydrate: (value: boolean) => {
      hydrating = value;
    },
  };
}

describe('installAudienceGuard', () => {
  it('lets a click through when the router served the payload, and sends nothing of its own', async () => {
    const { navigate, sent, loads } = setup();
    expect(await navigate('/products')).toBe(true);
    expect(sent).toEqual(['/products/_payload.json?build']);
    expect(loads).toEqual([]);
  });

  it('loads a refused page in full, with its query, instead of rendering it', async () => {
    const { navigate, answers, loads } = setup();
    answers.set('/account/_payload.json', { status: 401 });
    expect(await navigate('/account?tab=orders')).toBe(false);
    expect(loads).toEqual(['/account?tab=orders']);
  });

  it('loads in full for the 404 of a page outside the audience, and for a redirect', async () => {
    const { navigate, answers, loads } = setup();
    answers.set('/trade/_payload.json', { status: 404 });
    answers.set('/members/_payload.json', { status: 200, redirected: true });
    expect(await navigate('/trade')).toBe(false);
    expect(await navigate('/members')).toBe(false);
    expect(loads).toEqual(['/trade', '/members']);
  });

  it('reads the prefetch of a link in view when the click joins it', async () => {
    const { navigate, answers, loads, target, sent } = setup('/', { nuxtFetches: false });
    answers.set('/account/_payload.json', { status: 401 });
    const prefetch = target.fetch('/account/_payload.json?build');
    expect(await navigate('/account')).toBe(false);
    await prefetch;
    expect(sent).toEqual(['/account/_payload.json?build']);
    expect(loads).toEqual(['/account']);
  });

  it('goes on for a page Nuxt fetched no payload for', async () => {
    const { navigate, loads } = setup('/', { nuxtFetches: false });
    expect(await navigate('/client-only')).toBe(true);
    expect(loads).toEqual([]);
  });

  it('keeps the base URL on the full load', async () => {
    const { navigate, answers, loads } = setup('/shop/');
    answers.set('/shop/account/_payload.json', { status: 401 });
    expect(await navigate('/account')).toBe(false);
    expect(loads).toEqual(['/shop/account']);
  });

  it('goes on when the fetch failed, rather than stopping every click offline', async () => {
    const { navigate, answers, loads } = setup();
    answers.set('/account/_payload.json', 'network-error');
    expect(await navigate('/account')).toBe(true);
    expect(loads).toEqual([]);
  });

  it('checks nothing for the first page or the same page', async () => {
    const { navigate, answers, loads, hydrate } = setup();
    answers.set('/account/_payload.json', { status: 401 });
    hydrate(true);
    expect(await navigate('/account')).toBe(true);
    hydrate(false);
    expect(await navigate('/account#orders', '/account')).toBe(true);
    expect(loads).toEqual([]);
  });

  it('passes every response on untouched', async () => {
    const { target, answers } = setup();
    answers.set('/account/_payload.json', { status: 401 });
    expect((await target.fetch('/account/_payload.json')).status).toBe(401);
    expect(await (await target.fetch('/products/_payload.json')).text()).toBe('{}');
    expect((await target.fetch('/api/thing')).status).toBe(200);
  });
});
