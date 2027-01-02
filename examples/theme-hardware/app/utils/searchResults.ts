import type { StorefrontSearchProduct } from '../storefront/types';

/** The price a visitor sees; `null` for a product that is not sold in their currency. */
const shownPrice = ({ price }: StorefrontSearchProduct): number | null =>
  price === null || price.soldInCurrency === false ? null : price.amount;

/** The products by price, and after them those without one, whichever way the prices go. */
export function byPrice(
  products: readonly StorefrontSearchProduct[],
  direction: 'low' | 'high'
): StorefrontSearchProduct[] {
  const up = direction === 'low' ? 1 : -1;
  return [...products].sort((a, b) => {
    const [first, second] = [shownPrice(a), shownPrice(b)];
    if (first === null || second === null) return Number(first === null) - Number(second === null);
    return up * (first - second);
  });
}
