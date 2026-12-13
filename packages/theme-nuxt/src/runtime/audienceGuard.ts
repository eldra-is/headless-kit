/**
 * A page only some visitors may see (WS-1946) is guarded by the site's router, which reads the
 * visitor's audience cookie before it serves the page or its `_payload.json`. A click is Nuxt's
 * own navigation and never asks the router for the page, only for its payload; when the router
 * refused that, Nuxt rendered the page anyway from the public content reads, so a signed-out
 * visitor who clicked through to a protected page saw it.
 *
 * Nuxt already fetches the payload on every click to a prerendered page, so the guard sends
 * nothing of its own: it notes what the router answered that fetch, and when the answer was a
 * refusal it loads the page in full, so the router answers it as it answers a reload (the
 * sign-in, or the site's 404). A click therefore costs exactly what it cost before.
 *
 * A failed fetch (offline, or a redirect a browser could not follow) is not a refusal: the
 * navigation goes on, as it did before the guard existed.
 */

const PAYLOAD_FILE = '/_payload.json';

/** The page path a payload address belongs to, or `null` for any other request. */
export function payloadPagePath(address: string, origin: string, baseURL = '/'): string | null {
  let url: URL;
  try {
    url = new URL(address, origin);
  } catch {
    return null;
  }
  if (url.origin !== origin || !url.pathname.endsWith(PAYLOAD_FILE)) return null;
  const base = baseURL.replace(/\/+$/, '');
  let path = url.pathname.slice(0, -PAYLOAD_FILE.length);
  if (base !== '') {
    if (path !== base && !path.startsWith(`${base}/`)) return null;
    path = path.slice(base.length);
  }
  return path === '' ? '/' : path;
}

/** Strips a trailing slash, so `/account/` and `/account` are one page. */
function pageKey(path: string): string {
  const trimmed = path.replace(/\/+$/, '');
  return trimmed === '' ? '/' : trimmed;
}

/**
 * What the router answered: `refused` for anything that is not the payload (a 401 for a
 * signed-out visitor, the 404 of a page outside the visitor's audience, a redirect that landed
 * on another page), `served` for the payload, `failed` when the request itself failed.
 */
export type PayloadAnswer = 'served' | 'refused' | 'failed';

export function answerFor(response: { ok: boolean; redirected: boolean }): PayloadAnswer {
  return response.ok && !response.redirected ? 'served' : 'refused';
}

/**
 * The latest payload fetch per page. A click either fetches the payload or joins the fetch Nuxt
 * started for a link in view, so the latest is always the one the click is waiting for.
 */
export interface PayloadWatch {
  latest(path: string): Promise<PayloadAnswer> | undefined;
}

type Fetch = typeof globalThis.fetch;

/**
 * Wraps `target.fetch` so every same-origin payload fetch is noted, its response passed on
 * untouched. Returns the watch the guard reads.
 */
export function watchPayloadFetches(
  target: { fetch: Fetch },
  origin: string,
  baseURL = '/'
): PayloadWatch {
  const answers = new Map<string, Promise<PayloadAnswer>>();
  const original = target.fetch;
  target.fetch = function eldraPayloadWatch(input, init) {
    const response = original.call(this, input, init);
    const address =
      typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const path = payloadPagePath(address, origin, baseURL);
    if (path !== null) {
      answers.set(
        pageKey(path),
        response.then(answerFor, () => 'failed' as const)
      );
    }
    return response;
  } as Fetch;
  return { latest: (path) => answers.get(pageKey(path)) };
}

/** A route as the guard reads it. */
export interface GuardRoute {
  path: string;
  fullPath: string;
}

/** The two router hooks the guard needs. */
export interface GuardRouter {
  beforeEach(guard: (to: GuardRoute, from: GuardRoute) => unknown): unknown;
  beforeResolve(guard: (to: GuardRoute, from: GuardRoute) => unknown): unknown;
}

export interface AudienceGuardDeps {
  watch: PayloadWatch;
  /** Loads an address in full. */
  fullLoad(href: string): void;
  /** Whether the app is still hydrating its first page, which the router has already checked. */
  isHydrating(): boolean;
  baseURL?: string;
}

/**
 * Just before a click's navigation resolves (after Nuxt's own payload guard, which must be
 * registered first), reads what the router answered the page's payload fetch. No fetch, as for a
 * page that was not prerendered, is no answer: the navigation goes on.
 */
export function installAudienceGuard(router: GuardRouter, deps: AudienceGuardDeps): void {
  const clicks = new WeakSet<GuardRoute>();
  const base = (deps.baseURL ?? '/').replace(/\/+$/, '');

  router.beforeEach((to, from) => {
    if (deps.isHydrating() || to.path === from.path) return;
    clicks.add(to);
  });

  router.beforeResolve(async (to) => {
    if (!clicks.has(to)) return;
    clicks.delete(to);
    const answer = deps.watch.latest(to.path);
    if (answer === undefined || (await answer) !== 'refused') return;
    deps.fullLoad(`${base}${to.fullPath}`);
    return false;
  });
}
