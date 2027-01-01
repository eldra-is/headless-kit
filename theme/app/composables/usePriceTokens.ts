import { computed, inject, type ComputedRef, type InjectionKey, type Ref } from 'vue';
import { useEldraUiCurrency, useEldraUiLocale } from '@eldrajs/ui';
import {
  formatToken,
  hasTokens,
  parseToken,
  resolvePriceNode,
  toMajorUnits,
  resolveTokens,
  type ResolveTokensOptions,
  type StoreAmounts,
} from '@eldrajs/sdk/tokens';
import { decodeStega, encodeStega, type StegaPricePart } from '@eldrajs/theme-core/stega';
import { currencyTextAttributes, type CurrencySentence } from '@eldrajs/sdk/live';
import type { EldraPriceResolver } from '@eldrajs/theme-vue';
import { formatMoney } from '../storefront/money';
import { STOREFRONT_KEY } from '../storefront/types';

/**
 * **Price tokens** (WS-1474, WS-1473): a merchant can put a price in any text field of any block —
 * `Free shipping over ⟦store freeShippingThreshold⟧!`, `⟦price#a3f ISK=4790 EUR=3200⟧ a box` — and
 * the page writes it in the shopper's currency, formatted exactly like every `<Price>` beside it.
 * Each currency's amount is the merchant's own, never converted; a sentence whose price has no
 * amount in the shopper's currency is left out (`@eldrajs/sdk/tokens`' `resolveTokens`).
 *
 * No block does anything for this: `useBlockData` hands every block its data with every string
 * already written out (`resolveBlockTokens`), and provides the rich-text resolver its
 * `EldraRichText` reads for a `price` node.
 */

/**
 * The store's own amounts for `⟦store …⟧` tokens, in minor units per currency —
 * `{ freeShippingThreshold: { ISK: 1500000 } }`. `@eldrajs/theme-nuxt` reads them from the
 * delivery methods once at build (`runtimeConfig.public.eldra.storeAmounts`) and
 * `app/plugins/eldra-ui-messages.ts` provides them; Storybook and the block tests provide the
 * Northwind demo's. Absent, every store-setting token's sentence is left out.
 */
export const STORE_AMOUNTS_KEY: InjectionKey<StoreAmounts | null> = Symbol.for(
  'eldra.starter.store-amounts'
) as InjectionKey<StoreAmounts | null>;

/**
 * **A sentence in every currency** (WS-1943). A build may write each page once, in the default
 * currency, and leave it to the site's router to write it in the visitor's: their prices from the
 * live values, every other currency-dependent text from what the page says it is in each currency.
 * A price token's sentence is plain text in some block's field, with no element of its own to
 * mark, so the page lists its sentences instead: each as written in the page's currency and in
 * every other one the store offers (`@eldrajs/sdk/live`'s `CurrencySentence`), and the router
 * replaces the one with the other in the page's text. `app/plugins/eldra-currency-sentences.server.ts`
 * collects them while a page renders on the server and writes them into its `<head>`.
 */
export interface CurrencySentences {
  /** Every currency the store offers; the page's own is skipped. */
  currencies: readonly string[];
  add(sentence: CurrencySentence): void;
}

/** Where a page's sentences go (`app/plugins/eldra-currency-sentences.server.ts`). */
export const CURRENCY_SENTENCES_KEY: InjectionKey<Pick<CurrencySentences, 'add'> | null> =
  Symbol.for('eldra.starter.currency-sentences') as InjectionKey<Pick<
    CurrencySentences,
    'add'
  > | null>;

/** The page's collector on the server with more than one currency offered; `null` otherwise. */
export function useCurrencySentences(): CurrencySentences | null {
  const collector = inject(CURRENCY_SENTENCES_KEY, null);
  const offered = inject(STOREFRONT_KEY, null)?.currency.offered;
  if (collector === null || offered === undefined) return null;
  return {
    get currencies() {
      return offered.value;
    },
    add: (sentence) => collector.add(sentence),
  };
}

/** The store's own amounts for its settings, as `app/plugins/eldra-ui-messages.ts` provides them. */
export function useStoreAmounts(): StoreAmounts | null {
  return inject(STORE_AMOUNTS_KEY, null);
}

/**
 * One store setting's amount in one currency, in **major units** like every storefront amount
 * (`app/storefront/types.ts`): `freeShippingThreshold` in ISK is the lowest free-shipping threshold
 * among the store's delivery methods in ISK. `null` when the store has none in that currency —
 * never another currency's amount, never converted.
 */
export function storeAmountIn(
  amounts: StoreAmounts | null,
  name: string,
  currency: string | null | undefined
): number | null {
  if (currency === null || currency === undefined || currency === '') return null;
  const minor = amounts?.[name]?.[currency];
  return typeof minor === 'number' && Number.isFinite(minor) && minor > 0
    ? toMajorUnits(minor, currency)
    : null;
}

/** How this page writes a token: the shopper's currency, the regional format, the theme's money. */
export function usePriceTokenOptions(): ComputedRef<ResolveTokensOptions> {
  // The **shopper's** currency — what the picker chose, the one product cards price in — not the
  // store's base currency `CURRENCY_KEY` carries: a shopper in euros reads the euro amount.
  const shopperCurrency = inject(STOREFRONT_KEY, null)?.currency.active;
  const storeCurrency = useEldraUiCurrency();
  const locale = useEldraUiLocale();
  const storeAmounts = inject(STORE_AMOUNTS_KEY, null);
  return computed(() => ({
    currency: shopperCurrency?.value ?? storeCurrency.value,
    locale: locale.value,
    storeAmounts,
    format: formatMoney,
  }));
}

/**
 * A rich-text `price` node's text, for `provideEldraPrices`.
 *
 * **In every currency** (WS-1943): with more than one currency `offered`, the price is written on
 * its `<span>` with `data-eldra-by-currency` holding its text in each, formatted exactly as this
 * resolver formats it in that currency, so a site router writing the page in the visitor's
 * currency replaces it, and the app hydrating in that currency writes the same. A currency with no
 * amount is left out of the texts, and the router hides the span; in the page's own currency the
 * span is written `hidden` and empty. Either way the paragraph is not hidden by attribute (the
 * router can only show or hide the span): `app/assets/main.css` hides a paragraph or heading
 * whose price is hidden, so a sentence never shows with a hole in it. No currency with an amount:
 * `null`, and the paragraph is hidden as before.
 */
export function priceNodeResolver(
  options: ComputedRef<ResolveTokensOptions>,
  offered?: Readonly<Ref<readonly string[]>> | null
): EldraPriceResolver {
  return (attrs) => {
    const written = resolvePriceNode(attrs, options.value);
    const currencies = offered?.value ?? [];
    if (currencies.length < 2) return written;
    const texts = currencyTextAttributes(
      Object.fromEntries(
        currencies.map((code) => [
          code,
          resolvePriceNode(attrs, { ...options.value, currency: code }),
        ])
      )
    );
    if (Object.keys(texts).length === 0) return written;
    return written === null
      ? { text: '', attrs: { ...texts, hidden: '' } }
      : { text: written, attrs: texts };
  };
}

/** The store's offered currencies, for `priceNodeResolver`; `null` outside a storefront. */
export function useOfferedCurrencies(): Readonly<Ref<readonly string[]>> | null {
  return inject(STOREFRONT_KEY, null)?.currency.offered ?? null;
}

/** One string with its tokens written out; `sentences` collects it in every other currency. */
function resolveString(
  value: string,
  options: ResolveTokensOptions,
  sentences?: CurrencySentences | null
): string {
  if (!hasTokens(value)) return value;
  const { cleaned, meta } = decodeStega(value);
  const written = resolveTokens(cleaned, options);
  // A preview's text carries its stega payload and is never served by the router.
  if (sentences && meta === null && sentences.currencies.length > 1) {
    const by: Record<string, string> = {};
    for (const code of sentences.currencies) {
      if (code === options.currency) continue;
      const other = resolveTokens(cleaned, { ...options, currency: code });
      by[code] = other.trim() === '' ? '' : other;
    }
    sentences.add({ text: written.trim() === '' ? '' : written, by });
  }
  // Every sentence left out (no amount in this currency): the value is empty, and must read as
  // empty to the block — a payload alone is invisible but not blank to `trim()`, so an info item
  // or a heading would still draw its icon or its wrapper around nothing.
  if (written.trim() === '') return '';
  // The builder preview's payload names the field. The text the page shows is no longer the text
  // the field stores, so the payload also carries the stored text (`parts`): the overlay edits
  // that on the canvas, each price as a chip, and posts every edit with its tokens intact.
  return meta === null
    ? written
    : encodeStega(written, { ...meta, parts: storedParts(cleaned, options) });
}

/** A field's stored text as the overlay edits it: plain runs, and each token with its label. */
function storedParts(text: string, options: ResolveTokensOptions): StegaPricePart[] {
  return text
    .split(/(⟦[^⟦⟧]*⟧)/)
    .filter((run) => run !== '')
    .map((run): StegaPricePart => {
      const token = run.startsWith('⟦') ? parseToken(run.slice(1, -1)) : null;
      if (token === null) return run;
      const label = formatToken(token, options);
      if (label !== null) return { token: run, label };
      const currency = options.currency ?? '';
      const what = token.kind === 'store' ? 'threshold' : 'price';
      return { token: run, label: `No ${currency} ${what}`.replace('  ', ' '), missing: true };
    });
}

/** A rich-text document: its `price` nodes are `EldraRichText`'s to write, not this walk's. */
function isRichTextDocument(value: object): boolean {
  return (value as { type?: unknown }).type === 'doc';
}

/**
 * The block data with every token in every string written out, at any depth (list items, groups).
 * Returns the very same object when nothing held a token, so a block with no prices pays one walk
 * and keeps its identity.
 */
export function resolveBlockTokens<T>(
  value: T,
  options: ResolveTokensOptions,
  sentences?: CurrencySentences | null
): T {
  if (typeof value === 'string') return resolveString(value, options, sentences) as T;
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    let changed = false;
    const out = value.map((item: unknown) => {
      const next = resolveBlockTokens(item, options, sentences);
      if (next !== item) changed = true;
      return next;
    });
    return (changed ? out : value) as T;
  }
  if (isRichTextDocument(value)) return value;
  let out: Record<string, unknown> | null = null;
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    const next = resolveBlockTokens(item, options, sentences);
    if (next === item) continue;
    out ??= { ...(value as Record<string, unknown>) };
    out[key] = next;
  }
  return (out ?? value) as T;
}
