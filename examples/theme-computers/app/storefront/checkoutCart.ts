/** Where this browser keeps the id of the cart it last took to the checkout. */
export const CHECKOUT_CART_KEY = 'eldra.storefront.cartAtCheckout';

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/**
 * Which cart went to the checkout, where an order may have closed it or taken lines out of it
 * (docs/starter-kit.md, "The cart after payment"). It decides only whether an open tab reads the cart
 * again. In `localStorage`, as the tab that is open is not always the one that pays.
 */
export interface CheckoutCart {
  /** The shopper goes to the checkout with this cart. */
  begin(cartId: string | null): void;
  /** Whether this cart was taken to the checkout. */
  stands(cartId: string | null): boolean;
  /** The cart is gone. */
  forget(cartId: string | null): void;
}

function browserStorage(): KeyValueStorage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function createCheckoutCart(
  storage: KeyValueStorage | null = browserStorage()
): CheckoutCart {
  const stands = (cartId: string | null): boolean => {
    try {
      return cartId !== null && storage?.getItem(CHECKOUT_CART_KEY) === cartId;
    } catch {
      return false;
    }
  };
  return {
    begin(cartId) {
      if (cartId === null) return;
      try {
        storage?.setItem(CHECKOUT_CART_KEY, cartId);
      } catch {
        // Storage refused: an open tab reads the cart at its next page load.
      }
    },
    stands,
    forget(cartId) {
      if (stands(cartId)) storage?.removeItem(CHECKOUT_CART_KEY);
    },
  };
}
