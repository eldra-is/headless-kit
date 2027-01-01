/** Whether a link leads to what only a shop has: an account and its orders, a wishlist or a cart. */
export const isOfShop = (href: string): boolean =>
  /(?:^|\/)(?:account(?:-[a-z]+)?|sign-in|wishlist|cart|order-status)\/?(?:[?#]|$)/.test(href);
