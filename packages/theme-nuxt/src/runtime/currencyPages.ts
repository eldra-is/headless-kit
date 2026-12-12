import type { StoreCommerce } from './commerce';

/**
 * **Currency pages** (WS-1605): a store selling in more than one currency gets every page
 * prerendered once more per other currency (mode `copies`; see `CurrencyPagesMode` for `router`,
 * one prerender the router writes in every currency), under a hidden prefix — `/_c/EUR/products/x/` beside
 * `/products/x/` — HTML and `_payload.json` alike. The site's router serves the copy matching the
 * visitor's `eldra_currency` cookie (site-deploy-worker, "Currency pages"), so a visitor in euros
 * gets a page **built** in euros: its prices, its price order, its `⟦store …⟧` sentences, its
 * "not sold in" notices. The address the visitor sees never changes.
 *
 * At prerender a server middleware (`./server/currencyPages.ts`) strips the prefix before Nuxt
 * renders, so the app renders the visitor's own path and only the page's currency differs
 * (`useEldraPageCurrency`). The build writes `/.eldra/currency-pages.json`, which is how the router
 * knows a deployment has copies.
 */

/** Where the copies live: `${prefix}${currency}${path}`. */
export const CURRENCY_PAGES_PREFIX = '/_c/';
/** The file the router reads, relative to the static output. */
export const CURRENCY_PAGES_FILE = '.eldra/currency-pages.json';
/**
 * The most page files (HTML and payload, every locale and currency) a build may write with copies.
 * The deploy limit is 20,000 files (site-deploy-worker `MAX_FILES`); the rest is left for the
 * theme's own assets. Over it, a build writes no copies and says so.
 */
export const CURRENCY_PAGES_MAX_PAGE_FILES = 18_000;

const CODE = /^[A-Z]{3}$/;

/** A build's currency copies: the currency pages are built in by default, and the others. */
export interface CurrencyPages {
  defaultCurrency: string;
  /** Every other offered currency, in the store's order. Never empty. */
  currencies: string[];
}

/** What `/.eldra/currency-pages.json` holds. */
export interface CurrencyPagesFile extends CurrencyPages {
  version: 1;
  prefix: string;
  /**
   * `false` on a build with **no** copies (WS-1943, mode `router`): the router serves the default
   * page to every visitor and writes it in their currency (site-deploy-worker, "Currency pages").
   * Absent on a build with copies, so a router that predates it reads the file as before.
   */
  copies?: false;
}

/**
 * How a build serves a store that sells in more than one currency:
 *
 * - `copies` — every page once more per other currency under `/_c/<CUR>/` (the default, for now);
 * - `router` — **one prerender** per page, built in the default currency with every value that
 *   depends on the currency marked (`@eldrajs/sdk/live`), and the site's router writes it in the
 *   visitor's currency when it serves it (WS-1943). A copies build over the file budget is served
 *   this way too;
 * - `off` — the default currency only; the browser moves the page after it loads, as before copies.
 */
export type CurrencyPagesMode = 'copies' | 'router' | 'off';

/**
 * The mode from the module option (`currencyPages`), else `ELDRA_CURRENCY_PAGES` (`copies`,
 * `router`, `off`), else `copies`. `true` is `copies`, `false` is `off`; an unknown value is the
 * default.
 */
export function resolveCurrencyPagesMode(
  option: boolean | 'copies' | 'router' | undefined,
  env: string | undefined
): CurrencyPagesMode {
  if (option === true || option === 'copies') return 'copies';
  if (option === false) return 'off';
  if (option === 'router') return 'router';
  const value = env?.trim().toLowerCase();
  return value === 'router' || value === 'off' ? value : 'copies';
}

/**
 * The currency the site's router wrote this page in, from the global it sets
 * (`@eldrajs/sdk/live`'s `SERVED_CURRENCY_GLOBAL`), when it is one the store sells in; else `null`.
 * Read in the browser only, before the app renders, so hydration renders that currency.
 */
export function servedCurrency(value: unknown, offered: readonly string[]): string | null {
  return typeof value === 'string' && CODE.test(value) && offered.includes(value) ? value : null;
}

/**
 * The copies a store's commerce record asks for, or `null` when it sells in one currency (or
 * published none). The default is what an unprefixed page is built in: the store's
 * `defaultCurrency`, else its own `currency`.
 */
export function planCurrencyPages(
  commerce: StoreCommerce | null | undefined
): CurrencyPages | null {
  if (commerce === null || commerce === undefined) return null;
  const defaultCurrency = commerce.defaultCurrency ?? commerce.currency;
  if (!CODE.test(defaultCurrency)) return null;
  const currencies = [...new Set(commerce.currencies ?? [])].filter(
    (code) => CODE.test(code) && code !== defaultCurrency
  );
  return currencies.length === 0 ? null : { defaultCurrency, currencies };
}

/** The copy of `path` in `currency`: `/_c/EUR/products/x/` for `/products/x/`. */
export function currencyCopyPath(currency: string, path: string): string {
  const rest = path.startsWith('/') ? path : `/${path}`;
  return `${CURRENCY_PAGES_PREFIX}${currency}${rest}`;
}

/**
 * The currency and the visitor's path of a copy's path, or `null` for a path that is not a copy
 * of one of `currencies`. `/_c/EUR` alone is the home page's copy.
 */
export function splitCurrencyCopy(
  path: string,
  currencies: readonly string[]
): { currency: string; path: string } | null {
  if (!path.startsWith(CURRENCY_PAGES_PREFIX)) return null;
  const currency = path.slice(CURRENCY_PAGES_PREFIX.length, CURRENCY_PAGES_PREFIX.length + 3);
  if (!currencies.includes(currency)) return null;
  const rest = path.slice(CURRENCY_PAGES_PREFIX.length + 3);
  if (rest === '') return { currency, path: '/' };
  if (!rest.startsWith('/') && !rest.startsWith('?')) return null;
  return { currency, path: rest.startsWith('?') ? `/${rest}` : rest };
}

/** Nuxt's shared prerender data, as a render's SSR context carries it (`~sharedPrerenderCache`). */
export interface SharedPrerenderCache {
  get(key: string): unknown;
  set(key: string, value: unknown): unknown;
}

/** The SSR context key Nuxt keeps its shared prerender data under. */
export const SHARED_PRERENDER_CACHE = '~sharedPrerenderCache';

/**
 * Nuxt's shared prerender data seen from a copy in `currency`. During `nuxi generate` Nuxt hands a
 * `useAsyncData` key's answer from one page to every later page asking for that key. A copy renders
 * at the visitor's path, so its keys are the default page's keys: unscoped, a copy would be served
 * the default currency's catalog reads (and, once Nuxt has stored them, a copy of them that lost
 * its `Map`s). Scoped, copies in one currency still share with each other and never with another
 * currency's pages.
 */
export function currencySharedCache(
  cache: SharedPrerenderCache,
  currency: string
): SharedPrerenderCache {
  const scoped = (key: string) => `eldra-currency:${currency}:${key}`;
  return {
    get: (key) => cache.get(scoped(key)),
    set: (key, value) => cache.set(scoped(key), value),
  };
}

/** The payload route of a page route, as Nuxt names it: `/x/_payload.json`, `/_payload.json` for `/`. */
export function payloadRoute(path: string): string {
  return `${path.replace(/\/+$/, '')}/_payload.json`;
}

/**
 * Whether a build of `pageRoutes` page routes (every locale, no copies) stays within
 * {@link CURRENCY_PAGES_MAX_PAGE_FILES} with its copies: an HTML file and a payload per route,
 * once per currency.
 */
export function currencyPagesFit(pageRoutes: number, plan: CurrencyPages): boolean {
  return pageRoutes * 2 * (1 + plan.currencies.length) <= CURRENCY_PAGES_MAX_PAGE_FILES;
}

/** The file's content; `{ copies: false }` for a build the router writes every currency of. */
export function currencyPagesFile(
  plan: CurrencyPages,
  options: { copies?: boolean } = {}
): CurrencyPagesFile {
  return {
    version: 1,
    defaultCurrency: plan.defaultCurrency,
    currencies: [...plan.currencies],
    prefix: CURRENCY_PAGES_PREFIX,
    ...(options.copies === false ? { copies: false as const } : {}),
  };
}
