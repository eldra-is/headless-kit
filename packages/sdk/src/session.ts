import { EldraHttpError } from './client';
import { trimTrailingSlashes } from './oidc';

/**
 * Where a site served by Eldra's site router signs its customers in: the platform holds the
 * session, and the storefront holds one HttpOnly cookie (`__Host-eldra_session`) on its own host.
 * See docs/my-account.md.
 */
export const ELDRA_ACCOUNT_PATH = '/_eldra/account';

/**
 * The same-origin API base on a site served by Eldra's site router: the router passes
 * `/_eldra/api/<rest>` to the web gateway's `/api/<rest>` with the session cookie, so an account
 * call made through it is signed in. Give it to `createEldraClient` as `apiBaseUrl` in a browser.
 */
export const ELDRA_SAME_ORIGIN_API_PATH = '/_eldra/api';

export interface EldraAccountSessionOptions {
  /**
   * The storefront's own origin (`https://shop.example`). Omitted, URLs are paths and requests go
   * to the page's own origin, which is what a browser wants; a server must give it.
   */
  origin?: string;
  fetch?: typeof fetch;
}

/** The customer a signed-in login acts for, as the session read names it. */
export interface EldraAccountSessionCustomer {
  id: string;
  name: string;
  /** `COMPANY`, `PERSON` or `FOREIGN`. */
  type: string;
  /** `BUYER` or `ADMIN`, when the read says. */
  role?: string;
}

/**
 * `GET /_eldra/account/session`. Written by hand: the browser-facing session routes are not part of
 * the gateway's OpenAPI document. Validated on the way in, so a field that is not the documented
 * type reads as absent rather than reaching a page as a guess.
 */
export interface EldraAccountSession {
  signedIn: boolean;
  user: { email: string; firstName: string; lastName: string } | null;
  activeCustomer: EldraAccountSessionCustomer | null;
  customers: EldraAccountSessionCustomer[];
}

/** What `loginUrl` passes on to the shop's hosted sign-in page. */
export interface EldraAccountLoginOptions {
  /** Fills in the sign-in page's email field. */
  email?: string;
  /** The page's language (`is-IS`): the sign-in page and its emailed code are written in it. */
  locale?: string;
}

export interface EldraAccountSessionClient {
  /**
   * `/_eldra/account/login?returnTo=…`: send the browser there (a link or `location.assign`), and the
   * platform signs the visitor in on the shop's hosted sign-in page and brings them back to
   * `returnTo`. `returnTo` must be a path on this site; anything else is replaced by `/`. `email`
   * and `locale` are passed on only when given and not blank. A personal login gets a code by
   * email, a business login a password; a first sign-in by code creates the account where the
   * shop's registration is open.
   */
  loginUrl(returnTo?: string, options?: EldraAccountLoginOptions): string;
  /**
   * Who is signed in on this browser, `{ signedIn: false }` for nobody. Never cached. `null` where
   * this host signs nobody in: the route answers 404 (no site router, or the shop has no customer
   * accounts) or answers something that is not the router's JSON. Any other refusal rejects.
   */
  session(options?: { signal?: AbortSignal }): Promise<EldraAccountSession | null>;
  /** Ends this browser's session at the platform and clears its cookies. */
  logout(): Promise<void>;
  /** Switches the customer a login that acts for several acts for. */
  setActiveCustomer(customerId: string): Promise<void>;
}

/**
 * The session helpers for a site served by Eldra's site router. Every request is same-origin with
 * `credentials: 'include'` and `cache: 'no-store'`; a refusal is an `EldraHttpError`, except that
 * `session()` answers `null` on a host that signs nobody in. Framework-free.
 */
export function createEldraAccountSession(
  options: EldraAccountSessionOptions = {}
): EldraAccountSessionClient {
  const origin = trimTrailingSlashes(options.origin ?? '');
  const url = (path: string): string => `${origin}${ELDRA_ACCOUNT_PATH}${path}`;

  async function send(path: string, init: RequestInit): Promise<unknown> {
    const fetchImpl = options.fetch ?? globalThis.fetch;
    if (!fetchImpl) {
      throw new Error(
        'No fetch implementation is available. Pass fetch to createEldraAccountSession().'
      );
    }
    const headers = new Headers(init.headers);
    headers.set('Accept', 'application/json');
    const response = await fetchImpl(url(path), {
      ...init,
      headers,
      credentials: 'include',
      cache: 'no-store',
    });
    const body = await readBody(response);
    if (!response.ok) throw new EldraHttpError(response, body);
    return body;
  }

  const post = (path: string, body?: unknown): Promise<unknown> =>
    send(path, {
      method: 'POST',
      ...(body === undefined
        ? {}
        : { body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' } }),
    });

  return {
    loginUrl: (returnTo?: string, loginOptions?: EldraAccountLoginOptions) => {
      const query = new URLSearchParams({ returnTo: safeReturnTo(returnTo) });
      const email = loginOptions?.email?.trim();
      const locale = loginOptions?.locale?.trim();
      if (email) query.set('email', email);
      if (locale) query.set('locale', locale);
      return `${url('/login')}?${query.toString()}`;
    },
    session: async (sessionOptions) => {
      let body: unknown;
      try {
        body = await send('/session', { method: 'GET', signal: sessionOptions?.signal });
      } catch (caught) {
        if (caught instanceof EldraHttpError && caught.status === 404) return null;
        throw caught;
      }
      return body !== null && typeof body === 'object' ? toAccountSession(body) : null;
    },
    logout: async () => {
      await post('/logout');
    },
    setActiveCustomer: async (customerId) => {
      await post('/active-customer', { customerId });
    },
  };
}

/**
 * A path on this site, or `/`. The platform refuses anything else too; checking here keeps a
 * visitor from being sent to a sign-in that cannot bring them back.
 */
export function safeReturnTo(returnTo: string | undefined): string {
  if (typeof returnTo !== 'string') return '/';
  const value = returnTo.trim();
  if (!value.startsWith('/') || value.startsWith('//')) return '/';
  for (const character of value) {
    const code = character.charCodeAt(0);
    if (character === '\\' || code < 0x20 || code === 0x7f) return '/';
  }
  return value;
}

function readBody(response: Response): Promise<unknown> {
  if (response.status === 204) return Promise.resolve(undefined);
  const contentType = response.headers.get('Content-Type') ?? '';
  if (contentType.includes('json')) return response.json().catch(() => undefined);
  return response.text();
}

function text(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function toCustomer(value: unknown): EldraAccountSessionCustomer | null {
  if (!value || typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  const id = text(record.id);
  const name = text(record.name);
  const type = text(record.type);
  if (id === null || name === null || type === null) return null;
  const role = text(record.role);
  return role === null ? { id, name, type } : { id, name, type, role };
}

/** The session answer, validated. Anything but `signedIn: true` with a user is signed out. */
export function toAccountSession(body: unknown): EldraAccountSession {
  const signedOut: EldraAccountSession = {
    signedIn: false,
    user: null,
    activeCustomer: null,
    customers: [],
  };
  if (!body || typeof body !== 'object') return signedOut;
  const record = body as Record<string, unknown>;
  const rawUser = record.user as Record<string, unknown> | undefined;
  const email = text(rawUser?.email);
  if (record.signedIn !== true || email === null) return signedOut;
  const customers = Array.isArray(record.customers)
    ? record.customers.flatMap((entry) => {
        const customer = toCustomer(entry);
        return customer === null ? [] : [customer];
      })
    : [];
  return {
    signedIn: true,
    user: {
      email,
      firstName: text(rawUser?.firstName) ?? '',
      lastName: text(rawUser?.lastName) ?? '',
    },
    activeCustomer: toCustomer(record.activeCustomer),
    customers,
  };
}
