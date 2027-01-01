import { createEldraClient } from '@eldrajs/sdk';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createGatewayStorefront } from '../../app/storefront/gateway';
import type { StorefrontRoute } from '../../app/storefront/types';

/** The cart's codes through the real SDK, against a platform that answers what each case says. */
const CART = '03302070-0000-4000-8000-000000000000';

const cartWith = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
  id: CART,
  currency: 'ISK',
  items: [],
  totals: { subtotal: 20000, discount: 0, taxAmount: 0, total: 20000 },
  discountCodes: [],
  giftCards: [],
  amountDue: 20000,
  ...over,
});
const problem = (status: number, errorId: string, errors?: Record<string, unknown>): Response =>
  Response.json({ status, errorId, ...(errors ? { errors } : {}) }, { status });

type Answer = (body: Record<string, unknown>) => Response;

async function cartOn(routes: Record<string, Answer>) {
  const asked: string[] = [];
  const client = createEldraClient({
    gatewayUrl: 'https://gateway.test',
    orgId: 'org-1',
    fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init);
      const key = `${request.method} ${new URL(request.url).pathname.replace(/^\/api/, '')}`;
      asked.push(key);
      const text = await request.text();
      const answer = routes[key];
      if (answer) return answer(text === '' ? {} : (JSON.parse(text) as Record<string, unknown>));
      if (key === 'POST /shopping-cart/v1/cart/items') return Response.json(cartWith());
      return problem(404, 'NOT_FOUND');
    },
  });
  const route = { productHandle: null, filters: {} } as unknown as StorefrontRoute;
  const { cart } = createGatewayStorefront(client, { route });
  expect(await cart.add({ productId: 'p1', variantId: 'v1', quantity: 1 })).toBeNull();
  asked.length = 0;
  return { cart, asked };
}

afterEach(() => vi.unstubAllGlobals());

describe("the cart's codes", () => {
  const codePath = `/shopping-cart/v1/cart/${CART}/code`;

  it('asks the one code route, and shows a gift card with what is left to pay', async () => {
    const { cart } = await cartOn({
      [`PUT ${codePath}`]: () =>
        Response.json(
          cartWith({
            discountCodes: [{ code: 'SUMMER10', amount: 2000 }],
            giftCards: [{ entryId: 'e1', last4: 'X9K4', balance: 5000, applied: 5000 }],
            amountDue: 13000,
          })
        ),
      [`DELETE /shopping-cart/v1/cart/${CART}/gift-cards/e1`]: () => Response.json(cartWith()),
    });
    expect(await cart.applyDiscount('GC-AAAAA-AX9K4')).toEqual({ ok: true });
    expect(cart.totals.value?.codes).toEqual([
      { id: 'SUMMER10', kind: 'discount', code: 'SUMMER10', amount: 2000 },
      { id: 'gift-card:e1', kind: 'giftCard', code: 'X9K4', amount: 5000 },
    ]);
    expect(cart.totals.value?.amountDue).toBe(13000);

    expect(await cart.removeDiscount('gift-card:e1')).toBeNull();
    expect(cart.totals.value?.codes).toEqual([]);
  });

  it('carries why a code was refused, and never tries it a second way', async () => {
    const { cart, asked } = await cartOn({
      [`PUT ${codePath}`]: () =>
        problem(409, 'CART_DISCOUNT_NOT_COMBINABLE', { blockingCode: 'SUMMER10' }),
    });
    expect(await cart.applyDiscount('WINTER15')).toEqual({
      ok: false,
      reason: 'failed',
      errorId: 'CART_DISCOUNT_NOT_COMBINABLE',
      blockingCode: 'SUMMER10',
    });
    expect(asked.filter((path) => path.includes('cart'))).toEqual([`PUT ${codePath}`]);
  });

  it('calls a code the platform does not know invalid', async () => {
    const { cart } = await cartOn({ [`PUT ${codePath}`]: () => problem(404, 'CART_CODE_INVALID') });
    expect((await cart.applyDiscount('NOPE')).reason).toBe('invalid');
  });

  it('reads the cart again when the gift card was on it, for its new balance', async () => {
    const { cart } = await cartOn({
      [`PUT ${codePath}`]: () => problem(409, 'CART_GIFT_CARD_ALREADY_APPLIED'),
      [`GET /shopping-cart/v1/cart/${CART}`]: () =>
        Response.json(
          cartWith({ giftCards: [{ entryId: 'e1', last4: 'X9K4', balance: 1000, applied: 1000 }] })
        ),
    });
    expect((await cart.applyDiscount('GC-AAAAA-AX9K4')).ok).toBe(false);
    expect(cart.totals.value?.codes?.[0]?.amount).toBe(1000);
  });

  it('falls back to the discount routes of an older platform', async () => {
    const old = { discountCodes: undefined, giftCards: undefined, amountDue: undefined };
    const discounted = cartWith({
      ...old,
      discountCode: 'SUMMER10',
      totals: { subtotal: 20000, discount: 2000, taxAmount: 0, total: 18000 },
    });
    const { cart } = await cartOn({
      [`PUT /shopping-cart/v1/cart/${CART}/discount`]: () => Response.json(discounted),
      [`DELETE /shopping-cart/v1/cart/${CART}/discount`]: () => Response.json(cartWith(old)),
    });
    expect(await cart.applyDiscount('SUMMER10')).toEqual({ ok: true });
    expect(cart.totals.value?.discount).toEqual({ code: 'SUMMER10', amount: 2000 });
    expect(cart.totals.value?.codes).toBeUndefined();
    expect(await cart.removeDiscount('SUMMER10')).toBeNull();
    expect(cart.totals.value?.discount).toBeNull();
  });
});
