import { defineNuxtPlugin, useRuntimeConfig, useState } from 'nuxt/app';
import { PAGE_CURRENCY_STATE } from './composables/useEldraPageCurrency';
import { splitCurrencyCopy } from './currencyPages';

/**
 * A currency copy's render (WS-1605, `./currencyPages.ts`). Nitro prerenders `/_c/EUR/products/x`
 * and Nuxt keys that render's payload by that URL and writes `/_c/EUR/products/x/_payload.json`
 * beside it; only the **app** must see `/products/x`, the path the visitor's browser will hydrate
 * at. So, before Nuxt's router reads it, the SSR context's URL (and the payload's `path`, which
 * Nuxt copied from it) become the visitor's path and the page's currency is put in state; once
 * the app has rendered the URL is put back, so the payload is cached and named under the copy's
 * own URL and never mixed with the default page's.
 */
export default defineNuxtPlugin({
  name: 'eldra:currency-pages',
  enforce: 'pre',
  order: -50,
  setup(nuxtApp) {
    const pageCurrency = useState<string | null>(PAGE_CURRENCY_STATE, () => null);
    if (!import.meta.server) return;
    const ssr = nuxtApp.ssrContext;
    if (ssr === undefined) return;
    const pages = (useRuntimeConfig().public.eldra as { currencyPages?: { currencies?: unknown } })
      .currencyPages;
    const currencies = Array.isArray(pages?.currencies)
      ? pages.currencies.filter((code): code is string => typeof code === 'string')
      : [];
    if (currencies.length === 0) return;
    const copy = splitCurrencyCopy(ssr.url, currencies);
    if (copy === null) return;
    const own = ssr.url;
    pageCurrency.value = copy.currency;
    ssr.url = copy.path;
    nuxtApp.payload.path = copy.path.replace(/\?.*$/, '');
    nuxtApp.hooks.hook('app:rendered', () => {
      ssr.url = own;
    });
  },
});
