import { EldraHttpError } from '@eldrajs/sdk';
import { describe, expect, it, vi } from 'vitest';
import {
  STORE_AMOUNTS_READ_FAILED_WARNING,
  readStoreAmounts,
  toStoreAmounts,
} from '../src/runtime/storeAmounts';

/** WS-1473: the store's amounts for `⟦store …⟧` price tokens, read once at build time. */
describe('readStoreAmounts', () => {
  it("bakes in every currency's threshold the gateway publishes", async () => {
    const warn = vi.fn();
    const amounts = await readStoreAmounts(
      {
        features: {
          getStoreAmounts: async () => ({
            freeShippingThreshold: { ISK: 15000, EUR: 10000 },
          }),
        },
      },
      warn
    );
    expect(amounts).toEqual({
      freeShippingThreshold: { ISK: 15000, EUR: 10000 },
    });
    expect(warn).not.toHaveBeenCalled();
  });

  it('answers null with one warning when the read fails, and null without credentials', async () => {
    const warn = vi.fn();
    const amounts = await readStoreAmounts(
      {
        features: {
          getStoreAmounts: async () => {
            throw new Error('503');
          },
        },
      },
      warn
    );
    expect(amounts).toBeNull();
    expect(warn).toHaveBeenCalledWith(`${STORE_AMOUNTS_READ_FAILED_WARNING} (503)`);
    expect(await readStoreAmounts(null, warn)).toBeNull();
  });

  it.each([
    ['the organisation has no shop', 'FEATURE_DISABLED', 0],
    ['the read is refused for another reason', 'ORIGIN_NOT_REGISTERED', 1],
  ])('when %s, warns as often as it should', async (_, errorId, warnings) => {
    const warn = vi.fn();
    const refusal = new EldraHttpError(new Response(null, { status: 403 }), { errorId });
    const reader = { features: { getStoreAmounts: () => Promise.reject(refusal) } };
    expect(await readStoreAmounts(reader, warn)).toBeNull();
    expect(warn).toHaveBeenCalledTimes(warnings);
  });

  it('keeps only currency codes with non-negative integer amounts', () => {
    expect(
      toStoreAmounts({
        freeShippingThreshold: { ISK: 15000, eur: 1, USD: -1, GBP: 1.5 },
        junk: [1],
      })
    ).toEqual({ freeShippingThreshold: { ISK: 15000 } });
    expect(toStoreAmounts(null)).toBeNull();
  });
});
