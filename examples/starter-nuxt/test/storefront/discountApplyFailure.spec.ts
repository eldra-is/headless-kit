import { describe, expect, it } from 'vitest';
import { EldraHttpError } from '@eldrajs/sdk';
import { discountApplyFailure } from '../../app/storefront/gateway';

function refused(errorId: string): EldraHttpError {
  return new EldraHttpError({ status: 409, statusText: 'Conflict' } as Response, {
    status: 409,
    code: 'CONFLICT',
    errorId,
  });
}

describe('discountApplyFailure', () => {
  it('tells a code refused for customer prices apart from a failed request', () => {
    expect(discountApplyFailure(refused('CART_DISCOUNT_NOT_FOR_CUSTOMER_PRICES'))).toEqual({
      ok: false,
      reason: 'customerPrices',
    });
  });

  it('reads any other refusal, and anything that is not one, as a failed request', () => {
    expect(discountApplyFailure(refused('CART_NOT_FOUND'))).toEqual({
      ok: false,
      reason: 'failed',
    });
    expect(discountApplyFailure(new TypeError('fetch failed'))).toEqual({
      ok: false,
      reason: 'failed',
    });
  });
});
