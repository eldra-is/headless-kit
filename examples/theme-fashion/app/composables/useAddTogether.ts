import { isOutOfStock } from '../storefront/feedback';
import type { StorefrontFailure } from '../storefront/feedback';
import { useStorefront } from './useStorefront';

export interface CartPiece {
  productId: string;
  variantId: string;
}
export interface AddedTogether {
  /** The places in the list of those that are in the cart now. */
  added: number[];
  refused: Array<{ index: number; soldOut: boolean; failure: StorefrontFailure }>;
}

/**
 * Puts one of each in the cart. The cart takes one product in a call, so one can be refused after others
 * are in; the answer says which. A call that takes them all is a change of this function alone.
 */
export function useAddTogether(): (pieces: readonly CartPiece[]) => Promise<AddedTogether> {
  const { cart } = useStorefront();
  return async (pieces) => {
    const answer: AddedTogether = { added: [], refused: [] };
    for (const [index, piece] of pieces.entries()) {
      const failure = await cart.add({ ...piece, quantity: 1 });
      if (failure === null) answer.added.push(index);
      else answer.refused.push({ index, soldOut: isOutOfStock(failure), failure });
    }
    return answer;
  };
}
