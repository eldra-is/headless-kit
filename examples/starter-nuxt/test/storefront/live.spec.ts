import { nextTick, ref } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EldraClient } from '@eldrajs/sdk';
import {
  applyLiveValues,
  builtInCurrencyAnswer,
  createLiveValues,
  fetchLiveData,
  liveDataUrl,
  parseLiveData,
  readInlineLiveData,
  waitAtMost,
  watchStaleTab,
  STALE_AFTER_MS,
  type LiveData,
} from '../../app/storefront/live';
import { readCurrencyCookie, withCurrencyCookie } from '../../app/storefront/currency';
import {
  createGatewayStorefront,
  type StorefrontPrerenderHandle,
} from '../../app/storefront/gateway';
import { mapPrerenderHandle } from '../../app/storefront/prerender';
import { createVolatileRefresher } from '../../app/storefront/refresh';
import type { VolatileRefreshEntry } from '../../app/storefront/refresh';
import type {
  StorefrontProduct,
  StorefrontProductListItem,
  StorefrontRoute,
} from '../../app/storefront/types';

/**
 * Live values (WS-1528): the router's `window.__ELDRA_DATA__` / `/_eldra/live/<path>` answers,
 * overlaid on the prerendered storefront results before hydration, and today's volatile refresh
 * whenever they are absent.
 */

function card(id: string, amount: number, extra: Partial<StorefrontProductListItem> = {}) {
  return {
    handle: id,
    title: `Product ${id}`,
    url: `/products/${id}`,
    price: { amount, compareAt: null, from: false },
    stock: 'in' as const,
    available: true,
    productId: id,
    ...extra,
  } satisfies StorefrontProductListItem;
}

function detail(amount: number): StorefrontProduct {
  return {
    ...card('p-1', amount),
    variantId: 'v-1',
    images: [],
    options: [],
    categoryTrail: [],
    description: '',
    inventory: 4,
  };
}

function liveData(currency: string, overrides: Partial<LiveData['values']> = {}): LiveData {
  return parseLiveData({
    gen: 7,
    currency,
    values: {
      product: {},
      variant: {},
      ...overrides,
    },
  })!;
}

describe('applyLiveValues — minor units to the storefront’s major units', () => {
  it('reads ISK with no minor digits and EUR with two', () => {
    const isk = liveData('ISK', {
      product: {
        'p-1': {
          price: 5990,
          minPrice: 4990,
          maxPrice: 5990,
          available: true,
          currency: 'ISK',
        },
      },
    });
    expect(applyLiveValues(card('p-1', 4500), isk, 'ISK').data.price.amount).toBe(4990);

    const eur = liveData('EUR', {
      product: {
        'p-1': {
          minPrice: 1999,
          maxPrice: 1999,
          compareAt: 2499,
          available: true,
          currency: 'EUR',
        },
      },
    });
    const next = applyLiveValues(
      [card('p-1', 18, { price: { amount: 18, currency: 'EUR' } })],
      eur,
      'ISK'
    );
    expect(next.data[0]!.price).toEqual({
      amount: 19.99,
      compareAt: 24.99,
      currency: 'EUR',
    });
    expect(next.covered).toBe(true);
  });

  it('gives a product page its first available variant’s price and that variant’s stock line', () => {
    const live = liveData('ISK', {
      product: {
        'p-1': {
          price: 6000,
          minPrice: 5000,
          maxPrice: 6000,
          available: true,
          currency: 'ISK',
        },
      },
      variant: {
        'v-1': { price: 6000, available: true, stock: 'low', currency: 'ISK' },
      },
    });
    const next = applyLiveValues(detail(5800), live, 'ISK').data;
    expect(next.price.amount).toBe(6000);
    expect(next.stock).toBe('low');
    // Stock counts are not in the live values, so the page keeps its own.
    expect(next.inventory).toBe(4);
  });

  it('hydrates a customer’s list price when the router wrote the customer parts (WS-2095)', () => {
    const raw = {
      gen: 1,
      currency: 'ISK',
      customerPrices: true,
      values: {
        product: {
          'p-1': {
            minPrice: 4000,
            maxPrice: 6000,
            listPrice: 5000,
            available: true,
            currency: 'ISK',
          },
        },
        variant: {},
      },
    };
    const live = parseLiveData(raw)!;
    expect(live.customerPrices).toBe(true);
    const hydrating = applyLiveValues([card('p-1', 5000)], live, 'ISK', { state: false }).data;
    expect(hydrating[0]!.price).toEqual({
      amount: 4000,
      compareAt: null,
      from: false,
      listPrice: 5000,
    });
    // Anything but `true` is an older router's page: no customer parts were written.
    expect(parseLiveData({ ...raw, customerPrices: 'yes' })!.customerPrices).toBeUndefined();
  });

  it('gives a signed-in customer’s list price with the state, never while the app hydrates (WS-2066)', () => {
    const live = liveData('ISK', {
      product: {
        'p-1': {
          minPrice: 4000,
          maxPrice: 6000,
          listPrice: 5000,
          available: true,
          currency: 'ISK',
        },
      },
      variant: {
        'v-1': { price: 4000, listPrice: 4800, available: true, stock: 'in', currency: 'ISK' },
      },
    });
    const grid = applyLiveValues([card('p-1', 5000)], live, 'ISK').data;
    expect(grid[0]!.price).toEqual({ amount: 4000, compareAt: null, from: false, listPrice: 5000 });
    // A product page whose amount is its variant’s takes the variant’s list price.
    expect(applyLiveValues(detail(5000), live, 'ISK').data.price.listPrice).toBe(4800);
    // Hydrating renders what the router served: the public page, with no list price.
    const hydrating = applyLiveValues([card('p-1', 5000)], live, 'ISK', { state: false }).data;
    expect(hydrating[0]!.price).toEqual({ amount: 4000, compareAt: null, from: false });
    // Public values again (signed out): the list price the page showed goes.
    const pub = liveData('ISK', {
      product: { 'p-1': { minPrice: 5000, maxPrice: 6000, available: true, currency: 'ISK' } },
    });
    const after = applyLiveValues(grid, pub, 'ISK').data;
    expect(after[0]!.price).toEqual({ amount: 5000, compareAt: null, from: false });
    // A list price that is not an amount is left out; the price is still read.
    const odd = parseLiveData({
      gen: 1,
      currency: 'ISK',
      values: {
        product: {
          'p-1': {
            minPrice: 4000,
            maxPrice: 4000,
            listPrice: '5000',
            available: true,
            currency: 'ISK',
          },
        },
        variant: {},
      },
    })!;
    expect(odd.values.product['p-1']).toEqual({
      compareAt: null,
      minPrice: 4000,
      maxPrice: 4000,
      available: true,
      currency: 'ISK',
    });
  });

  it('moves a price the build wrote in the store’s currency into the visitor’s, keeping `from`', () => {
    const live = liveData('EUR', {
      product: {
        'p-1': {
          minPrice: 1250,
          maxPrice: 1500,
          available: false,
          currency: 'EUR',
        },
      },
    });
    const grid = {
      items: [card('p-1', 1800, { price: { amount: 1800, from: true } })],
      total: 1,
      facets: { price: { min: 1800, max: 2200 } },
    };
    const overlay = applyLiveValues(grid, live, 'ISK');
    const next = overlay.data;
    expect(next.items[0]!.price).toEqual({
      amount: 12.5,
      compareAt: null,
      from: true,
      currency: 'EUR',
    });
    expect(next.items[0]!.available).toBe(false);
    expect(next.items[0]!.stock).toBe('out');
    // The price span is the store's currency's: the list is not wholly in EUR, so the switch reads it
    // there, where the platform answers the span in EUR (WS-1956).
    expect(overlay.covered).toBe(false);
  });

  it('keeps the price facet while the app hydrates, and reads the list again with the state (WS-1943, WS-1956)', () => {
    const live = liveData('EUR', {
      product: { 'p-1': { minPrice: 1250, maxPrice: 1500, available: true, currency: 'EUR' } },
    });
    const grid = {
      items: [card('p-1', 1800)],
      total: 1,
      facets: { price: { min: 1800, max: 2200 } },
    };
    const served = applyLiveValues(grid, live, 'ISK', { state: false });
    const hydrating = served.data;
    expect(hydrating.items[0]!.price.currency).toBe('EUR');
    expect(hydrating.facets.price).toEqual({ min: 1800, max: 2200 });
    expect(served.covered).toBe(true);
    expect(applyLiveValues(hydrating, live, 'ISK').covered).toBe(false);
    // A list with no price facet is wholly in the answer's currency.
    expect(applyLiveValues({ ...grid, facets: {} }, live, 'ISK').covered).toBe(true);
  });

  it('marks a record in another currency than the answer as not sold in it', () => {
    const live = liveData('EUR', {
      product: {
        'p-1': {
          minPrice: 4990,
          maxPrice: 4990,
          available: true,
          currency: 'ISK',
        },
      },
    });
    expect(applyLiveValues(card('p-1', 4500), live, 'ISK').data.price).toMatchObject({
      amount: 4990,
      soldInCurrency: false,
    });
  });

  it('keeps baked data for ids it does not name, at the very same reference', () => {
    const items = [card('p-1', 10), card('p-2', 20)];
    const live = liveData('ISK', {
      product: {
        'p-2': { minPrice: 25, maxPrice: 25, available: true, currency: 'ISK' },
      },
    });
    const next = applyLiveValues(items, live, 'ISK');
    expect(next.data[0]).toBe(items[0]);
    expect(next.data[1]!.price.amount).toBe(25);
    expect(next.covered).toBe(false);
    // Values equal to the build's change nothing at all.
    const same = liveData('ISK', {
      product: {
        'p-1': { minPrice: 10, maxPrice: 10, available: true, currency: 'ISK' },
      },
    });
    expect(applyLiveValues(items, same, 'ISK').data).toBe(items);
  });

  it('reads no data from what is not the router’s shape', () => {
    expect(parseLiveData(null)).toBeNull();
    expect(parseLiveData({ currency: 'isk', values: {} })).toBeNull();
    expect(readInlineLiveData({})).toBeNull();
    const parsed = parseLiveData({
      gen: 1,
      currency: 'ISK',
      values: {
        product: {
          good: { minPrice: 1, maxPrice: 1, available: true },
          bad: { minPrice: 'x' },
        },
      },
    });
    expect(Object.keys(parsed!.values.product)).toEqual(['good']);
    expect(parsed!.values.product.good!.currency).toBe('ISK');
    expect(
      readInlineLiveData({
        __ELDRA_DATA__: { gen: 1, currency: 'ISK', values: {} },
      })
    ).not.toBeNull();
  });
});

describe('fetchLiveData', () => {
  it('asks `/_eldra/live/<path>`, and answers null for a 404, a 503 and a failure', async () => {
    expect(liveDataUrl('/products/x', 'EUR')).toBe('/_eldra/live/products/x?currency=EUR');
    expect(liveDataUrl('/')).toBe('/_eldra/live/');
    const urls: string[] = [];
    const answer = (status: number, body: unknown = {}) =>
      (async (url: string) => {
        urls.push(url);
        return new Response(JSON.stringify(body), { status });
      }) as unknown as typeof fetch;
    const body = {
      gen: 1,
      currency: 'ISK',
      values: { product: {}, variant: {} },
    };
    expect(await fetchLiveData('/a', { fetch: answer(200, body) })).toMatchObject({
      currency: 'ISK',
    });
    expect(await fetchLiveData('/a', { fetch: answer(404) })).toBeNull();
    expect(await fetchLiveData('/a', { fetch: answer(503) })).toBeNull();
    const failing = (async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;
    expect(await fetchLiveData('/a', { fetch: failing })).toBeNull();
    expect(urls).toEqual(['/_eldra/live/a', '/_eldra/live/a', '/_eldra/live/a']);
  });
});

/** A storefront result's refresh entry, over a plain box. */
function entryOver<T>(initial: T): {
  entry: VolatileRefreshEntry;
  box: { data: T; token: number; shownIn: Array<string | undefined> };
} {
  const box = {
    data: initial,
    token: 1,
    shownIn: [] as Array<string | undefined>,
  };
  return {
    box,
    entry: {
      read: () => box.data,
      write: (next) => {
        box.data = next as T;
      },
      setRevalidating: () => {},
      token: () => box.token,
      shownIn: (currency) => box.shownIn.push(currency),
    },
  };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

const P1_ISK = liveData('ISK', {
  product: {
    'p-1': { minPrice: 12, maxPrice: 12, available: true, currency: 'ISK' },
  },
});

describe('createLiveValues — the page load', () => {
  it('without inline values is today’s behaviour: the refresh, and no live read at all', async () => {
    const fallback = vi.fn();
    const fetchLive = vi.fn(async () => P1_ISK);
    const live = createLiveValues({
      inline: null,
      base: 'ISK',
      fetch: fetchLive,
      currentPath: () => '/',
      fallback,
    });
    const { entry, box } = entryOver([card('p-1', 10)]);
    live.register(entry);
    live.navigate('/products/p-1');
    await live.refresh();
    expect(live.enabled).toBe(false);
    expect(fallback).toHaveBeenCalledWith(entry);
    expect(fetchLive).not.toHaveBeenCalled();
    const baked = box.data;
    expect(live.overlay(baked)).toBe(baked);
  });

  it('paints the inline values, says which currency, and refreshes nothing', () => {
    const fallback = vi.fn();
    const live = createLiveValues({
      inline: P1_ISK,
      base: 'ISK',
      fetch: async () => null,
      currentPath: () => '/',
      fallback,
    });
    expect(live.overlay([card('p-1', 10)])[0]!.price.amount).toBe(12);
    const { entry, box } = entryOver([card('p-1', 10)]);
    live.register(entry);
    expect(box.data[0]!.price.amount).toBe(12);
    expect(box.shownIn).toEqual([undefined]);
    expect(fallback).not.toHaveBeenCalled();
  });

  it('paints only the money while the app hydrates, and the state once it has (WS-1725)', () => {
    const soldOut = liveData('ISK', {
      product: {
        'p-1': { price: 12, minPrice: 12, maxPrice: 12, available: false, currency: 'ISK' },
      },
      variant: { 'v-1': { price: 12, available: false, stock: 'out', currency: 'ISK' } },
    });
    let hydrating = true;
    const queued: Array<() => void> = [];
    const live = createLiveValues({
      inline: soldOut,
      base: 'ISK',
      fetch: async () => null,
      currentPath: () => '/',
      fallback: () => {},
      hydrating: () => hydrating,
      afterHydration: (run) => queued.push(run),
    });
    // The router changed the amounts' text and only the state markers' attributes: the first
    // client render takes the one and keeps the other as built.
    const cards = live.overlay([card('p-1', 10)]);
    expect(cards[0]).toMatchObject({ price: { amount: 12 }, available: true, stock: 'in' });
    const page = live.overlay(detail(10));
    expect(page).toMatchObject({ price: { amount: 12 }, available: true, stock: 'in' });

    const { entry, box } = entryOver(cards);
    live.register(entry);
    const detailResult = entryOver(page);
    live.register(detailResult.entry);
    expect(box.data).toBe(cards);
    expect(box.shownIn).toEqual([undefined]);

    hydrating = false;
    for (const run of queued.splice(0)) run();
    expect(box.data[0]).toMatchObject({ price: { amount: 12 }, available: false, stock: 'out' });
    expect(detailResult.box.data).toMatchObject({ available: false, stock: 'out' });
    // After hydration an overlay is whole again: a navigation's page is not a hydration.
    expect(live.overlay([card('p-1', 10)])[0]).toMatchObject({ available: false, stock: 'out' });
  });

  it('leaves a result that reloaded before hydration ended with its own answer (WS-1725)', () => {
    let hydrating = true;
    const queued: Array<() => void> = [];
    const live = createLiveValues({
      inline: liveData('ISK', {
        product: { 'p-1': { minPrice: 12, maxPrice: 12, available: false, currency: 'ISK' } },
      }),
      base: 'ISK',
      fetch: async () => null,
      currentPath: () => '/',
      fallback: () => {},
      hydrating: () => hydrating,
      afterHydration: (run) => queued.push(run),
    });
    const { entry, box } = entryOver(live.overlay([card('p-1', 10)]));
    live.register(entry);
    box.token = 2;
    box.data = [card('p-1', 15)];
    hydrating = false;
    for (const run of queued.splice(0)) run();
    expect(box.data[0]).toMatchObject({ price: { amount: 15 }, available: true });
  });

  it('puts a value wholly in the answer’s currency, or answers null (WS-1588)', () => {
    const eur = liveData('EUR', {
      product: { 'p-1': { minPrice: 3000, maxPrice: 3000, available: true, currency: 'EUR' } },
    });
    const live = createLiveValues({
      inline: eur,
      base: 'ISK',
      fetch: async () => null,
      currentPath: () => '/',
      fallback: () => {},
    });
    expect(live.overlayWhole([card('p-1', 10)], 'EUR')![0]!.price).toMatchObject({
      amount: 30,
      currency: 'EUR',
    });
    // Another currency than the answer's, and a product the answer does not name.
    expect(live.overlayWhole([card('p-1', 10)], 'USD')).toBeNull();
    expect(live.overlayWhole([card('p-1', 10), card('p-2', 10)], 'EUR')).toBeNull();

    const off = createLiveValues({
      inline: null,
      base: 'ISK',
      fetch: async () => null,
      currentPath: () => '/',
      fallback: () => {},
    });
    expect(off.overlayWhole([card('p-1', 10)], 'EUR')).toBeNull();
  });

  it('asks for a navigation’s values when it starts, before the page has a result', async () => {
    const answer = deferred<LiveData | null>();
    const paths: string[] = [];
    const live = createLiveValues({
      inline: P1_ISK,
      base: 'ISK',
      fetch: (path) => {
        paths.push(path);
        return answer.promise;
      },
      currentPath: () => '/products/p-1',
      fallback: vi.fn(),
    });
    live.navigate('/products/p-1');
    // In flight beside the payload, before any block of the destination exists.
    expect(paths).toEqual(['/products/p-1']);
    const { entry, box } = entryOver(detail(10));
    live.register(entry);
    expect(box.data.price.amount).toBe(10);
    answer.resolve(
      liveData('ISK', {
        product: {
          'p-1': {
            price: 15,
            minPrice: 15,
            maxPrice: 15,
            available: true,
            currency: 'ISK',
          },
        },
      })
    );
    await nextTick();
    expect(box.data.price.amount).toBe(15);
  });

  it('hands a page whose read fails to the refresh, and leaves a reloaded result alone', async () => {
    const answer = deferred<LiveData | null>();
    const fallback = vi.fn();
    const live = createLiveValues({
      inline: P1_ISK,
      base: 'ISK',
      fetch: () => answer.promise,
      currentPath: () => '/b',
      fallback,
    });
    live.navigate('/b');
    const { entry } = entryOver([card('p-1', 10)]);
    live.register(entry);
    answer.resolve(null);
    await nextTick();
    expect(fallback).toHaveBeenCalledExactlyOnceWith(entry);
    // A result registered after the failure goes straight to the refresh too.
    const late = entryOver([card('p-2', 10)]);
    live.register(late.entry);
    expect(fallback).toHaveBeenLastCalledWith(late.entry);

    // A result that reloaded (its own live read) is not overwritten by a later answer.
    const again = deferred<LiveData | null>();
    const second = createLiveValues({
      inline: P1_ISK,
      base: 'ISK',
      fetch: () => again.promise,
      currentPath: () => '/c',
      fallback: vi.fn(),
    });
    second.navigate('/c');
    const reloaded = entryOver([card('p-1', 10)]);
    second.register(reloaded.entry);
    reloaded.box.token = 2;
    again.resolve(P1_ISK);
    await nextTick();
    expect(reloaded.box.data[0]!.price.amount).toBe(10);
  });

  it('settles a navigation once its values answer or fail, and a superseded one at once (WS-2057)', async () => {
    const first = deferred<LiveData | null>();
    const second = deferred<LiveData | null>();
    const answers = [first.promise, second.promise];
    const live = createLiveValues({
      inline: P1_ISK,
      base: 'ISK',
      fetch: () => answers.shift()!,
      currentPath: () => '/b',
      fallback: vi.fn(),
    });
    const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
    let firstSettled = false;
    let secondSettled = false;
    void live.navigate('/a').then(() => (firstSettled = true));
    await flush();
    expect(firstSettled).toBe(false);
    void live.navigate('/b').then(() => (secondSettled = true));
    await flush();
    expect(firstSettled).toBe(true);
    expect(secondSettled).toBe(false);
    second.resolve(P1_ISK);
    await flush();
    expect(secondSettled).toBe(true);
    // Settled means applied: a result created now takes the values with nothing pending.
    const { entry, box } = entryOver([card('p-1', 10)]);
    live.register(entry);
    expect(box.data[0]!.price.amount).not.toBe(10);
  });

  it('settles a navigation whose values fail, without rejecting', async () => {
    const live = createLiveValues({
      inline: P1_ISK,
      base: 'ISK',
      fetch: () => Promise.reject(new Error('down')),
      currentPath: () => '/b',
      fallback: vi.fn(),
    });
    await expect(live.navigate('/b')).resolves.toBeUndefined();
  });

  it('waits at most the given time, and never rejects (WS-2057)', async () => {
    vi.useFakeTimers();
    try {
      let done = false;
      void waitAtMost(new Promise(() => undefined), 1000).then(() => (done = true));
      await vi.advanceTimersByTimeAsync(999);
      expect(done).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      expect(done).toBe(true);
      await expect(waitAtMost(Promise.reject(new Error('x')), 1000)).resolves.toBeUndefined();
      await expect(waitAtMost(Promise.resolve(7), 1000)).resolves.toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
  });

  it('drops the answer for a page the visitor has already left', async () => {
    const first = deferred<LiveData | null>();
    const answers = [first.promise, Promise.resolve(null)];
    const fallback = vi.fn();
    const live = createLiveValues({
      inline: P1_ISK,
      base: 'ISK',
      fetch: () => answers.shift()!,
      currentPath: () => '/b',
      fallback,
    });
    live.navigate('/a');
    const left = entryOver([card('p-1', 10)]);
    live.register(left.entry);
    live.navigate('/b');
    first.resolve(P1_ISK);
    await nextTick();
    expect(left.box.data[0]!.price.amount).toBe(10);
    expect(fallback).not.toHaveBeenCalledWith(left.entry);
  });

  it('refreshes a stale page once, however often it is asked meanwhile', async () => {
    const answer = deferred<LiveData | null>();
    const fetchLive = vi.fn(() => answer.promise);
    const live = createLiveValues({
      inline: P1_ISK,
      base: 'ISK',
      fetch: fetchLive,
      currentPath: () => '/',
      fallback: vi.fn(),
    });
    const { entry, box } = entryOver([card('p-1', 10)]);
    live.register(entry);
    const one = live.refresh();
    const two = live.refresh();
    expect(fetchLive).toHaveBeenCalledTimes(1);
    answer.resolve(
      liveData('ISK', {
        product: {
          'p-1': {
            minPrice: 30,
            maxPrice: 30,
            available: true,
            currency: 'ISK',
          },
        },
      })
    );
    await Promise.all([one, two]);
    expect(box.data[0]!.price.amount).toBe(30);
  });
});

describe('watchStaleTab', () => {
  function fakeTab() {
    const listeners = new Map<string, (event: Event) => void>();
    const target = {
      addEventListener: (type: string, listener: (event: Event) => void) =>
        listeners.set(type, listener),
      removeEventListener: (type: string) => listeners.delete(type),
    };
    const doc = {
      visibilityState: 'visible' as DocumentVisibilityState,
      ...target,
    };
    return { listeners, target, doc };
  }

  it('fires once on a back/forward-cache restore, and not on an ordinary pageshow', () => {
    const tab = fakeTab();
    const onStale = vi.fn();
    watchStaleTab(tab.target as never, tab.doc as never, onStale);
    tab.listeners.get('pageshow')!({ persisted: false } as unknown as Event);
    expect(onStale).not.toHaveBeenCalled();
    tab.listeners.get('pageshow')!({ persisted: true } as unknown as Event);
    expect(onStale).toHaveBeenCalledTimes(1);
  });

  it('fires once when the tab comes back after more than five minutes hidden', () => {
    const tab = fakeTab();
    const onStale = vi.fn();
    let now = 0;
    const stop = watchStaleTab(tab.target as never, tab.doc as never, onStale, {
      now: () => now,
    });
    const toggle = (state: DocumentVisibilityState) => {
      tab.doc.visibilityState = state;
      tab.listeners.get('visibilitychange')!({} as Event);
    };
    toggle('hidden');
    now += 60_000;
    toggle('visible');
    expect(onStale).not.toHaveBeenCalled();
    toggle('hidden');
    now += STALE_AFTER_MS + 1;
    toggle('visible');
    toggle('visible');
    expect(onStale).toHaveBeenCalledTimes(1);
    stop();
    expect(tab.listeners.size).toBe(0);
  });
});

describe('the `eldra_currency` cookie', () => {
  function jar(initial = '') {
    const writes: string[] = [];
    let cookies = initial;
    return {
      writes,
      get cookie() {
        return cookies;
      },
      set cookie(value: string) {
        writes.push(value);
        const [pair] = value.split(';');
        cookies = value.includes('Max-Age=0') ? '' : pair!;
      },
    };
  }
  function memory(initial: string | null = null) {
    let stored = initial;
    return {
      read: () => stored,
      remember: (code: string) => {
        stored = code;
      },
      forget: () => {
        stored = null;
      },
    };
  }

  it('is written beside the stored choice: the whole site, a year, Lax, readable by script', () => {
    const cookies = jar();
    const preference = withCurrencyCookie(memory(), cookies);
    preference.remember('EUR');
    expect(cookies.writes).toEqual(['eldra_currency=EUR; Path=/; Max-Age=31536000; SameSite=Lax']);
    expect(readCurrencyCookie(cookies)).toBe('EUR');
    preference.forget();
    expect(cookies.writes[1]).toBe('eldra_currency=; Path=/; Max-Age=0; SameSite=Lax');
    expect(readCurrencyCookie(cookies)).toBeNull();
  });

  it('copies an older stored choice into the cookie, and reads the cookie when storage has none', () => {
    const cookies = jar();
    expect(withCurrencyCookie(memory('USD'), cookies).read()).toBe('USD');
    expect(readCurrencyCookie(cookies)).toBe('USD');
    expect(withCurrencyCookie(memory(), jar('a=1; eldra_currency=EUR')).read()).toBe('EUR');
  });
});

// ---------------------------------------------------------------------------------------------
// Through the gateway storefront, the way the plugin wires it
// ---------------------------------------------------------------------------------------------

function fakeRoute(): StorefrontRoute {
  return {
    productHandle: null,
    collectionHandle: null,
    orderToken: null,
    query: null,
    page: 1,
    sort: null,
    columns: null,
    filters: {},
    setQuery: () => {},
  } as unknown as StorefrontRoute;
}

const META = { page: 1, pageSize: 24, total: 1, totalPages: 1, rows: 1 };

const ONE_ROW = [
  { id: 'p-1', slug: 'p-1', title: 'P', status: 'ACTIVE', minPrice: 4500, maxPrice: 4500 },
];

function listingClient(
  rows: Array<Record<string, unknown>> = ONE_ROW,
  total = rows.length
): {
  client: EldraClient;
  reads: Array<Record<string, unknown>>;
} {
  const reads: Array<Record<string, unknown>> = [];
  const client = {
    catalog: {
      listProducts: async (query: Record<string, unknown>) => {
        reads.push(query);
        return { data: rows, meta: { ...META, total, rows: rows.length } };
      },
      listCollectionProducts: async (_slug: string, query: Record<string, unknown>) => {
        reads.push(query);
        return { data: rows, meta: { ...META, total, rows: rows.length } };
      },
    },
  } as unknown as EldraClient;
  return { client, reads };
}

const COMMERCE = {
  currency: 'ISK',
  currencies: ['ISK', 'EUR'],
  taxInclusivePricing: true,
  defaultTaxRate: 0.24,
} as never;

/** A browser hydrating `payload`, with or without the router's inline values. */
function hydrate(
  payload: Record<string, unknown>,
  inline: LiveData | null,
  rows: Array<Record<string, unknown>> = ONE_ROW,
  total = rows.length,
  fetchLive: (
    path: string,
    signal: AbortSignal,
    currency?: string
  ) => Promise<LiveData | null> = async () => null
) {
  const { client, reads } = listingClient(rows, total);
  // Reached through the closure once the storefront below exists, as the plugin's refresher does.
  const refresher = createVolatileRefresher(
    (ids) => source.catalog.volatileByIds(ids),
    () => {}
  );
  const live = createLiveValues({
    inline,
    base: 'ISK',
    fetch: fetchLive,
    currentPath: () => '/',
    fallback: (entry) => refresher.register(entry),
  });
  // As the plugin after hydration: only a key the build answered has a handle.
  const prerender = <T>(key: string): StorefrontPrerenderHandle<T> | null => {
    if (!(key in payload)) return null;
    const value = payload[key] as T | null;
    const handle = {
      answered: { data: value },
      settled: Promise.resolve({ data: value, error: null }),
    };
    return live.enabled ? mapPrerenderHandle(handle, (data) => live.overlay(data)) : handle;
  };
  // The plugin's lookup (`app/plugins/eldra-storefront.ts`): the build's answer, only when the
  // router's values put all of it in the asked currency.
  const builtInLiveCurrency = <T>(baseKey: string, currency: string) => {
    if (!(baseKey in payload) || payload[baseKey] === null) return null;
    const whole = live.overlayWhole(payload[baseKey] as T, currency);
    return whole === null ? null : { data: whole };
  };
  const source = createGatewayStorefront(client, {
    route: fakeRoute(),
    commerce: COMMERCE,
    runtime: {
      prerender,
      builtInLiveCurrency,
      // As the plugin: `undefined` is the store's own currency.
      currencySwitch: (currency) => (live.enabled ? live.switchTo(currency ?? 'ISK') : null),
      register: (entry) => live.register(entry),
    },
  });
  return { source, reads, refresher };
}

/** What the build left in the payload for one collection grid. */
async function buildPayload(
  rows: Array<Record<string, unknown>> = ONE_ROW,
  opts: { page: number; pageSize: number; sort?: string } = { page: 1, pageSize: 24 },
  total = rows.length
): Promise<{
  payload: Record<string, unknown>;
  key: string;
}> {
  const { client } = listingClient(rows, total);
  const payload: Record<string, unknown> = {};
  const loads: Array<Promise<unknown>> = [];
  createGatewayStorefront(client, {
    route: fakeRoute(),
    commerce: COMMERCE,
    runtime: {
      prerender<T>(key: string, load: () => Promise<T | null>) {
        const settled = load().then((data) => {
          payload[key] = data;
          return { data, error: null };
        });
        loads.push(settled);
        return { answered: null, settled };
      },
    },
  }).catalog.collectionProducts(ref({ slug: 'knit' }), ref(opts));
  await Promise.all(loads);
  return { payload, key: Object.keys(payload)[0]! };
}

async function settle(): Promise<void> {
  for (let turn = 0; turn < 16; turn += 1) await nextTick();
}

describe('gateway storefront — live values over the payload', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('hydrates with the live values, keeps them once the load settles, and refreshes nothing', async () => {
    const { payload } = await buildPayload();
    const { source, reads, refresher } = hydrate(
      payload,
      liveData('ISK', {
        product: {
          'p-1': {
            minPrice: 4990,
            maxPrice: 4990,
            available: true,
            currency: 'ISK',
          },
        },
      })
    );
    const grid = source.catalog.collectionProducts(
      ref({ slug: 'knit' }),
      ref({ page: 1, pageSize: 24 })
    );
    // Synchronously, before the first client render.
    expect(grid.data.value?.items[0]?.price.amount).toBe(4990);
    await settle();
    expect(grid.data.value?.items[0]?.price.amount).toBe(4990);
    await refresher.refresh();
    expect(grid.revalidating.value.size).toBe(0);
    expect(reads).toEqual([]);
  });

  it('without live values hydrates the build’s values and refreshes them, as before', async () => {
    const { payload } = await buildPayload();
    const { source, reads, refresher } = hydrate(payload, null);
    const grid = source.catalog.collectionProducts(
      ref({ slug: 'knit' }),
      ref({ page: 1, pageSize: 24 })
    );
    expect(grid.data.value?.items[0]?.price.amount).toBe(4500);
    await refresher.refresh();
    expect(reads.map((read) => read.filter)).toEqual([['id:in:p-1']]);
  });

  it('does not read the catalogue again when the visitor’s currency is the one the router answered in', async () => {
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => (key === 'eldra.currency' ? 'EUR' : null),
      setItem: () => {},
      removeItem: () => {},
    });
    const { payload } = await buildPayload();
    const eur = liveData('EUR', {
      product: {
        'p-1': {
          minPrice: 3000,
          maxPrice: 3000,
          available: true,
          currency: 'EUR',
        },
      },
    });
    const { source, reads } = hydrate(payload, eur);
    const grid = source.catalog.collectionProducts(
      ref({ slug: 'knit' }),
      ref({ page: 1, pageSize: 24 })
    );
    expect(grid.data.value?.items[0]?.price).toMatchObject({
      amount: 30,
      currency: 'EUR',
    });
    await source.currency.start(async () => null);
    await settle();
    expect(source.currency.requested.value).toBe('EUR');
    expect(reads).toEqual([]);
    expect(grid.data.value?.items[0]?.price.amount).toBe(30);
  });

  it('starts a grid created after the currency settled from the build’s copy, in the router’s currency (WS-1588)', async () => {
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => (key === 'eldra.currency' ? 'EUR' : null),
      setItem: () => {},
      removeItem: () => {},
    });
    const { payload } = await buildPayload();
    const eur = liveData('EUR', {
      product: {
        'p-1': { minPrice: 3000, maxPrice: 3000, available: true, currency: 'EUR' },
      },
    });
    const { source, reads } = hydrate(payload, eur);
    await source.currency.start(async () => null);
    await settle();
    expect(source.currency.requested.value).toBe('EUR');

    // A block that mounts only now keys its read by EUR, which the build never made.
    const grid = source.catalog.collectionProducts(
      ref({ slug: 'knit' }),
      ref({ page: 1, pageSize: 24 })
    );
    expect(grid.pending.value).toBe(false);
    expect(grid.data.value?.items[0]?.price).toMatchObject({ amount: 30, currency: 'EUR' });
    await settle();
    expect(reads).toEqual([]);
  });

  it('still reads a late grid when the router’s values do not cover every product in it', async () => {
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => (key === 'eldra.currency' ? 'EUR' : null),
      setItem: () => {},
      removeItem: () => {},
    });
    const { payload } = await buildPayload();
    const { source, reads } = hydrate(payload, liveData('EUR'));
    await source.currency.start(async () => null);
    await settle();
    source.catalog.collectionProducts(ref({ slug: 'knit' }), ref({ page: 1, pageSize: 24 }));
    await settle();
    expect(reads).toHaveLength(1);
    expect(reads[0]).toMatchObject({ currency: 'EUR' });
  });

  describe('a grid sorted by price, in the router’s currency (WS-1588)', () => {
    // Cheaper in krónur, dearer in euros: the build's order is not the euro order.
    const ROWS = [
      { id: 'p-a', slug: 'p-a', title: 'A', status: 'ACTIVE', minPrice: 3000, maxPrice: 3000 },
      { id: 'p-b', slug: 'p-b', title: 'B', status: 'ACTIVE', minPrice: 5000, maxPrice: 5000 },
    ];
    const EUR = liveData('EUR', {
      product: {
        'p-a': { minPrice: 4000, maxPrice: 4000, available: true, currency: 'EUR' },
        'p-b': { minPrice: 2500, maxPrice: 2500, available: true, currency: 'EUR' },
      },
    });
    const PRICE_ASC = { page: 1, pageSize: 24, sort: 'price-asc' };

    async function eurVisitor(total = ROWS.length, opts: typeof PRICE_ASC = PRICE_ASC) {
      vi.stubGlobal('localStorage', {
        getItem: (key: string) => (key === 'eldra.currency' ? 'EUR' : null),
        setItem: () => {},
        removeItem: () => {},
      });
      const { payload } = await buildPayload(ROWS, opts, total);
      return hydrate(payload, EUR, ROWS, total);
    }

    it('orders a whole hydrated list by its euro prices, reading nothing', async () => {
      const { source, reads } = await eurVisitor();
      const grid = source.catalog.collectionProducts(ref({ slug: 'knit' }), ref(PRICE_ASC));
      expect(grid.data.value?.items.map((item) => item.productId)).toEqual(['p-a', 'p-b']);
      await source.currency.start(async () => null);
      await settle();
      expect(grid.data.value?.items.map((item) => item.productId)).toEqual(['p-b', 'p-a']);
      expect(reads).toEqual([]);
    });

    it('orders a whole list a late grid takes from the build by its euro prices', async () => {
      const { source, reads } = await eurVisitor();
      await source.currency.start(async () => null);
      await settle();
      const grid = source.catalog.collectionProducts(ref({ slug: 'knit' }), ref(PRICE_ASC));
      expect(grid.data.value?.items.map((item) => item.productId)).toEqual(['p-b', 'p-a']);
      await settle();
      expect(reads).toEqual([]);
    });

    it('reads a page of a longer list in euros: other products may come first', async () => {
      const { source, reads } = await eurVisitor(40);
      source.catalog.collectionProducts(ref({ slug: 'knit' }), ref(PRICE_ASC));
      await source.currency.start(async () => null);
      await settle();
      expect(reads).toHaveLength(1);
      expect(reads[0]).toMatchObject({ currency: 'EUR', sort: ['minPrice'] });
    });
  });

  describe('a currency switch on the page (WS-1588)', () => {
    const ROWS = [
      { id: 'p-a', slug: 'p-a', title: 'A', status: 'ACTIVE', minPrice: 3000, maxPrice: 3000 },
      { id: 'p-b', slug: 'p-b', title: 'B', status: 'ACTIVE', minPrice: 5000, maxPrice: 5000 },
    ];
    const ISK = liveData('ISK', {
      product: {
        'p-a': { minPrice: 3000, maxPrice: 3000, available: true, currency: 'ISK' },
        'p-b': { minPrice: 5000, maxPrice: 5000, available: true, currency: 'ISK' },
      },
    });
    const EUR = liveData('EUR', {
      product: {
        'p-a': { minPrice: 4000, maxPrice: 4000, available: true, currency: 'EUR' },
        'p-b': { minPrice: 2500, maxPrice: 2500, available: true, currency: 'EUR' },
      },
    });
    const PRICE_ASC = { page: 1, pageSize: 24, sort: 'price-asc' };

    async function iskVisitor(answer: LiveData | null | ((currency?: string) => LiveData | null)) {
      vi.stubGlobal('localStorage', {
        getItem: () => null,
        setItem: () => {},
        removeItem: () => {},
      });
      const asked: Array<string | undefined> = [];
      const { payload } = await buildPayload(ROWS, PRICE_ASC);
      const hydrated = hydrate(
        payload,
        ISK,
        ROWS,
        ROWS.length,
        async (_path, _signal, currency) => {
          asked.push(currency);
          return typeof answer === 'function' ? answer(currency) : answer;
        }
      );
      const grid = hydrated.source.catalog.collectionProducts(
        ref({ slug: 'knit' }),
        ref(PRICE_ASC)
      );
      await hydrated.source.currency.start(async () => null);
      await settle();
      return { ...hydrated, grid, asked };
    }

    it('takes the new currency from one router read, ordered by it, reading no catalogue', async () => {
      const { source, reads, grid, asked } = await iskVisitor(EUR);
      expect(grid.data.value?.items.map((item) => item.productId)).toEqual(['p-a', 'p-b']);
      source.currency.choose('EUR');
      await settle();
      expect(asked).toEqual(['EUR']);
      expect(reads).toEqual([]);
      expect(grid.data.value?.items.map((item) => item.price)).toEqual([
        expect.objectContaining({ amount: 25, currency: 'EUR' }),
        expect.objectContaining({ amount: 40, currency: 'EUR' }),
      ]);
    });

    it('goes back to the landing currency from the page’s own values after a switch that read', async () => {
      const { source, reads, grid, asked } = await iskVisitor((currency) =>
        currency === 'ISK' ? ISK : null
      );
      source.currency.choose('EUR');
      await settle();
      expect(reads).toHaveLength(1);
      source.currency.choose('ISK');
      await settle();
      // The page still holds the krónur it landed with: back on screen, nothing fetched.
      expect(asked).toEqual(['EUR']);
      expect(reads).toHaveLength(1);
      expect(grid.data.value?.items.map((item) => item.price.amount)).toEqual([3000, 5000]);
    });

    it('reads the catalogue as before when the router cannot answer', async () => {
      const { source, reads, asked } = await iskVisitor(null);
      source.currency.choose('EUR');
      await settle();
      expect(asked).toEqual(['EUR']);
      expect(reads).toHaveLength(1);
      expect(reads[0]).toMatchObject({ currency: 'EUR' });
    });
  });

  it('still reads the catalogue when the visitor’s currency is not the one the router answered in', async () => {
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => (key === 'eldra.currency' ? 'EUR' : null),
      setItem: () => {},
      removeItem: () => {},
    });
    const { payload } = await buildPayload();
    const { source, reads } = hydrate(payload, P1_ISK);
    source.catalog.collectionProducts(ref({ slug: 'knit' }), ref({ page: 1, pageSize: 24 }));
    await source.currency.start(async () => null);
    await settle();
    expect(reads).toHaveLength(1);
    expect(reads[0]).toMatchObject({ currency: 'EUR' });
  });
});

// ---------------------------------------------------------------------------------------------
// A page the site's router wrote in the visitor's currency (WS-1943: one prerender per page)
// ---------------------------------------------------------------------------------------------

/**
 * A browser hydrating a default-currency `payload` the router served in `served`: the currency
 * store starts in it (`useEldraPageCurrency()` from `window.__ELDRA_CURRENCY__`), and the runtime is
 * the plugin's, hydration included, until `hydrated()` ends it and runs what waited for it.
 */
function hydrateServed(
  payload: Record<string, unknown>,
  inline: LiveData | null,
  served: string,
  rows: Array<Record<string, unknown>> = ONE_ROW,
  total = rows.length
) {
  const { client, reads } = listingClient(rows, total);
  let hydrating = true;
  const waiting: Array<() => void> = [];
  const afterHydration = (run: () => void): void => {
    if (hydrating) waiting.push(run);
    else run();
  };
  const refresher = createVolatileRefresher(
    (ids) => source.catalog.volatileByIds(ids),
    () => {}
  );
  const live = createLiveValues({
    inline,
    base: 'ISK',
    fetch: async () => null,
    currentPath: () => '/',
    fallback: (entry) => refresher.register(entry),
    hydrating: () => hydrating,
    afterHydration,
  });
  const prerender = <T>(key: string): StorefrontPrerenderHandle<T> | null => {
    if (!hydrating && !(key in payload)) return null;
    const value = (key in payload ? payload[key] : null) as T | null;
    const handle = {
      // A key the build did not answer is a read the hydrating client would have to make.
      answered: key in payload ? { data: value } : null,
      settled: Promise.resolve({ data: value, error: null }),
    };
    return live.enabled ? mapPrerenderHandle(handle, (data) => live.overlay(data)) : handle;
  };
  const source = createGatewayStorefront(client, {
    route: fakeRoute(),
    commerce: COMMERCE,
    currencyPages: { pageCurrency: served },
    runtime: {
      prerender,
      builtInLiveCurrency: <T>(baseKey: string, currency: string) =>
        builtInCurrencyAnswer<T>([payload], baseKey, currency, live, hydrating),
      afterHydration,
      currencySwitch: (currency) => (live.enabled ? live.switchTo(currency ?? 'ISK') : null),
      register: (entry) => live.register(entry),
    },
  });
  const hydrated = (): void => {
    hydrating = false;
    for (const run of waiting.splice(0)) run();
  };
  return { source, reads, hydrated };
}

describe('gateway storefront — a page the router wrote in the visitor’s currency (WS-1943)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  // The visitor's choice, which the cookie the router read carries too.
  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => (key === 'eldra.currency' ? 'EUR' : null),
      setItem: () => {},
      removeItem: () => {},
    });
  });

  const EUR_ONE = liveData('EUR', {
    product: { 'p-1': { minPrice: 3000, maxPrice: 3000, available: false, currency: 'EUR' } },
  });

  it('hydrates in the served currency from the build’s answer and the router’s values, reading nothing', async () => {
    const { payload } = await buildPayload();
    const { source, reads, hydrated } = hydrateServed(payload, EUR_ONE, 'EUR');
    // Before `start`: the store is in the currency the page was served in, not the default.
    expect(source.currency.active.value).toBe('EUR');
    const grid = source.catalog.collectionProducts(
      ref({ slug: 'knit' }),
      ref({ page: 1, pageSize: 24 })
    );
    // The first render, synchronously: the euros the router wrote, the state as built.
    expect(grid.pending.value).toBe(false);
    expect(grid.data.value?.items[0]?.price).toMatchObject({ amount: 30, currency: 'EUR' });
    expect(grid.data.value?.items[0]?.available).toBe(true);
    hydrated();
    await settle();
    expect(grid.data.value?.items[0]?.available).toBe(false);
    await source.currency.start(async () => null);
    await settle();
    expect(reads).toEqual([]);
    expect(grid.data.value?.items[0]?.price.amount).toBe(30);
  });

  it('keeps a price-sorted list in the build’s order while hydrating, and orders it by euros after', async () => {
    const ROWS = [
      { id: 'p-a', slug: 'p-a', title: 'A', status: 'ACTIVE', minPrice: 3000, maxPrice: 3000 },
      { id: 'p-b', slug: 'p-b', title: 'B', status: 'ACTIVE', minPrice: 5000, maxPrice: 5000 },
    ];
    const EUR = liveData('EUR', {
      product: {
        'p-a': { minPrice: 4000, maxPrice: 4000, available: true, currency: 'EUR' },
        'p-b': { minPrice: 2500, maxPrice: 2500, available: true, currency: 'EUR' },
      },
    });
    const PRICE_ASC = { page: 1, pageSize: 24, sort: 'price-asc' };
    const { payload } = await buildPayload(ROWS, PRICE_ASC);
    const { source, reads, hydrated } = hydrateServed(payload, EUR, 'EUR', ROWS);
    const grid = source.catalog.collectionProducts(ref({ slug: 'knit' }), ref(PRICE_ASC));
    expect(grid.data.value?.items.map((item) => item.productId)).toEqual(['p-a', 'p-b']);
    hydrated();
    await settle();
    expect(grid.data.value?.items.map((item) => item.productId)).toEqual(['p-b', 'p-a']);
    expect(reads).toEqual([]);
  });

  it('hydrates the menu’s cards read by slug from the build, with the router’s euros (WS-1961)', async () => {
    // The build reads the cards in the store's currency, as the navigation block now always does.
    const { client } = listingClient();
    const payload: Record<string, unknown> = {};
    const loads: Array<Promise<unknown>> = [];
    createGatewayStorefront(client, {
      route: fakeRoute(),
      commerce: COMMERCE,
      runtime: {
        prerender<T>(key: string, load: () => Promise<T | null>) {
          const settled = load().then((data) => {
            payload[key] = data;
            return { data, error: null };
          });
          loads.push(settled);
          return { answered: null, settled };
        },
      },
    }).catalog.byHandles(ref(['p-1']));
    await Promise.all(loads);
    const { source, reads, hydrated } = hydrateServed(payload, EUR_ONE, 'EUR');
    const cards = source.catalog.byHandles(ref(['p-1']));
    // The first render is what the router served: its euros, no read, no skeleton.
    expect(cards.pending.value).toBe(false);
    expect(cards.data.value?.[0]?.productId).toBe('p-1');
    expect(cards.data.value?.[0]?.price).toMatchObject({ amount: 30, currency: 'EUR' });
    expect(reads).toEqual([]);
    hydrated();
    await settle();
    expect(reads).toEqual([]);
  });

  it('keeps the build’s price facet while hydrating, and reads the list in euros after (WS-1956)', async () => {
    const { payload, key } = await buildPayload();
    // The build's answer carries the store currency's span; the platform answers euros on a read.
    payload[key] = {
      ...(payload[key] as Record<string, unknown>),
      facets: { price: { min: 2490, max: 22900 }, categories: [] },
    };
    const { source, reads, hydrated } = hydrateServed(payload, EUR_ONE, 'EUR');
    const grid = source.catalog.collectionProducts(
      ref({ slug: 'knit' }),
      ref({ page: 1, pageSize: 24 })
    );
    // As served: the router's euros on the items, the build's span on the facet, nothing read.
    expect(grid.data.value?.items[0]?.price).toMatchObject({ amount: 30, currency: 'EUR' });
    expect(grid.data.value?.facets?.price).toMatchObject({ min: 2490, max: 22900 });
    expect(reads).toEqual([]);
    hydrated();
    await settle();
    expect(reads).toHaveLength(1);
    expect(reads[0]).toMatchObject({ currency: 'EUR', facets: true });
  });

  /** The build's answer with a krónur price facet, its list as the page marks it, and the router's values with that list's euro span. */
  async function servedWithListPrice(list: 'answered' | 'none' = 'answered') {
    const { payload, key } = await buildPayload();
    const built = payload[key] as Record<string, unknown>;
    payload[key] = {
      ...built,
      facets: { price: { min: 2490, max: 22900 }, priceIn: 'ISK', categories: [] },
    };
    const liveList = built.liveList as string;
    const inline = parseLiveData({
      gen: 7,
      currency: 'EUR',
      values: {
        product: { 'p-1': { minPrice: 3000, maxPrice: 3000, available: true, currency: 'EUR' } },
        variant: {},
      },
      ...(list === 'answered'
        ? { lists: { [liveList]: { price: { min: 1450, max: 15900, histogram: [1, 0, 2] } } } }
        : {}),
    })!;
    return { payload, liveList, inline };
  }

  it('marks the list it read, as the client spelled the read, less its page and facets (WS-2046)', async () => {
    const { liveList } = await servedWithListPrice();
    expect(liveList).toBe('/catalog/v1/collections/knit/products');
  });

  it('takes the router’s euro span once hydrated and reads nothing (WS-2046)', async () => {
    const { payload, inline } = await servedWithListPrice();
    const { source, reads, hydrated } = hydrateServed(payload, inline, 'EUR');
    const grid = source.catalog.collectionProducts(
      ref({ slug: 'knit' }),
      ref({ page: 1, pageSize: 24 })
    );
    // As served while hydrating: the build's span.
    expect(grid.data.value?.facets?.price).toMatchObject({ min: 2490, max: 22900 });
    hydrated();
    await settle();
    expect(reads).toEqual([]);
    expect(grid.loading.value).toBe(false);
    expect(grid.data.value?.facets?.price).toEqual({ min: 14.5, max: 159, histogram: [1, 0, 2] });
    expect(grid.data.value?.facets?.priceIn).toBe('EUR');
    expect(grid.data.value?.items[0]?.price).toMatchObject({ amount: 30, currency: 'EUR' });
  });

  it('shows a list made after hydration with the router’s euro span, reading nothing (WS-2046)', async () => {
    const { payload, inline } = await servedWithListPrice();
    const { source, reads, hydrated } = hydrateServed(payload, inline, 'EUR');
    hydrated();
    await settle();
    const grid = source.catalog.collectionProducts(
      ref({ slug: 'knit' }),
      ref({ page: 1, pageSize: 24 })
    );
    expect(grid.pending.value).toBe(false);
    expect(grid.data.value?.facets?.price).toMatchObject({ min: 14.5, max: 159 });
    await settle();
    expect(reads).toEqual([]);
  });

  it('still reads the euro span when the router wrote none for the list (WS-1956)', async () => {
    const { payload, inline } = await servedWithListPrice('none');
    const { source, reads, hydrated } = hydrateServed(payload, inline, 'EUR');
    source.catalog.collectionProducts(ref({ slug: 'knit' }), ref({ page: 1, pageSize: 24 }));
    hydrated();
    await settle();
    expect(reads).toHaveLength(1);
    expect(reads[0]).toMatchObject({ currency: 'EUR', facets: true });
  });

  it('hydrates what the router served when its values miss a product, and reads it in euros after', async () => {
    const { payload } = await buildPayload();
    const { source, reads, hydrated } = hydrateServed(payload, liveData('EUR'), 'EUR');
    const grid = source.catalog.collectionProducts(
      ref({ slug: 'knit' }),
      ref({ page: 1, pageSize: 24 })
    );
    // No skeleton and no read while hydrating: the build's krónur, as the router left them.
    expect(grid.pending.value).toBe(false);
    expect(grid.data.value?.items[0]?.price.amount).toBe(4500);
    expect(reads).toEqual([]);
    hydrated();
    await settle();
    expect(reads).toHaveLength(1);
    expect(reads[0]).toMatchObject({ currency: 'EUR' });
  });

  it('hydrates a page with no live values (nothing on it is priced) from the build, then reads', async () => {
    const { payload } = await buildPayload();
    const { source, reads, hydrated } = hydrateServed(payload, null, 'EUR');
    const grid = source.catalog.collectionProducts(
      ref({ slug: 'knit' }),
      ref({ page: 1, pageSize: 24 })
    );
    expect(grid.pending.value).toBe(false);
    expect(reads).toEqual([]);
    hydrated();
    await settle();
    expect(reads).toHaveLength(1);
  });
});
