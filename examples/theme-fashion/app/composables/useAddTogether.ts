import { isNoLongerSold, isOutOfStock, type StorefrontFailure } from '../storefront/feedback';
import { useStorefront } from './useStorefront';

export interface CartPiece {
  productId: string;
  variantId: string;
}
export interface AddedTogether {
  /** The places in the list of those that are in the cart now. */
  added: number[];
  /** The places of those that cannot be had, so that another is chosen or the piece is left out. */
  gone: number[];
  /** What else went wrong, for one sentence about it. */
  failure: StorefrontFailure | null;
}

/** Puts one of each in the cart: all of them or none. An older platform keeps those that could be added. */
export function useAddTogether(): (pieces: readonly CartPiece[]) => Promise<AddedTogether> {
  const { cart } = useStorefront();
  return async (pieces) => {
    const { added, refused, failure } = await cart.addMany(
      pieces.map((piece) => ({ ...piece, quantity: 1 }))
    );
    const isGone = (one: StorefrontFailure): boolean => isOutOfStock(one) || isNoLongerSold(one);
    const gone = refused.filter((one) => isGone(one.failure)).map(({ index }) => index);
    const other = refused.find((one) => !isGone(one.failure))?.failure;
    return {
      added:
        added === 0
          ? []
          : [...pieces.keys()].filter((place) => refused.every(({ index }) => index !== place)),
      gone,
      failure: other ?? (gone.length > 0 ? null : failure),
    };
  };
}
