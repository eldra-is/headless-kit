import { watch, type WatchStopHandle } from 'vue';
import type { AccountCartLeftOut, AccountSession, StorefrontAccount } from './account';
import type { CartStore } from './cart';
import { hashMessage } from './history';
import type { WishlistStore } from './types';

/**
 * Where this browser notes that the cart it keeps is a signed-in customer's: a short hash of who
 * signed in and the customer they act for, never the address itself. Present means the sign-in's
 * cart step is done for that person and customer; a session that answers signed out while it is
 * present means the cart this browser keeps is the account's, so it is let go.
 */
export const ACCOUNT_CART_KEY = 'eldra.storefront.accountCart';

export interface AccountSyncOptions {
  account: Pick<StorefrontAccount, 'session' | 'mergeCart'>;
  cart: Pick<CartStore, 'swapCart' | 'dropCart' | 'leftOut'>;
  wishlist: Pick<WishlistStore, 'signIn' | 'signOut'>;
  /** Where the note above is kept; `localStorage` by default. */
  storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
}

/** What the cart step decided: the cart to keep, what to tell the shopper, and whether it is done. */
export interface CartMergeOutcome {
  /** The cart to keep from now on; `null` for none; `undefined` to keep the one kept now. */
  cartId: string | null | undefined;
  leftOut: AccountCartLeftOut[];
  /** Done for this person and customer: a later page does not ask again. */
  settled: boolean;
}

/**
 * The sign-in's cart step (`POST /account/v1/cart/merge`, docs/my-account.md, "Favourites and the
 * cart at sign-in"), as a decision about which cart this browser keeps.
 *
 * - The account's lines are merged into the cart on screen, which keeps its id; with no cart on
 *   screen, the account's own cart is taken up (the SDK keeps its new token).
 * - A cart on screen the platform does not know (`CART_NOT_FOUND`) or that is another customer's
 *   (`CART_ACCESS_DENIED`) is let go, and the account's own cart asked for instead.
 * - `paymentPending`: nothing was merged, so nothing new is taken up.
 * - A refusal that will answer the same on the next page (409: the cart cannot be this customer's)
 *   keeps the cart and settles; anything else (503, a failed call) keeps the cart and is asked
 *   again on the next page.
 */
export async function mergeAccountCart(
  account: Pick<StorefrontAccount, 'mergeCart'>,
  cartId: string | null
): Promise<CartMergeOutcome> {
  let result = await account.mergeCart(cartId);
  if (
    !result.ok &&
    cartId !== null &&
    (result.errorId === 'CART_NOT_FOUND' || result.errorId === 'CART_ACCESS_DENIED')
  ) {
    result = await account.mergeCart(null);
    if (!result.ok) return { cartId: null, leftOut: [], settled: false };
    if (result.data.paymentPending) return { cartId: null, leftOut: [], settled: true };
    return { cartId: result.data.cartId, leftOut: result.data.leftOut, settled: true };
  }
  if (!result.ok) return { cartId: undefined, leftOut: [], settled: result.reason === 'conflict' };
  if (result.data.paymentPending) return { cartId: undefined, leftOut: [], settled: true };
  return {
    cartId: result.data.cartId ?? (cartId === null ? null : undefined),
    leftOut: result.data.leftOut,
    settled: true,
  };
}

function localStorageOrNull(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** Who the cart step was done for: the person and the customer they act for. */
export function accountCartKey(session: AccountSession): string {
  return hashMessage(`${session.user?.email ?? ''}\n${session.activeCustomer?.id ?? ''}`);
}

/**
 * Keeps the cart and the wishlist in step with the session (docs/my-account.md, "Favourites and
 * the cart at sign-in"). It acts on what `account.session` says, whoever read it: a page load that
 * finds the shopper signed in, a sign-out from a block, a call that answered 401.
 *
 * - **Signed in**: the wishlist adds the browser's list to the account and follows the account
 *   (every page, as the account is where the list now lives); the cart step runs once per person
 *   and customer, so a page load after it asks nothing and another customer chosen asks again.
 * - **Signed out**: the wishlist goes back to the browser's list. A browser whose cart is the
 *   account's (the note is present) forgets it at once, so the next add starts a new guest cart.
 *   `flush: 'sync'` because a sign-out navigates away straight after: the cart must be forgotten
 *   before the next page reads it.
 */
export function startAccountSync(options: AccountSyncOptions): WatchStopHandle {
  const storage = options.storage === undefined ? localStorageOrNull() : options.storage;
  const noted = (): string | null => {
    try {
      return storage?.getItem(ACCOUNT_CART_KEY) ?? null;
    } catch {
      return null;
    }
  };
  const note = (value: string | null): void => {
    try {
      if (value === null) storage?.removeItem(ACCOUNT_CART_KEY);
      else storage?.setItem(ACCOUNT_CART_KEY, value);
    } catch {
      // Storage refused: the next page asks again, which is harmless.
    }
  };
  let merging: string | null = null;

  return watch(
    options.account.session,
    (session) => {
      if (session === null) return;
      if (!session.signedIn) {
        options.wishlist.signOut();
        if (noted() !== null) {
          note(null);
          void options.cart.dropCart();
        }
        return;
      }
      void options.wishlist.signIn();
      const key = accountCartKey(session);
      if (noted() === key || merging === key) return;
      merging = key;
      void options.cart
        .swapCart(async (cartId) => {
          const outcome = await mergeAccountCart(options.account, cartId);
          if (outcome.settled) note(key);
          if (outcome.leftOut.length > 0) options.cart.leftOut.value = outcome.leftOut;
          return outcome.cartId;
        })
        .finally(() => {
          if (merging === key) merging = null;
        });
    },
    { immediate: true, flush: 'sync' }
  );
}
