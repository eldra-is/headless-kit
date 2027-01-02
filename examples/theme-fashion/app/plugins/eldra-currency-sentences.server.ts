import { defineNuxtPlugin, useHead } from 'nuxt/app';
import {
  CURRENCY_SENTENCES_ATTRIBUTE,
  currencySentencesJson,
  type CurrencySentence,
} from '@eldrajs/sdk/live';
import { CURRENCY_SENTENCES_KEY } from '../composables/usePriceTokens';

/**
 * **The page's sentences in every currency** (WS-1943, `app/composables/usePriceTokens.ts`): while
 * a page renders on the server, every merchant sentence holding a price token is collected as the
 * page writes it and as each other offered currency would, and once the app has rendered they go
 * into the page's `<head>` as `<script type="application/json" data-eldra-currency-sentences>`.
 * The site's router reads it before the page's body and replaces each sentence in the page's text
 * when it writes the page in the visitor's currency. A page with no such sentence gets no script.
 */
export default defineNuxtPlugin({
  name: 'eldra-currency-sentences',
  setup(nuxtApp) {
    const sentences: CurrencySentence[] = [];
    nuxtApp.vueApp.provide(CURRENCY_SENTENCES_KEY, { add: (sentence) => sentences.push(sentence) });
    // After the app has rendered and before the head is: every block has resolved its data by now.
    nuxtApp.hooks.hook('app:rendered', () => {
      const json = currencySentencesJson(sentences);
      if (json === null) return;
      nuxtApp.runWithContext(() =>
        useHead({
          script: [
            { type: 'application/json', [CURRENCY_SENTENCES_ATTRIBUTE]: '', innerHTML: json },
          ],
        })
      );
    });
  },
});
