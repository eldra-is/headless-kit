import type { StorefrontSearchResponse } from '../storefront/types';

/** How many products a search found, also those the answer does not hold: its `total` counts the pages and
 *  the articles too. */
export const productsFound = ({
  total,
  products,
  pages,
  articles,
}: StorefrontSearchResponse): number =>
  Math.max(products.length, total - pages.length - articles.length);
