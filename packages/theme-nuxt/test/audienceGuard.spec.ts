/**
 * A click onto a page the site's router guards (WS-1946) is checked with the router before it
 * lands (`audienceGuard.ts`): a signed-out visitor clicking through to a protected page used to
 * see it, because a click never asks the router for the page.
 */
import { describe, expect, it } from 'vitest';
import {
  installAudienceGuard,
  payloadAddress,
  probeVerdict,
  type AudienceGuardDeps,
  type GuardRoute,
} from '../src/runtime/audienceGuard';

describe('probeVerdict', () => {
  it('goes on for the payload, and when the check itself failed', () => {
    expect(probeVerdict({ type: 'basic', status: 200 })).toBe('continue');
    expect(probeVerdict({ type: 'basic', status: 204 })).toBe('continue');
    expect(probeVerdict(null)).toBe('continue');
  });

  it('loads the page in full when the router will not serve its data to this visitor', () => {
    expect(probeVerdict({ type: 'basic', status: 401 })).toBe('full-load');
    expect(probeVerdict({ type: 'opaqueredirect', status: 0 })).toBe('full-load');
    expect(probeVerdict({ type: 'basic', status: 404 })).toBe('full-load');
    expect(probeVerdict({ type: 'basic', status: 503 })).toBe('full-load');
  });
});

describe('payloadAddress', () => {
  it('is the page path with the payload file name, under the base URL', () => {
    expect(payloadAddress('/account')).toBe('/account/_payload.json');
    expect(payloadAddress('/account/')).toBe('/account/_payload.json');
    expect(payloadAddress('/')).toBe('/_payload.json');
    expect(payloadAddress('/en-US/members', '/shop/')).toBe('/shop/en-US/members/_payload.json');
    expect(payloadAddress('/members', '/shop')).toBe('/shop/members/_payload.json');
  });
});

type Guard = (to: GuardRoute, from: GuardRoute) => unknown;

function setup(overrides: Partial<AudienceGuardDeps> = {}) {
  const before: Guard[] = [];
  const resolve: Guard[] = [];
  const probes: string[] = [];
  const loads: string[] = [];
  const answers = new Map<string, { type: string; status: number } | null>();
  let hydrating = false;
  installAudienceGuard(
    { beforeEach: (guard) => before.push(guard), beforeResolve: (guard) => resolve.push(guard) },
    {
      isPrerendered: async (path) => path !== '/client-only',
      probe: async (address) => {
        probes.push(address);
        return answers.has(address) ? answers.get(address)! : { type: 'basic', status: 200 };
      },
      fullLoad: (href) => loads.push(href),
      isHydrating: () => hydrating,
      ...overrides,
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
    probes,
    loads,
    answers,
    hydrate: (value: boolean) => {
      hydrating = value;
    },
  };
}

describe('installAudienceGuard', () => {
  it('lets a click onto a page the router serves this visitor through', async () => {
    const { navigate, probes, loads } = setup();
    expect(await navigate('/products')).toBe(true);
    expect(probes).toEqual(['/products/_payload.json']);
    expect(loads).toEqual([]);
  });

  it('loads a refused page in full, with its query, instead of rendering it', async () => {
    const { navigate, loads, answers } = setup();
    answers.set('/account/_payload.json', { type: 'basic', status: 401 });
    expect(await navigate('/account?tab=orders')).toBe(false);
    expect(loads).toEqual(['/account?tab=orders']);
  });

  it('loads in full when an older router sends the payload to the sign-in', async () => {
    const { navigate, loads, answers } = setup();
    answers.set('/account/_payload.json', { type: 'opaqueredirect', status: 0 });
    expect(await navigate('/account')).toBe(false);
    expect(loads).toEqual(['/account']);
  });

  it('keeps the base URL on the full load', async () => {
    const { navigate, loads, probes } = setup({ baseURL: '/shop/' });
    const answered = setup({ baseURL: '/shop/' });
    answered.answers.set('/shop/account/_payload.json', { type: 'basic', status: 401 });
    expect(await answered.navigate('/account')).toBe(false);
    expect(answered.loads).toEqual(['/shop/account']);
    expect(await navigate('/about')).toBe(true);
    expect(probes).toEqual(['/shop/about/_payload.json']);
    expect(loads).toEqual([]);
  });

  it('goes on when the check fails, rather than stopping every click', async () => {
    const { navigate, loads, answers } = setup();
    answers.set('/account/_payload.json', null);
    expect(await navigate('/account')).toBe(true);
    const throwing = setup({
      isPrerendered: async () => {
        throw new Error('manifest unreadable');
      },
    });
    expect(await throwing.navigate('/account')).toBe(true);
    expect(loads).toEqual([]);
    expect(throwing.loads).toEqual([]);
  });

  it('asks nothing for the first page, a page not prerendered, or the same page', async () => {
    const { navigate, probes, hydrate } = setup();
    hydrate(true);
    expect(await navigate('/account')).toBe(true);
    hydrate(false);
    expect(await navigate('/client-only')).toBe(true);
    expect(await navigate('/account#orders', '/account')).toBe(true);
    expect(probes).toEqual([]);
  });
});
