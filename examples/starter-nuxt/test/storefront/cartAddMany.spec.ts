import { createEldraClient } from '@eldrajs/sdk';
import { describe, expect, it } from 'vitest';
import { createGatewayStorefront } from '../../app/storefront/gateway';
import type { StorefrontRoute } from '../../app/storefront/types';

const CART = '03302070-0000-4000-8000-000000000000';
const line = (variantId: string) => ({ productId: `p-${variantId}`, variantId, quantity: 1 });
const cartOf = (ids: string[]): Response =>
  Response.json({
    id: CART,
    currency: 'ISK',
    items: ids.map((id) => ({ id: `l-${id}`, productId: `p-${id}`, variantId: id, quantity: 1 })),
    totals: { subtotal: 0, discount: 0, taxAmount: 0, total: 0 },
  });
const problem = (status: number, errorId?: string, errors?: unknown): Response =>
  Response.json({ status, errorId, errors }, { status });

/** A platform that refuses `soldOut`, one by one or, with the batch route, together. */
function cartOn(soldOut: string[], batch: 'batch' | 'older' | 'offline') {
  const held: string[] = [];
  const asked: string[] = [];
  const client = createEldraClient({
    gatewayUrl: 'https://gateway.test',
    orgId: 'org-1',
    fetch: async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init);
      const path = new URL(request.url).pathname.replace('/api/shopping-cart/v1', '');
      if (!path.startsWith('/cart/items')) return problem(404);
      asked.push(path);
      if (batch === 'offline') throw new TypeError('Failed to fetch');
      const body = (await request.json()) as { items?: unknown[]; variantId: string };
      if (path.endsWith('/batch')) {
        if (batch === 'older') return problem(404, 'NOT_FOUND');
        const items = (body.items ?? []) as Array<{ variantId: string; productId: string }>;
        const refused = items.flatMap((item, index) =>
          soldOut.includes(item.variantId)
            ? [{ ...item, index, errorId: 'CART_INSUFFICIENT_STOCK', limit: 0 }]
            : []
        );
        if (refused.length > 0) return problem(409, 'CART_ITEMS_NOT_ADDED', { items: refused });
        held.push(...items.map(({ variantId }) => variantId));
      } else {
        if (soldOut.includes(body.variantId)) return problem(409, 'CART_INSUFFICIENT_STOCK');
        held.push(body.variantId);
      }
      return cartOf(held);
    },
  });
  const route = { productHandle: null, filters: {} } as unknown as StorefrontRoute;
  return { cart: createGatewayStorefront(client, { route }).cart, asked };
}

describe('several lines at once', () => {
  it('adds them in one request', async () => {
    const { cart, asked } = cartOn([], 'batch');
    expect(await cart.addMany([line('a'), line('b')])).toEqual({
      added: 2,
      refused: [],
      failure: null,
    });
    expect(asked).toEqual(['/cart/items/batch']);
    expect(cart.lines.value).toHaveLength(2);
  });

  it('adds none when one is refused, and says which and why', async () => {
    const { cart } = cartOn(['b'], 'batch');
    const result = await cart.addMany([line('a'), line('b')]);
    expect(result).toMatchObject({
      added: 0,
      refused: [{ index: 1, limit: 0, failure: { errorId: 'CART_INSUFFICIENT_STOCK' } }],
      failure: { errorId: 'CART_INSUFFICIENT_STOCK' },
    });
    expect(cart.lastFailure.value?.errorId).toBe('CART_INSUFFICIENT_STOCK');
    expect(cart.lines.value).toEqual([]);
  });

  it('adds them one by one on an older platform, and keeps what could be added', async () => {
    const { cart, asked } = cartOn(['b'], 'older');
    const result = await cart.addMany([line('a'), line('b'), line('c')]);
    expect(asked).toEqual(['/cart/items/batch', '/cart/items', '/cart/items', '/cart/items']);
    expect(result).toMatchObject({
      added: 2,
      refused: [{ index: 1, failure: { errorId: 'CART_INSUFFICIENT_STOCK' } }],
    });
    expect(cart.lines.value.map(({ variantId }) => variantId)).toEqual(['a', 'c']);
  });

  it('asks nothing for no lines, and does not go on one by one when nothing answers', async () => {
    const { cart, asked } = cartOn([], 'offline');
    expect(await cart.addMany([])).toEqual({ added: 0, refused: [], failure: null });
    expect(await cart.addMany([line('a'), line('b')])).toMatchObject({
      added: 0,
      failure: { errorId: null },
    });
    expect(asked).toEqual(['/cart/items/batch']);
  });
});
