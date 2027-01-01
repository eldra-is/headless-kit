import type { EldraFeatureClient } from '@eldrajs/sdk';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  NO_CURRENCY_WARNING,
  READ_TIMEOUT_MS,
  readStoreCommerce,
  type StoreCommerceReader,
} from '../src/runtime/commerce';

/** An SDK client narrowed to the one method this read calls. */
function reader(getCommerce: StoreCommerceReader['features']['getCommerce']): StoreCommerceReader {
  return { features: { getCommerce } };
}

const ISK = { currency: 'ISK', taxInclusivePricing: true, defaultTaxRate: 0.24 };

afterEach(() => {
  vi.useRealTimers();
});

describe('readStoreCommerce', () => {
  it('passes the store’s own currency through to the runtime config', async () => {
    const warn = vi.fn();

    await expect(
      readStoreCommerce(
        reader(async () => ISK),
        warn
      )
    ).resolves.toEqual(ISK);
    expect(warn).not.toHaveBeenCalled();
  });

  it('bounds the read, so a gateway that never answers cannot hang the build', async () => {
    // A gateway that accepts and never answers. Under fake timers, advancing to the bound is what
    // aborts the signal the read was given — and the abort has to come back as `null`, not as a
    // throw out of a module `setup`.
    // Also pins the bound itself: a timeout long enough to outlast any real build would make the
    // rest of this test pass while bounding nothing.
    expect(READ_TIMEOUT_MS).toBeLessThanOrEqual(30_000);
    vi.useFakeTimers();
    const warn = vi.fn();
    let signal: AbortSignal | undefined;
    const pending = readStoreCommerce(
      reader(
        (_options, context) =>
          new Promise((_resolve, reject) => {
            signal = context?.signal;
            signal?.addEventListener('abort', () => reject(signal?.reason));
          })
      ),
      warn
    );

    expect(signal).toBeInstanceOf(AbortSignal);
    expect(signal?.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(READ_TIMEOUT_MS - 1);
    expect(signal?.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(signal?.aborted).toBe(true);

    await expect(pending).resolves.toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain(NO_CURRENCY_WARNING);
  });

  it('warns once and answers null for a store that publishes no commerce', async () => {
    const warn = vi.fn();

    await expect(
      readStoreCommerce(
        reader(async () => null),
        warn
      )
    ).resolves.toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(NO_CURRENCY_WARNING);
  });

  it.each([
    ['is off', { ECOMMERCE: false }, 0],
    ['is on', { ECOMMERCE: true }, 1],
    ['is not named', {}, 1],
  ])('when the shop %s, warns as often as it should', async (_, features, warnings) => {
    const warn = vi.fn();
    const onNoShop = vi.fn();
    const getCapabilities = async () =>
      ({ features }) as Awaited<ReturnType<EldraFeatureClient['getCapabilities']>>;
    await expect(
      readStoreCommerce(
        { features: { getCommerce: async () => null, getCapabilities } },
        warn,
        onNoShop
      )
    ).resolves.toBeNull();
    expect(warn).toHaveBeenCalledTimes(warnings);
    expect(onNoShop).toHaveBeenCalledTimes(1 - warnings);
  });

  it('warns when whether there is a shop cannot be read', async () => {
    const warn = vi.fn();
    const getCapabilities = () => Promise.reject(new Error('fetch failed'));
    await expect(
      readStoreCommerce({ features: { getCommerce: async () => null, getCapabilities } }, warn)
    ).resolves.toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('warns once and answers null with no client at all', async () => {
    // A site built without gateway credentials: no request to make, same outcome.
    const warn = vi.fn();

    await expect(readStoreCommerce(null, warn)).resolves.toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(NO_CURRENCY_WARNING);
  });

  it('survives an unreachable gateway, naming the cause in the one warning it prints', async () => {
    // The build must finish: a currency nobody can read costs a symbol, not a deploy. And it prints
    // one line, not two — a build log must not read as reporting two separate faults — with the
    // cause in it, since "not configured" and "refused" are different problems.
    const warn = vi.fn();

    await expect(
      readStoreCommerce(
        reader(() => Promise.reject(new Error('fetch failed'))),
        warn
      )
    ).resolves.toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain(NO_CURRENCY_WARNING);
    expect(warn.mock.calls[0]?.[0]).toContain('the organisation read failed: fetch failed');
  });

  it('refuses a half-filled answer rather than passing undefined fields on, and says so', async () => {
    // A theme reads `commerce.taxInclusivePricing` as a boolean; `undefined` would read as "prices
    // exclude tax" at every call site that tests it. Discarding a record the organisation did
    // publish is worth naming, though — it is not the same as a store that configured nothing.
    const partials: Array<typeof ISK> = [
      { currency: 'ISK' } as unknown as typeof ISK,
      { ...ISK, currency: '' },
      { ...ISK, defaultTaxRate: '0.24' } as unknown as typeof ISK,
    ];

    for (const partial of partials) {
      const warn = vi.fn();
      await expect(
        readStoreCommerce(
          reader(async () => partial),
          warn
        )
      ).resolves.toBeNull();
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0]?.[0]).toContain('incomplete commerce record');
    }
  });

  it('passes on the currencies a store offers, the store currency first', async () => {
    await expect(
      readStoreCommerce(
        reader(async () => ({ ...ISK, currencies: ['EUR', 'ISK', 'CHF'] })),
        vi.fn()
      )
    ).resolves.toEqual({ ...ISK, currencies: ['ISK', 'EUR'] });
  });

  it('leaves currencies out for a one-currency store, so its config is unchanged', async () => {
    await expect(
      readStoreCommerce(
        reader(async () => ({ ...ISK, currencies: ['ISK'] })),
        vi.fn()
      )
    ).resolves.toEqual(ISK);
  });
});

describe('readStoreCommerce with the store currency turned off (WS-1399)', () => {
  it('passes on the default and the offered currencies, the default first', async () => {
    await expect(
      readStoreCommerce(
        reader(async () => ({ ...ISK, currencies: ['EUR', 'USD'], defaultCurrency: 'EUR' })),
        vi.fn()
      )
    ).resolves.toEqual({ ...ISK, currencies: ['EUR', 'USD'], defaultCurrency: 'EUR' });
  });

  it('carries the default for a store offering one other currency', async () => {
    await expect(
      readStoreCommerce(
        reader(async () => ({ ...ISK, currencies: ['EUR'], defaultCurrency: 'EUR' })),
        vi.fn()
      )
    ).resolves.toEqual({ ...ISK, defaultCurrency: 'EUR' });
  });

  it('takes the first currency as the default from an answer without defaultCurrency', async () => {
    await expect(
      readStoreCommerce(
        reader(async () => ({ ...ISK, currencies: ['USD', 'EUR'] })),
        vi.fn()
      )
    ).resolves.toEqual({ ...ISK, currencies: ['USD', 'EUR'], defaultCurrency: 'USD' });
  });

  it('leaves the default out when it is the store currency', async () => {
    await expect(
      readStoreCommerce(
        reader(async () => ({ ...ISK, currencies: ['ISK', 'EUR'], defaultCurrency: 'ISK' })),
        vi.fn()
      )
    ).resolves.toEqual({ ...ISK, currencies: ['ISK', 'EUR'] });
  });
});
