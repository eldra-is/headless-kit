import { createEldraClient, type EldraClient } from '@eldrajs/sdk';

/** What a cart call carried, as the platform reads it. */
export interface CartCall {
  method: string;
  path: string;
  token: string | null;
}

interface KeptCart {
  id: string;
  token: string;
  version: number;
  lines: Array<{ id: string; variantId: string; quantity: number }>;
  /** When a paid order last left lines in it, until the shopper's next change. */
  keptAt?: string;
}

const answer = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

/**
 * The platform's cart as a storefront meets it, over the real SDK client: made by the first add,
 * opened only with its token, closed with a 404 `CART_NOT_FOUND`. `pay` is what a paid order does
 * to its cart (web contract, `ORDER_CART_PAID`): one unchanged since the order was made is deleted,
 * any other loses the ordered quantities and is deleted when nothing is left. One that is kept says
 * `keptAfterOrder` until the shopper's next change (contract 6.60.0), unless `saysKept` is false: a
 * platform before that.
 */
export function createCartBackend({ saysKept = true }: { saysKept?: boolean } = {}) {
  const carts = new Map<string, KeptCart>();
  const calls: CartCall[] = [];
  let made = 0;
  let paid = 0;

  const bodyOf = (cart: KeptCart, accessToken?: string): Record<string, unknown> => ({
    id: cart.id,
    currency: 'ISK',
    version: cart.version,
    items: cart.lines.map((line) => ({
      ...line,
      productId: `product-${line.variantId}`,
      title: `Product ${line.variantId}`,
      price: 1000,
    })),
    totals: { subtotal: 0, discount: 0, taxAmount: 0, total: 0 },
    ...(saysKept && cart.keptAt !== undefined ? { keptAfterOrder: { at: cart.keptAt } } : {}),
    ...(accessToken === undefined ? {} : { accessToken }),
  });
  const notFound = (): Response =>
    answer(404, { status: 404, title: 'Not Found', errorId: 'CART_NOT_FOUND' });

  const fetchCart = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const request = new Request(input, init);
    const { pathname } = new URL(request.url);
    const match = /^\/shopping-cart\/v1\/cart\/(.+)$/.exec(pathname);
    if (match === null) return answer(404, { status: 404, title: 'Not Found' });
    const token = request.headers.get('X-Cart-Token');
    calls.push({ method: request.method, path: pathname, token });
    const [id, , lineId] = match[1]!.split('/');
    const body = request.method === 'POST' ? await request.json() : {};
    const named = id === 'items' ? body.cartId : id;
    const cart = named === undefined ? undefined : carts.get(named);
    if (named !== undefined && (cart === undefined || cart.token !== token)) return notFound();

    if (request.method === 'GET') return answer(200, bodyOf(cart!));
    // The currency it is in already: a write that changes nothing.
    if (request.method === 'PUT') return answer(200, bodyOf(cart!));
    if (cart !== undefined) delete cart.keptAt;
    if (request.method === 'DELETE') {
      cart!.lines = cart!.lines.filter((line) => line.id !== lineId);
      cart!.version += 1;
      return answer(200, bodyOf(cart!));
    }
    const target = cart ?? {
      id: `cart-${(made += 1)}`,
      token: `token-${made}`,
      version: 0,
      lines: [],
    };
    const held = target.lines.find((line) => line.variantId === body.variantId);
    if (held) held.quantity += body.quantity;
    else {
      target.lines.push({
        id: `line-${body.variantId}`,
        variantId: body.variantId,
        quantity: body.quantity,
      });
    }
    target.version += 1;
    carts.set(target.id, target);
    return answer(200, bodyOf(target, cart === undefined ? target.token : undefined));
  };

  return {
    calls,
    cart: (id: string): KeptCart | undefined => carts.get(id),
    client: (): EldraClient =>
      createEldraClient({
        orgId: 'org-1',
        apiBaseUrl: 'https://gateway.example.test',
        fetch: fetchCart as typeof fetch,
      }),
    /** The checkout makes an order of the cart as it is now; the answer is its payment. */
    order(id: string): () => void {
      const cart = carts.get(id)!;
      const ordered = { version: cart.version, lines: cart.lines.map((line) => ({ ...line })) };
      return () => {
        if (cart.version !== ordered.version) {
          for (const line of ordered.lines) {
            const held = cart.lines.find((each) => each.variantId === line.variantId);
            if (held) held.quantity -= line.quantity;
          }
          cart.lines = cart.lines.filter((line) => line.quantity > 0);
          cart.version += 1;
          if (cart.lines.length > 0) {
            cart.keptAt = `2026-12-24T14:03:1${(paid += 1)}.482913Z`;
            return;
          }
        }
        carts.delete(id);
      };
    },
    /** The shopper takes a line out on the checkout's own page. */
    removeAtCheckout(id: string, variantId: string): void {
      const cart = carts.get(id)!;
      cart.lines = cart.lines.filter((line) => line.variantId !== variantId);
      cart.version += 1;
    },
  };
}
