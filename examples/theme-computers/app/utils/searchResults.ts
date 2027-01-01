import type { StorefrontSearchProduct, StorefrontSearchResponse } from '../storefront/types';

/** How many products a search found, also those the answer does not hold: its `total` counts the pages and
 *  the articles too. */
export const productsFound = ({
  total,
  products,
  pages,
  articles,
}: StorefrontSearchResponse): number =>
  Math.max(products.length, total - pages.length - articles.length);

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
