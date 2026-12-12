import { ref, shallowRef } from 'vue';
import { describe, expect, it, vi } from 'vitest';
import {
  ACCOUNT_CART_KEY,
  accountCartKey,
  mergeAccountCart,
  startAccountSync,
} from '../../app/storefront/accountSync';
import {
  SIGNED_OUT,
  type AccountCartLeftOut,
  type AccountCartMerge,
  type AccountResult,
  type AccountSession,
} from '../../app/storefront/account';
import { createCartStore, type CartOps, type CartSnapshot } from '../../app/storefront/cart';
import type { StorefrontCartLine } from '../../app/storefront/types';

const LEFT_OUT: AccountCartLeftOut = {
  productId: 'p-oak',
  variantId: 'v-oak',
  quantity: 1,
  title: 'Oak stool',
  reason: 'UNAVAILABLE',
};

function merged(overrides: Partial<AccountCartMerge> = {}): AccountResult<AccountCartMerge> {
  return {
    ok: true,
    data: { cartId: 'cart-screen', merged: true, paymentPending: false, leftOut: [], ...overrides },
  };
}

function refused(
  reason: 'not-found' | 'forbidden' | 'conflict' | 'unavailable' | 'failed',
  errorId?: string
): AccountResult<AccountCartMerge> {
  return { ok: false, reason, ...(errorId ? { errorId } : {}) };
}

function signedIn(customerId = 'cust-1', email = 'asta@example.is'): AccountSession {
  const customer = { id: customerId, name: 'Ásta', type: 'PERSON' };
  return {
    signedIn: true,
    user: { email, firstName: 'Ásta', lastName: 'Jóns' },
    activeCustomer: customer,
    customers: [customer],
  };
}

describe('mergeAccountCart', () => {
  it('merges into the cart on screen and keeps it, with the lines left out', async () => {
    const mergeCart = vi.fn(async () => merged({ leftOut: [LEFT_OUT] }));

    await expect(mergeAccountCart({ mergeCart }, 'cart-screen')).resolves.toEqual({
      cartId: 'cart-screen',
      leftOut: [LEFT_OUT],
      settled: true,
    });
    expect(mergeCart).toHaveBeenCalledWith('cart-screen');
  });

  it('takes up the account cart when the browser keeps none', async () => {
    const mergeCart = vi.fn(async () => merged({ cartId: 'cart-account', merged: false }));

    await expect(mergeAccountCart({ mergeCart }, null)).resolves.toEqual({
      cartId: 'cart-account',
      leftOut: [],
      settled: true,
    });
    expect(mergeCart).toHaveBeenCalledWith(null);
  });

  it('keeps no cart when neither the browser nor the account has one', async () => {
    const mergeCart = async () => merged({ cartId: null, merged: false });

    await expect(mergeAccountCart({ mergeCart }, null)).resolves.toMatchObject({ cartId: null });
  });

  it.each(['CART_NOT_FOUND', 'CART_ACCESS_DENIED'])(
    'lets go of a cart on screen refused with %s and takes up the account cart',
    async (errorId) => {
      const mergeCart = vi
        .fn<(cartId: string | null) => Promise<AccountResult<AccountCartMerge>>>()
        .mockResolvedValueOnce(
          refused(errorId === 'CART_NOT_FOUND' ? 'not-found' : 'forbidden', errorId)
        )
        .mockResolvedValueOnce(merged({ cartId: 'cart-account', merged: false }));

      await expect(mergeAccountCart({ mergeCart }, 'cart-dead')).resolves.toEqual({
        cartId: 'cart-account',
        leftOut: [],
        settled: true,
      });
      expect(mergeCart.mock.calls).toEqual([['cart-dead'], [null]]);
    }
  );

  it('lets go of a refused cart even when the second call fails, and asks again later', async () => {
    const mergeCart = vi
      .fn<(cartId: string | null) => Promise<AccountResult<AccountCartMerge>>>()
      .mockResolvedValueOnce(refused('not-found', 'CART_NOT_FOUND'))
      .mockResolvedValueOnce(refused('unavailable', 'CART_MERGE_UNAVAILABLE'));

    await expect(mergeAccountCart({ mergeCart }, 'cart-dead')).resolves.toEqual({
      cartId: null,
      leftOut: [],
      settled: false,
    });
  });

  it('takes up nothing new while an order waits for payment, and says nothing', async () => {
    const mergeCart = async () =>
      merged({ cartId: 'cart-screen', merged: false, paymentPending: true, leftOut: [LEFT_OUT] });

    await expect(mergeAccountCart({ mergeCart }, 'cart-screen')).resolves.toEqual({
      cartId: undefined,
      leftOut: [],
      settled: true,
    });
  });

  it('keeps the cart and asks again on the next page when the merge is unavailable', async () => {
    const mergeCart = async () => refused('unavailable', 'CART_MERGE_UNAVAILABLE');

    await expect(mergeAccountCart({ mergeCart }, 'cart-screen')).resolves.toEqual({
      cartId: undefined,
      leftOut: [],
      settled: false,
    });
  });

  it('keeps the cart and settles on a refusal the next page would answer the same', async () => {
    const mergeCart = async () => refused('conflict', 'CART_CUSTOMER_PRICES_OFF');

    await expect(mergeAccountCart({ mergeCart }, 'cart-screen')).resolves.toEqual({
      cartId: undefined,
      leftOut: [],
      settled: true,
    });
  });
});

function memory(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => void map.set(key, value),
    removeItem: (key: string) => void map.delete(key),
  };
}

function cartLine(id: string): StorefrontCartLine {
  return {
    id,
    productId: `p-${id}`,
    variantId: `v-${id}`,
    title: id,
    url: `/products/${id}`,
    variantLabel: '',
    quantity: 1,
    unitPrice: 10,
    lineTotal: 10,
    image: null,
    max: null,
  };
}

/** A cart store over a fake backend that knows two carts by id. */
function harness(options: { kept?: string | null; noted?: string } = {}) {
  const carts: Record<string, StorefrontCartLine[]> = {
    'cart-screen': [cartLine('screen')],
    'cart-account': [cartLine('account')],
  };
  let kept: string | null = options.kept === undefined ? 'cart-screen' : options.kept;
  const keep = vi.fn((id: string | null) => {
    kept = id;
  });
  const snapshot = (): CartSnapshot => {
    const lines = kept ? (carts[kept] ?? []) : [];
    return {
      lines,
      totals: { subtotal: 0, discount: null, shipping: null, tax: null, total: 0 },
      ...(kept ? { currency: 'ISK' } : {}),
    };
  };
  const ops: CartOps = {
    init: async () => snapshot(),
    add: async () => snapshot(),
    setQuantity: async () => snapshot(),
    remove: async () => snapshot(),
    applyDiscount: async () => ({ ack: { ok: true } }),
    removeDiscount: async () => snapshot(),
    checkoutUrl: ref(null),
    cartId: () => kept,
    keep,
  };
  const cart = createCartStore(ops);
  const session = shallowRef<AccountSession | null>(null);
  const mergeCart = vi.fn(async (cartId: string | null) =>
    merged({ cartId: cartId ?? 'cart-account', merged: cartId !== null })
  );
  const wishlist = { signIn: vi.fn(async () => undefined), signOut: vi.fn() };
  const storage = memory(options.noted ? { [ACCOUNT_CART_KEY]: options.noted } : {});
  const stop = startAccountSync({
    account: { session, mergeCart },
    cart,
    wishlist,
    storage,
  });
  return { cart, session, mergeCart, wishlist, storage, keep, stop, kept: () => kept };
}

async function settle(): Promise<void> {
  for (let index = 0; index < 10; index += 1) await Promise.resolve();
}

describe('startAccountSync', () => {
  it('does nothing until the session has answered', async () => {
    const { mergeCart, wishlist } = harness();
    await settle();

    expect(mergeCart).not.toHaveBeenCalled();
    expect(wishlist.signIn).not.toHaveBeenCalled();
    expect(wishlist.signOut).not.toHaveBeenCalled();
  });

  it('signed in: merges the cart on screen once, notes it, and signs the wishlist in', async () => {
    const { cart, session, mergeCart, wishlist, storage } = harness();
    await settle();

    session.value = signedIn();
    await settle();

    expect(mergeCart).toHaveBeenCalledTimes(1);
    expect(mergeCart).toHaveBeenCalledWith('cart-screen');
    expect(wishlist.signIn).toHaveBeenCalledTimes(1);
    expect(storage.map.get(ACCOUNT_CART_KEY)).toBe(accountCartKey(signedIn()));
    expect(cart.lines.value.map((line) => line.id)).toEqual(['screen']);

    // The session read again (another block, a retry): the wishlist follows it, the cart is done.
    session.value = signedIn();
    await settle();
    expect(mergeCart).toHaveBeenCalledTimes(1);
    expect(wishlist.signIn).toHaveBeenCalledTimes(2);
  });

  it('signed in on a new device: takes up the account cart and shows it', async () => {
    const { cart, session, mergeCart, kept } = harness({ kept: null });
    await settle();

    session.value = signedIn();
    await settle();

    expect(mergeCart).toHaveBeenCalledWith(null);
    expect(kept()).toBe('cart-account');
    expect(cart.lines.value.map((line) => line.id)).toEqual(['account']);
  });

  it('hands the lines left out to the cart, for the shell to say once', async () => {
    const { cart, session, mergeCart } = harness();
    mergeCart.mockResolvedValueOnce(merged({ leftOut: [LEFT_OUT] }));
    await settle();

    session.value = signedIn();
    await settle();

    expect(cart.leftOut.value).toEqual([LEFT_OUT]);
  });

  it('a page load after the merge asks nothing: the note says it is done', async () => {
    const { session, mergeCart } = harness({ noted: accountCartKey(signedIn()) });
    await settle();

    session.value = signedIn();
    await settle();

    expect(mergeCart).not.toHaveBeenCalled();
  });

  it('merges again for another customer of the same login', async () => {
    const { session, mergeCart, storage } = harness({ noted: accountCartKey(signedIn('cust-1')) });
    await settle();

    session.value = signedIn('cust-2');
    await settle();

    expect(mergeCart).toHaveBeenCalledTimes(1);
    expect(storage.map.get(ACCOUNT_CART_KEY)).toBe(accountCartKey(signedIn('cust-2')));
  });

  it('notes nothing when the merge did not happen, so the next page asks again', async () => {
    const { session, mergeCart, storage, kept } = harness();
    mergeCart.mockResolvedValueOnce(refused('unavailable', 'CART_MERGE_UNAVAILABLE'));
    await settle();

    session.value = signedIn();
    await settle();

    expect(storage.map.has(ACCOUNT_CART_KEY)).toBe(false);
    expect(kept()).toBe('cart-screen');
  });

  it('signed out after a merge: forgets the cart at once and empties it', async () => {
    const { cart, session, keep, storage, wishlist } = harness();
    await settle();
    session.value = signedIn();
    await settle();
    keep.mockClear();

    session.value = SIGNED_OUT;
    // At once: a sign-out navigates straight away, before any promise settles.
    expect(keep).toHaveBeenCalledWith(null);
    expect(storage.map.has(ACCOUNT_CART_KEY)).toBe(false);
    expect(wishlist.signOut).toHaveBeenCalledTimes(1);

    await settle();
    expect(cart.lines.value).toEqual([]);
    expect(cart.loadState.value).toBe('none');
  });

  it('signed out with no merge noted: the cart on screen is the guest’s own and stays', async () => {
    const { cart, session, keep } = harness();
    await settle();

    session.value = SIGNED_OUT;
    await settle();

    expect(keep).not.toHaveBeenCalled();
    expect(cart.lines.value.map((line) => line.id)).toEqual(['screen']);
  });

  it('a session that ended elsewhere lets the account cart go on the next page', async () => {
    const { session, keep } = harness({ noted: accountCartKey(signedIn()) });
    await settle();

    session.value = SIGNED_OUT;

    expect(keep).toHaveBeenCalledWith(null);
  });
});
