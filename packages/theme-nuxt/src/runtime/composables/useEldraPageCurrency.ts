import { useState } from 'nuxt/app';

/** The state key the currency-pages plugin writes the page's currency to. */
export const PAGE_CURRENCY_STATE = 'eldra-page-currency';

/**
 * The currency **this page is in when it loads**, or `null` for the store's default currency:
 *
 * - a currency copy's (WS-1605: `/_c/EUR/...`, served at the visitor's own path by the site's
 *   router for an `eldra_currency=EUR` visitor), set on the server before the app renders and
 *   carried to the browser in the payload;
 * - in the browser, the currency the site's router **wrote** a default page in (WS-1943, mode
 *   `router`: one prerender per page), read from `window.__ELDRA_CURRENCY__` before the app renders.
 *
 * Either way the first render and the hydration agree with the HTML the visitor already sees.
 *
 * A storefront starts its currency here (`examples/starter-nuxt`'s `createCurrencyStore`), so a
 * copy's prices, price order and `⟦store …⟧` sentences are written in its currency at build.
 */
export function useEldraPageCurrency(): string | null {
  return useState<string | null>(PAGE_CURRENCY_STATE, () => null).value;
}
