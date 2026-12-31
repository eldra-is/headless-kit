import { currencyMinorDigits } from '@eldrajs/sdk/format';
import type { LiveStockState } from '@eldrajs/sdk/live';
import { applyVolatileWith } from './volatile';
import type { StorefrontPrice, VolatileSnapshot } from './types';
import type { VolatileRefreshEntry } from './refresh';

/**
 * **Live values** (WS-1528): the current prices and stock a router swaps into a prerendered page
 * when it serves it (`@eldrajs/sdk/live`'s markers), handed to the app so hydration paints what
 * the visitor already sees instead of reverting the DOM to the build's values.
 *
 * The router answers in two places, in one shape (money in ISO 4217 **minor** units):
 *
 * - `window.__ELDRA_DATA__`, a script at the end of `<head>` on the document it served.
 * - `GET /_eldra/live/<path>`, the same for any route, which a client navigation asks for. The
 *   currency is the `eldra_currency` cookie's, else `?currency=`; 404 when the route marks no
 *   values or the feature is off, 503 when the router timed out.
 *
 * **When the router does not swap there is no `__ELDRA_DATA__`, and the page behaves exactly as it
 * did before any of this**: the volatile refresh after mount (`refresh.ts`), its `revalidating`
 * state, and no `/_eldra/live` request at all. Live values are in use for the whole page load or
 * not at all, decided once by the document the visitor landed on.
 *
 * **Money before hydration, state after it** (WS-1725). The router replaces a money marker's text,
 * so hydration must render the live amount or Vue would put the build's back. A state marker
 * (`available`, a variant's `stock`) only gets its `data-eldra-state` attribute: the words, the
 * badge, the quick-add button and every other element that state decides stay as built. So the
 * first client render keeps the build's state too, and the live state is applied once the app has
 * hydrated (`LiveValuesOptions.hydrating` / `afterHydration`); rendering a sold-out card over the
 * in-stock card the router served is a hydration mismatch Vue reports and then repaints.
 *
 * Framework-free and network-free apart from `fetchLiveData`, like `volatile.ts`: the plugin
 * (`app/plugins/eldra-storefront.ts`) decides *when* — before hydration, on a navigation, on a
 * stale tab — and this decides *what*.
 */

/** A product's live values. Minor units, in `currency`. */
export interface LiveProductValues {
  /** What the product sells at: its first available variant's price, as the product read answers. */
  price?: number;
  compareAt?: number | null;
  minPrice: number;
  maxPrice: number;
  /**
   * A signed-in customer's list price (WS-2066): the public price of the variant `minPrice` came
   * from, sent only in the customer's price context and only when above it.
   */
  listPrice?: number;
  available: boolean;
  currency: string;
}

/** A variant's live values. Minor units, in `currency`. */
export interface LiveVariantValues {
  price: number;
  compareAt?: number | null;
  /** A signed-in customer's list price, above `price` (WS-2066). */
  listPrice?: number;
  available: boolean;
  stock: LiveStockState;
  currency: string;
}

/** What the router injects and `/_eldra/live/<path>` answers. */
export interface LiveData {
  /** The router's generation of these values; carried, not compared. */
  gen: unknown;
  /** The currency the router answered in: the visitor's, else the store's. */
  currency: string;
  values: {
    product: Record<string, LiveProductValues>;
    variant: Record<string, LiveVariantValues>;
  };
  /**
   * The price facet of each list the page marks (`data-eldra-live-list`, WS-2046), in `currency`'s minor
   * units, by the list's own spelling. `{ price: null }`: no variant is priced in the currency. A list
   * the edge did not answer is absent (or `null`): the storefront reads it as before.
   */
  lists?: Record<string, LiveListPrice>;
  /**
   * `true` when the router wrote a signed-in customer's price parts into the page it served ("Your
   * price", the list price, "X% below list price", WS-2095), so the hydrating render draws them too.
   * Absent from an older router, which wrote none: the customer state is then drawn after hydration.
   */
  customerPrices?: boolean;
}

export interface LiveListPrice {
  price: { min: number; max: number; histogram?: number[] } | null;
}

/** The global the router's inline script assigns. */
export const LIVE_DATA_GLOBAL = '__ELDRA_DATA__';
/** The router's live-values route; the page's path follows it. */
export const LIVE_ENDPOINT = '/_eldra/live';

const STOCK_STATES: ReadonlySet<string> = new Set<LiveStockState>(['in', 'low', 'out', 'preorder']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const isAmount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);
const isCode = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Z]{3}$/.test(value);
const isOptionalAmount = (value: unknown): boolean =>
  value === undefined || value === null || isAmount(value);

function productValues(raw: unknown, fallback: string): LiveProductValues | null {
  if (!isRecord(raw)) return null;
  if (!isAmount(raw.minPrice) || !isAmount(raw.maxPrice) || typeof raw.available !== 'boolean')
    return null;
  if (!isOptionalAmount(raw.price) || !isOptionalAmount(raw.compareAt)) return null;
  return {
    ...(isAmount(raw.price) ? { price: raw.price } : {}),
    compareAt: isAmount(raw.compareAt) ? raw.compareAt : null,
    // An unreadable list price is left out, never the price: the visitor still sees what they pay.
    ...(isAmount(raw.listPrice) ? { listPrice: raw.listPrice } : {}),
    minPrice: raw.minPrice,
    maxPrice: raw.maxPrice,
    available: raw.available,
    currency: isCode(raw.currency) ? raw.currency : fallback,
  };
}

function variantValues(raw: unknown, fallback: string): LiveVariantValues | null {
  if (!isRecord(raw)) return null;
  if (!isAmount(raw.price) || typeof raw.available !== 'boolean') return null;
  if (typeof raw.stock !== 'string' || !STOCK_STATES.has(raw.stock)) return null;
  if (!isOptionalAmount(raw.compareAt)) return null;
  return {
    price: raw.price,
    compareAt: isAmount(raw.compareAt) ? raw.compareAt : null,
    ...(isAmount(raw.listPrice) ? { listPrice: raw.listPrice } : {}),
    available: raw.available,
    stock: raw.stock as LiveStockState,
    currency: isCode(raw.currency) ? raw.currency : fallback,
  };
}

function recordsOf<V>(
  raw: unknown,
  read: (value: unknown, fallback: string) => V | null,
  fallback: string
): Record<string, V> {
  const out: Record<string, V> = {};
  if (!isRecord(raw)) return out;
  for (const [id, value] of Object.entries(raw)) {
    const parsed = read(value, fallback);
    // A record this theme cannot read is left out, so the page keeps its baked value for it.
    if (parsed !== null) out[id] = parsed;
  }
  return out;
}

function listPrice(raw: unknown): LiveListPrice | null {
  if (!isRecord(raw)) return null;
  if (raw.price === null) return { price: null };
  const price = raw.price;
  if (!isRecord(price) || !isAmount(price.min) || !isAmount(price.max)) return null;
  const histogram =
    Array.isArray(price.histogram) && price.histogram.length > 0 && price.histogram.every(isAmount)
      ? (price.histogram as number[])
      : undefined;
  return {
    price: { min: price.min, max: price.max, ...(histogram ? { histogram } : {}) },
  };
}

function listsOf(raw: unknown): Record<string, LiveListPrice> | undefined {
  if (!isRecord(raw)) return undefined;
  const out: Record<string, LiveListPrice> = {};
  for (const [list, value] of Object.entries(raw)) {
    // A list the edge did not answer (`null`), or one this theme cannot read, is left out: read as before.
    const parsed = listPrice(value);
    if (parsed !== null) out[list] = parsed;
  }
  return out;
}

/** The router's answer, checked; `null` for anything that is not one. */
export function parseLiveData(raw: unknown): LiveData | null {
  if (!isRecord(raw) || !isCode(raw.currency) || !isRecord(raw.values)) return null;
  const currency = raw.currency;
  const lists = listsOf(raw.lists);
  return {
    gen: raw.gen,
    currency,
    values: {
      product: recordsOf(raw.values.product, productValues, currency),
      variant: recordsOf(raw.values.variant, variantValues, currency),
    },
    ...(lists === undefined ? {} : { lists }),
    ...(raw.customerPrices === true ? { customerPrices: true } : {}),
  };
}

/**
 * `data` with the price facet the router wrote for its list (`LiveData.lists`, WS-2046), in the answer's
 * currency: the span and the histogram the platform answers a read in that currency with, so the price
 * filter is current and needs no read. The same object when the data marks no list the answer names.
 */
export function applyLiveListPrice<T>(data: T, live: LiveData): T {
  if (!isRecord(data) || typeof data.liveList !== 'string' || !isRecord(data.facets)) return data;
  const answer = live.lists?.[data.liveList];
  if (answer === undefined) return data;
  const { price: _built, priceIn: _builtIn, ...rest } = data.facets;
  const facets =
    answer.price === null
      ? { ...rest, priceIn: live.currency }
      : {
          ...rest,
          price: {
            min: liveMajor(answer.price.min, live.currency),
            max: liveMajor(answer.price.max, live.currency),
            ...(answer.price.histogram ? { histogram: answer.price.histogram } : {}),
          },
          priceIn: live.currency,
        };
  return { ...data, facets } as T;
}

/** The values the router injected into the document, or `null` when it did not. */
export function readInlineLiveData(scope: object = globalThis): LiveData | null {
  return parseLiveData((scope as Record<string, unknown>)[LIVE_DATA_GLOBAL]);
}

/** `/_eldra/live` + the route's path, `?currency=` when one is given (the cookie wins at the router). */
export function liveDataUrl(path: string, currency?: string): string {
  const route = path.startsWith('/') ? path : `/${path}`;
  return `${LIVE_ENDPOINT}${route}${currency ? `?currency=${encodeURIComponent(currency)}` : ''}`;
}

/** One `/_eldra/live` read: `null` on a 404, a 503, a network failure, a timeout or a bad body. */
export async function fetchLiveData(
  path: string,
  options: {
    currency?: string;
    signal?: AbortSignal;
    timeoutMs?: number;
    fetch?: typeof fetch;
  } = {}
): Promise<LiveData | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 3000);
  const abort = (): void => controller.abort();
  options.signal?.addEventListener('abort', abort);
  try {
    const response = await (options.fetch ?? fetch)(liveDataUrl(path, options.currency), {
      signal: controller.signal,
      credentials: 'same-origin',
      headers: { accept: 'application/json' },
    });
    if (!response.ok) return null;
    return parseLiveData(await response.json());
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', abort);
  }
}

/** Minor units in `currency` as the major units every storefront amount is in (`types.ts`). */
export function liveMajor(minor: number, currency: string): number {
  const digits = currencyMinorDigits(currency);
  return Number((minor / 10 ** digits).toFixed(digits));
}

export interface LiveOverlay<T> {
  data: T;
  /** Every product the data shows had live values, so all of it is now in `LiveData.currency`. */
  covered: boolean;
}

/**
 * `data` with every product the live values name swapped to them, through `applyVolatileWith` —
 * so an item no record names keeps its baked values at its own reference, and data that did not
 * change comes back as the same object.
 *
 * Which amount a product row takes is the one the router writes into the element that shows it:
 * a card (a list row) shows the product's lowest price (`gateway.ts`'s `mapProductListItem`,
 * `minPrice`), a product page (a row with a `variantId`) the first available variant's (`price`),
 * and its stock line is that variant's own `stock`. A card's stock line follows `available`, as the
 * list mapping derives it.
 *
 * `base` is the store's own currency, which a price with no `currency` of its own is in. A price
 * the live values give in another currency is replaced whole, `from` kept (the price spread is a
 * shape of the catalogue, not a value); a record whose own currency is not the answer's is the
 * store's price standing in for one the visitor's currency does not have (`soldInCurrency: false`).
 *
 * `state: false` swaps the money alone and keeps every item's `available` and `stock` as they are:
 * what a hydrating page renders, because the router changed only the state markers' attributes,
 * never what that state draws (WS-1725).
 *
 * A signed-in customer's `listPrice` (WS-2066) goes with the money when the router wrote the
 * customer's price parts into the page (`LiveData.customerPrices`, WS-2095), so hydration renders
 * "Your price" as served. From an older router, which wrote none, it goes with the state: the
 * hydrating render keeps the item's own, and the customer state is drawn right after. A product
 * page takes its variant's when that variant is what the amount is, else the product's.
 */
export function applyLiveValues<T>(
  data: T,
  live: LiveData,
  base: string | undefined,
  options: { state?: boolean } = {}
): LiveOverlay<T> {
  const withState = options.state ?? true;
  // The list's price facet with the state, not while hydrating: the served page drew the build's span,
  // and hydration renders what it served (WS-1943); the router's span lands right after (WS-2046).
  if (withState) data = applyLiveListPrice(data, live);
  let covered = true;
  let named = false;
  const next = applyVolatileWith(data, (item): VolatileSnapshot | undefined => {
    const record = live.values.product[item.productId];
    if (record === undefined) {
      covered = false;
      return undefined;
    }
    named = true;
    const detail = 'variantId' in item && typeof item.variantId === 'string';
    const variant = detail ? live.values.variant[item.variantId as string] : undefined;
    const minor = detail ? (record.price ?? record.minPrice) : record.minPrice;
    const shownIn = item.price?.currency ?? base;
    const sameCurrency = shownIn === undefined || shownIn === record.currency;
    // A product page's variants (its structured data's offers) carry no id to look a record up by,
    // so a page moved to another currency is not wholly in it: the currency switch still reads it.
    if (!sameCurrency && detail && Array.isArray((item as { variants?: unknown }).variants)) {
      covered = false;
    }
    const listMinor =
      variant !== undefined && variant.price === minor && variant.currency === record.currency
        ? variant.listPrice
        : record.listPrice;
    const listPrice =
      !withState && live.customerPrices !== true
        ? (item.price?.listPrice ?? null)
        : listMinor === undefined
          ? null
          : liveMajor(listMinor, record.currency);
    const amounts = {
      amount: liveMajor(minor, record.currency),
      compareAt:
        record.compareAt === null || record.compareAt === undefined
          ? null
          : liveMajor(record.compareAt, record.currency),
      ...(listPrice === null ? {} : { listPrice }),
    };
    // Not sold in the answer's currency: the store's own price stands in, and says so, as a read
    // in that currency would (`gateway.ts`'s `currencyFields`).
    const notSold = record.currency !== live.currency;
    const price: StorefrontPrice =
      sameCurrency && !notSold
        ? // Spelled exactly as the page spells it, so only the amounts can count as a change.
          {
            ...withoutListPrice(item.price),
            ...amounts,
          }
        : {
            ...amounts,
            ...(item.price?.from === undefined ? {} : { from: item.price.from }),
            currency: record.currency,
            ...(notSold ? { soldInCurrency: false } : {}),
          };
    if (!withState)
      return { id: item.productId, price, available: item.available, stock: item.stock };
    return {
      id: item.productId,
      price,
      available: record.available,
      stock: detail ? (variant?.stock ?? item.stock) : record.available ? 'in' : 'out',
    };
  });
  // A list moved off the store's currency is not wholly in it while it carries a price facet: the
  // facet's span is the store currency's, and the platform answers it in the visitor's (WS-1956), so
  // the switch reads the list in that currency. Not while the app hydrates (`state: false`): the
  // router served the page with its facets, and hydration renders what it served (WS-1943).
  // A span the router wrote in the answer's currency (`priceIn`, WS-2046) is that currency's already.
  const moved =
    withState &&
    live.currency !== base &&
    named &&
    hasPriceFacet(next) &&
    priceIn(next) !== live.currency;
  return { data: next, covered: covered && !moved };
}

/** The page's price without its list price, which `amounts` says (or leaves out) itself. */
function withoutListPrice(price: StorefrontPrice | null | undefined): Partial<StorefrontPrice> {
  if (!price) return {};
  const { listPrice: _shown, ...rest } = price;
  return rest;
}

function hasPriceFacet(data: unknown): boolean {
  return isRecord(data) && isRecord(data.facets) && data.facets.price !== undefined;
}

function priceIn(data: unknown): unknown {
  return isRecord(data) && isRecord(data.facets) ? data.facets.priceIn : undefined;
}

// ---------------------------------------------------------------------------------------------
// The page-load runtime — which results take which values, and when
// ---------------------------------------------------------------------------------------------

export interface LiveValuesOptions {
  /** `readInlineLiveData()` on the document the visitor landed on. `null`: live values are off. */
  inline: LiveData | null;
  /** The store's own currency (`StorefrontCommerce.currency`). */
  base: string | undefined;
  /** One `/_eldra/live/<path>` read (`fetchLiveData`), in `currency` when named, else the visitor's. */
  fetch: (path: string, signal: AbortSignal, currency?: string) => Promise<LiveData | null>;
  /** The page's path now, for a stale tab's refresh. */
  currentPath: () => string;
  /** Today's behaviour for a result: the page's volatile refresh (`refresh.ts`). */
  fallback: (entry: VolatileRefreshEntry) => void;
  /**
   * The app is hydrating the document the router served (WS-1725). While it is, a result takes the
   * live money only, and its live state waits for `afterHydration`. Omitted: never hydrating.
   */
  hydrating?: () => boolean;
  /** Runs `run` once hydration has finished. Omitted: at once. */
  afterHydration?: (run: () => void) => void;
}

export interface LiveValues {
  /** The landing document carried live values; for the whole page load. */
  readonly enabled: boolean;
  /**
   * A prerendered value with the current page's live values on it (identity when none). While the
   * app hydrates, the money only: the state stays as built until `register`'s result takes it.
   */
  overlay<T>(data: T): T;
  /**
   * A prerendered value wholly in `currency` by the current page's live values, or `null` when the
   * page has none in that currency or they do not cover every product in it (WS-1588).
   */
  overlayWhole<T>(data: T, currency: string): T | null;
  /**
   * Takes a prerendered result: live values now or when they answer, else `fallback`. Registered
   * while the app hydrates, its live state (`available`, `stock`) is written after hydration.
   */
  register(entry: VolatileRefreshEntry): void;
  /**
   * A client navigation to `path` has started: ask for its values now, beside the payload. Settles
   * once they have answered or failed, or at once when the navigation is superseded; never rejects.
   */
  navigate(path: string): Promise<void>;
  /** One more read of the current page's values (a tab back from bfcache, or long hidden). */
  refresh(): Promise<void>;
  /**
   * The visitor chose `currency` on this page: **one** `/_eldra/live` read in it, its values put on
   * every result the page's live values cover, settled once they are (WS-1588). The same values a
   * reload would have the router inject, without the reload. A failed read changes nothing, and the
   * results read the catalogue as before. Already in `currency`: settled at once.
   */
  switchTo(currency: string): Promise<void>;
}

interface PageState {
  status: 'answered' | 'pending' | 'failed';
  data: LiveData | null;
  entries: Array<{ entry: VolatileRefreshEntry; token: number }>;
  controller: AbortController | null;
}

/**
 * The page load's live values. Off (`inline === null`), every call is today's behaviour: `register`
 * hands the result straight to the volatile refresh, `overlay` changes nothing, `navigate` and
 * `refresh` ask for nothing.
 *
 * On, each page has one state. The landing page's is the inline values; a navigation's starts
 * pending and settles when its `/_eldra/live` read does. A result registered on a page takes its
 * values the moment they are there. **A page whose read fails — 404, 503, an error — falls back
 * to the volatile refresh for its results**, which is exactly what that page did before live
 * values: a router that could not answer must not leave build-time values on screen. A result that
 * has reloaded since it registered (`token`) holds live data of its own and is left alone.
 */
export function createLiveValues(options: LiveValuesOptions): LiveValues {
  const enabled = options.inline !== null;
  const spelled = (currency: string): string | undefined =>
    currency === options.base ? undefined : currency;
  let page: PageState = {
    status: enabled ? 'answered' : 'failed',
    data: options.inline,
    entries: [],
    controller: null,
  };
  let refreshing: Promise<void> | null = null;
  /** The one read a currency switch is waiting on, shared by every result that asks for it. */
  let switching: { state: PageState; currency: string; promise: Promise<void> } | null = null;

  /** Only with somewhere to put the state off to; a caller that names no `afterHydration` gets it at once. */
  const hydrating = (): boolean =>
    options.afterHydration !== undefined && (options.hydrating?.() ?? false);

  /** `switched`: a currency switch, whose values are newer than any load since (WS-1588). */
  function apply(record: PageState['entries'][number], live: LiveData, switched = false): void {
    const { entry, token } = record;
    if (!switched && entry.token() !== token) return;
    const current = entry.read();
    const state = !hydrating();
    const { data, covered } = applyLiveValues(current, live, options.base, { state });
    if (!state) {
      // The state the router only marked: applied once the app has hydrated, from the page's
      // values then (a stale tab's refresh may have replaced them meanwhile).
      const landing = page;
      options.afterHydration?.(() => {
        if (page === landing && landing.data !== null) apply(record, landing.data, switched);
      });
    }
    if (data !== current) entry.write(data);
    if (covered) entry.shownIn?.(spelled(live.currency));
  }

  function settle(state: PageState, live: LiveData | null): void {
    if (page !== state) return;
    state.controller = null;
    if (live === null) {
      // Only the first answer decides; a stale tab's failed read keeps what the page has.
      if (state.status !== 'pending') return;
      state.status = 'failed';
      for (const { entry } of state.entries) options.fallback(entry);
      return;
    }
    state.status = 'answered';
    state.data = live;
    for (const record of state.entries) apply(record, live);
  }

  return {
    enabled,
    overlay(data) {
      if (!enabled || page.data === null) return data;
      return applyLiveValues(data, page.data, options.base, { state: !hydrating() }).data;
    },
    overlayWhole(data, currency) {
      if (!enabled || page.data === null || page.data.currency !== currency) return null;
      const { data: next, covered } = applyLiveValues(data, page.data, options.base, {
        state: !hydrating(),
      });
      return covered ? next : null;
    },
    register(entry) {
      if (!enabled) {
        options.fallback(entry);
        return;
      }
      const record = { entry, token: entry.token() };
      page.entries.push(record);
      if (page.status === 'answered' && page.data !== null) apply(record, page.data);
      else if (page.status === 'failed') options.fallback(entry);
    },
    navigate(path) {
      if (!enabled) return Promise.resolve();
      page.controller?.abort();
      const controller = new AbortController();
      const state: PageState = {
        status: 'pending',
        data: null,
        entries: [],
        controller,
      };
      page = state;
      refreshing = null;
      const answered = options.fetch(path, controller.signal).then(
        (live) => (controller.signal.aborted ? undefined : settle(state, live)),
        () => (controller.signal.aborted ? undefined : settle(state, null))
      );
      const superseded = new Promise<void>((resolve) =>
        controller.signal.addEventListener('abort', () => resolve(), { once: true })
      );
      return Promise.race([answered, superseded]);
    },
    switchTo(currency) {
      if (!enabled) return Promise.resolve();
      const state = page;
      // The page's values are already in it (back to the currency it landed in): put them back on
      // every result, which may have read another currency since. Nothing to fetch.
      if (state.status === 'answered' && state.data?.currency === currency) {
        for (const record of state.entries) apply(record, state.data, true);
        return Promise.resolve();
      }
      if (switching !== null && switching.state === state && switching.currency === currency) {
        return switching.promise;
      }
      const promise = options
        .fetch(options.currentPath(), new AbortController().signal, currency)
        .then(
          (live) => {
            if (live === null || live.currency !== currency || page !== state) return;
            state.status = 'answered';
            state.data = live;
            for (const record of state.entries) apply(record, live, true);
          },
          () => {}
        );
      switching = { state, currency, promise };
      return promise;
    },
    refresh() {
      if (!enabled) return Promise.resolve();
      const state = page;
      refreshing ??= options
        .fetch(options.currentPath(), new AbortController().signal)
        .then(
          (live) => {
            if (live !== null) settle(state, live);
          },
          () => {}
        )
        .finally(() => {
          refreshing = null;
        });
      return refreshing;
    },
  };
}

/** Hidden this long, a tab is stale when it comes back. */
export const STALE_AFTER_MS = 5 * 60 * 1000;

/**
 * Calls `onStale` once each time the tab comes back stale: restored from the back/forward cache
 * (`pageshow` with `persisted`), or visible again after more than `staleAfterMs` hidden. Event
 * listeners only, never an interval. Returns the function that removes them.
 */
export function watchStaleTab(
  target: Pick<Window, 'addEventListener' | 'removeEventListener'>,
  doc: Pick<Document, 'visibilityState' | 'addEventListener' | 'removeEventListener'>,
  onStale: () => void,
  options: { now?: () => number; staleAfterMs?: number } = {}
): () => void {
  const now = options.now ?? Date.now;
  const staleAfter = options.staleAfterMs ?? STALE_AFTER_MS;
  let hiddenAt: number | null = doc.visibilityState === 'hidden' ? now() : null;
  const onPageShow = (event: Event): void => {
    if ((event as PageTransitionEvent).persisted) {
      hiddenAt = null;
      onStale();
    }
  };
  const onVisibility = (): void => {
    if (doc.visibilityState === 'hidden') {
      hiddenAt = now();
      return;
    }
    const since = hiddenAt;
    hiddenAt = null;
    if (since !== null && now() - since > staleAfter) onStale();
  };
  target.addEventListener('pageshow', onPageShow);
  doc.addEventListener('visibilitychange', onVisibility);
  return () => {
    target.removeEventListener('pageshow', onPageShow);
    doc.removeEventListener('visibilitychange', onVisibility);
  };
}

/**
 * The build's answer under `baseKey` in `currency`, for a result whose read names a currency the
 * build never read in (`StorefrontRuntime.builtInLiveCurrency`). `stores` are where Nuxt keeps the
 * build's answers (the page payload, a navigation's `_payload.json`).
 *
 * - **Hydrating** a page the site's router wrote in `currency` (WS-1943): the answer with the
 *   page's live money on it, covered or not, marked `hydrating` — the page as served.
 * - After hydration: the answer only when the page's live values are in `currency` and cover all
 *   of it (WS-1588), else `null` and the result reads.
 */
export function builtInCurrencyAnswer<T>(
  stores: ReadonlyArray<Record<string, unknown> | undefined>,
  baseKey: string,
  currency: string,
  live: Pick<LiveValues, 'overlay' | 'overlayWhole'>,
  hydrating: boolean
): { data: T | null; hydrating?: boolean } | null {
  const store = stores.find((candidate) => candidate !== undefined && baseKey in candidate);
  if (store === undefined) return null;
  const answer = (store[baseKey] ?? null) as T | null;
  if (hydrating) return { data: answer === null ? null : live.overlay(answer), hydrating: true };
  if (answer === null) return null;
  const whole = live.overlayWhole(answer, currency);
  return whole === null ? null : { data: whole };
}

/**
 * How long a navigation in another currency than the build's waits for its live values (WS-2057).
 * The router answers within its own 150 ms budget, beside the payload Nuxt already waits for, so this
 * only bounds a slow or lost answer: past it the page renders and its results read, as before.
 */
export const NAVIGATION_LIVE_WAIT_MS = 1000;

/** `waiting`, or nothing after `ms`: whichever is first. Never rejects. */
export function waitAtMost(waiting: Promise<unknown>, ms: number): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, ms);
  });
  return Promise.race([
    waiting.then(
      () => undefined,
      () => undefined
    ),
    late,
  ]).finally(() => clearTimeout(timer));
}
