import { useState } from 'nuxt/app';

/** The state key the currency-pages plugin writes the page's currency to. */
export const PAGE_CURRENCY_STATE = 'eldra-page-currency';

/**
 * The currency **this page was built in** when it is a currency copy (WS-1605: `/_c/EUR/...`,
 * served at the visitor's own path by the site's router for an `eldra_currency=EUR` visitor), or
 * `null` for a page built in the store's default currency. Set on the server before the app
 * renders, carried to the browser in the payload, so the first render and the hydration agree.
 *
 * A storefront starts its currency here (`examples/starter-nuxt`'s `createCurrencyStore`), so a
 * copy's prices, price order and `⟦store …⟧` sentences are written in its currency at build.
 */
export function useEldraPageCurrency(): string | null {
  return useState<string | null>(PAGE_CURRENCY_STATE, () => null).value;
}
