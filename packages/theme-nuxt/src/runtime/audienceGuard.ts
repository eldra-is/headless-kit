/**
 * A page only some visitors may see (WS-1946) is guarded by the site's router, which reads the
 * visitor's audience cookie before it serves the page or its `_payload.json`. A click is Nuxt's
 * own navigation and never asks the router for the page, so a signed-out visitor who clicked
 * through to a protected page used to see it: the payload was refused, and the page then rendered
 * from the public content reads. Before a click lands on a prerendered page, its payload is asked
 * for with a `HEAD`; when the router will not serve it to this visitor, the page is loaded in
 * full, so the router answers it as it answers a reload (the sign-in, or the site's 404).
 *
 * A failed check is not a refusal: the navigation goes on, as it did before the check existed.
 */

/** What the router answered for a payload, or `null` when the request itself failed. */
export interface PayloadProbe {
  type: string;
  status: number;
}

/**
 * `full-load` when the router will not serve the page's data to this visitor: a refusal (401 from
 * a router that knows the payload is fetched by script), a redirect to the sign-in (`HEAD` with
 * `redirect: 'manual'` sees it as `opaqueredirect`, from a router before that), or any other
 * answer that is not the payload, such as the 404 of a page outside the visitor's audience.
 */
export function probeVerdict(probe: PayloadProbe | null): 'continue' | 'full-load' {
  if (probe === null) return 'continue';
  if (probe.type === 'opaqueredirect') return 'full-load';
  return probe.status >= 200 && probe.status < 300 ? 'continue' : 'full-load';
}

/** The payload's address for a route path, the same one Nuxt fetches, without its build id. */
export function payloadAddress(path: string, baseURL = '/'): string {
  const base = baseURL.endsWith('/') ? baseURL : `${baseURL}/`;
  const page = path.replace(/^\/+/, '').replace(/\/+$/, '');
  return `${base}${page === '' ? '' : `${page}/`}_payload.json`;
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
  /** Whether the build prerendered this path (Nuxt's `isPrerendered`); only those are checked. */
  isPrerendered(path: string): Promise<boolean>;
  /** Asks for the payload: `HEAD`, `redirect: 'manual'`, not cached. */
  probe(address: string): Promise<PayloadProbe | null>;
  /** Loads an address in full. */
  fullLoad(href: string): void;
  /** Whether the app is still hydrating its first page, which the router has already checked. */
  isHydrating(): boolean;
  baseURL?: string;
}

/**
 * Starts the check when a navigation starts, so it runs beside the page's own loading, and
 * settles it just before the navigation resolves.
 */
export function installAudienceGuard(router: GuardRouter, deps: AudienceGuardDeps): void {
  const checks = new WeakMap<GuardRoute, Promise<'continue' | 'full-load'>>();
  const base = deps.baseURL ?? '/';

  const check = async (path: string): Promise<'continue' | 'full-load'> => {
    try {
      if (!(await deps.isPrerendered(path))) return 'continue';
      return probeVerdict(await deps.probe(payloadAddress(path, base)));
    } catch {
      return 'continue';
    }
  };

  router.beforeEach((to, from) => {
    if (deps.isHydrating() || to.path === from.path) return;
    checks.set(to, check(to.path));
  });

  router.beforeResolve(async (to) => {
    const pending = checks.get(to);
    if (pending === undefined) return;
    checks.delete(to);
    if ((await pending) === 'continue') return;
    deps.fullLoad(`${base.replace(/\/+$/, '')}${to.fullPath}`);
    return false;
  });
}
