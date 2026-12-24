import type { StorefrontCartLine } from './types';

/** Where this browser keeps what the cart held when the shopper went to the checkout. */
export const CHECKOUT_CART_KEY = 'eldra.storefront.checkoutCart';

type Quantities = Record<string, number>;

interface CheckoutCartNote {
  cartId: string;
  /** What the cart held at Check out, by variant, less what the shopper took out of it since. */
  began: Quantities;
  /** What the cart held when any tab of this browser last read or changed it, by variant. */
  seen: Quantities;
  /** The order was paid, and what the cart holds was added while it was being paid for. */
  kept?: true;
}

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/**
 * Tells a cart whose order was paid from one the shopper only came back with
 * (docs/starter-kit.md, "The cart after payment").
 *
 * The platform takes the ordered quantities out of a cart that was changed while its order was
 * being paid for, and deletes any other. The cart it answers says nothing about an order, and the
 * checkout is another site, so this compares: what the cart held at Check out has left it, and
 * nothing this browser took out itself explains that. It is one note in `localStorage`, as the tab
 * that adds a product is not the one that pays.
 */
export interface CheckoutCart {
  /** The shopper goes to the checkout with this cart. */
  begin(cartId: string | null, lines: readonly StorefrontCartLine[]): void;
  /** The cart was read. Answers whether what it holds was added while its order was paid for. */
  read(cartId: string | null, lines: readonly StorefrontCartLine[]): boolean;
  /** The shopper changed the cart in this browser: whatever left it, they took out. */
  changed(cartId: string | null, lines: readonly StorefrontCartLine[]): void;
  /** Whether this cart was taken to the checkout, so an order may have changed or closed it. */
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

function quantitiesOf(lines: readonly StorefrontCartLine[]): Quantities {
  const quantities: Quantities = {};
  for (const line of lines) {
    quantities[line.variantId] = (quantities[line.variantId] ?? 0) + line.quantity;
  }
  return quantities;
}

function isQuantities(value: unknown): value is Quantities {
  return (
    typeof value === 'object' &&
    value !== null &&
    Object.values(value).every((quantity) => typeof quantity === 'number')
  );
}

/** Whether all that `began` held has been taken out of `seen`, leaving no more than was added since. */
function wasOrdered(now: Quantities, { began, seen }: CheckoutCartNote): boolean {
  return Object.keys({ ...began, ...seen, ...now }).every(
    (variant) => (now[variant] ?? 0) <= (seen[variant] ?? 0) - (began[variant] ?? 0)
  );
}

export function createCheckoutCart(
  storage: KeyValueStorage | null = browserStorage()
): CheckoutCart {
  function noteOf(cartId: string | null): CheckoutCartNote | null {
    if (cartId === null) return null;
    try {
      const note = JSON.parse(
        storage?.getItem(CHECKOUT_CART_KEY) ?? 'null'
      ) as CheckoutCartNote | null;
      if (note?.cartId !== cartId || !isQuantities(note.began) || !isQuantities(note.seen)) {
        return null;
      }
      return note;
    } catch {
      return null;
    }
  }

  function write(note: CheckoutCartNote | null): void {
    try {
      if (note === null) storage?.removeItem(CHECKOUT_CART_KEY);
      else storage?.setItem(CHECKOUT_CART_KEY, JSON.stringify(note));
    } catch {
      // Storage refused: the cart is shown as it is, without the note.
    }
  }

  /** Follows the cart: what is no longer in it cannot leave it with an order. */
  function follow(note: CheckoutCartNote, now: Quantities): void {
    const began: Quantities = {};
    for (const [variant, quantity] of Object.entries(note.began)) {
      const left = Math.min(quantity, now[variant] ?? 0);
      if (left > 0) began[variant] = left;
    }
    write(Object.keys(began).length > 0 ? { cartId: note.cartId, began, seen: now } : null);
  }

  return {
    begin(cartId, lines) {
      if (cartId === null || lines.length === 0) return;
      const now = quantitiesOf(lines);
      write({ cartId, began: now, seen: now });
    },
    read(cartId, lines) {
      const note = noteOf(cartId);
      if (note === null) return false;
      const now = quantitiesOf(lines);
      if (lines.length > 0 && (note.kept || wasOrdered(now, note))) {
        if (!note.kept) write({ ...note, began: {}, seen: now, kept: true });
        return true;
      }
      follow(note, now);
      return false;
    },
    changed(cartId, lines) {
      const note = noteOf(cartId);
      if (note !== null) follow(note, quantitiesOf(lines));
    },
    stands: (cartId) => noteOf(cartId) !== null,
    forget(cartId) {
      if (noteOf(cartId) !== null) write(null);
    },
  };
}
