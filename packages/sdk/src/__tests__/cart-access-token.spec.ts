import { describe, expect, it } from 'vitest';
import { createCartAccessTokens, createEldraClient } from '../index';
import type { EldraHttpRequest, EldraKeyValueStorage } from '../index';
import { stubHttpClient } from './support';

function memoryStorage(): EldraKeyValueStorage & { entries: Map<string, string> } {
  const entries = new Map<string, string>();
  return {
    entries,
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => void entries.set(key, value),
    removeItem: (key) => void entries.delete(key),
  };
}

function recording(
  respond: (request: EldraHttpRequest) => unknown,
  cartAccessTokens: ReturnType<typeof createCartAccessTokens> | false = createCartAccessTokens({
    storage: memoryStorage(),
  })
) {
  const requests: EldraHttpRequest[] = [];
  const client = createEldraClient({
    apiBaseUrl: 'https://api.example.test/api',
    orgId: 'org-123',
    campaignAttribution: false,
    cartAccessTokens,
    httpClient: stubHttpClient((request) => {
      requests.push(request);
      return respond(request);
    }),
  });
  return { client, requests };
}

const line = { productId: 'prod-1', variantId: 'var-1', quantity: 1 };

describe('eldra sdk cart access token', () => {
  it('keeps the token the create answers and sends it on every call that names the cart', async () => {
    const storage = memoryStorage();
    const { client, requests } = recording(
      (request) =>
        request.url.endsWith('/cart/items') && requests.length === 1
          ? { id: 'cart-1', accessToken: 'tok-1', items: [] }
          : { id: 'cart-1', items: [] },
      createCartAccessTokens({ storage })
    );

    const created = await client.cart.addItem(line);
    await client.cart.get('cart-1');
    await client.cart.addItem({ ...line, cartId: 'cart-1' });
    await client.cart.updateItem('cart-1', 'item-9', { quantity: 3 });
    await client.cart.removeItem('cart-1', 'item-9');
    await client.cart.applyCode('cart-1', 'SUMMER');
    await client.cart.setCurrency('cart-1', 'EUR');

    expect((created as { accessToken?: string }).accessToken).toBe('tok-1');
    expect(storage.entries.get('eldra.cartAccessToken.cart-1')).toBe('tok-1');
    expect(requests[0].headers.has('X-Cart-Token')).toBe(false);
    for (const request of requests.slice(1)) {
      expect(request.headers.get('X-Cart-Token'), request.url).toBe('tok-1');
    }
  });

  it('sends nothing for a cart it holds no token for, or for any other call', async () => {
    const { client, requests } = recording(() => ({ id: 'cart-2', items: [] }));

    await client.cart.get('cart-2');
    await client.cart.addItem({ ...line, cartId: 'cart-2' });
    await client.catalog.listProducts();

    for (const request of requests) expect(request.headers.has('X-Cart-Token')).toBe(false);
  });

  it('keeps the token of a recovered basket', async () => {
    const { client, requests } = recording((request) =>
      request.url.endsWith('/order/v1/recover')
        ? {
            orderId: 'order-1',
            cartId: 'cart-3',
            cartAccessToken: 'tok-3',
            items: [],
            unavailable: [],
          }
        : { id: 'cart-3', items: [] }
    );

    await client.orders.recover('recovery-token');
    await client.cart.get('cart-3');

    expect(requests[1].headers.get('X-Cart-Token')).toBe('tok-3');
  });

  it('hands the token to the checkout in the fragment of its address', async () => {
    const { client } = recording((request) =>
      request.url.endsWith('/platform/v1/config')
        ? { checkoutUrl: 'https://checkout.example.test' }
        : { id: 'cart 4', accessToken: 'tok/4+', items: [] }
    );

    await client.cart.addItem(line);

    await expect(client.checkout.url({ cartId: 'cart 4', locale: 'is-IS' })).resolves.toBe(
      'https://checkout.example.test/checkout/org-123/cart%204?lang=is-IS#t=tok%2F4%2B'
    );
    await expect(client.checkout.url({ cartId: 'other' })).resolves.toBe(
      'https://checkout.example.test/checkout/org-123/other'
    );
  });

  it('keeps and sends none when turned off', async () => {
    const { client, requests } = recording(
      () => ({ id: 'cart-5', accessToken: 'tok-5', items: [] }),
      false
    );

    await client.cart.addItem(line);
    await client.cart.get('cart-5');

    expect(requests[1].headers.has('X-Cart-Token')).toBe(false);
  });

  it('forgets a token', () => {
    const tokens = createCartAccessTokens({ storage: memoryStorage() });
    tokens.remember('cart-6', 'tok-6');
    tokens.remember('cart-6', undefined);
    expect(tokens.read('cart-6')).toBe('tok-6');
    tokens.forget('cart-6');
    expect(tokens.read('cart-6')).toBeNull();
  });
});
