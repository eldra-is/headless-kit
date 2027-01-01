import type { Ref } from 'vue';

/** What a shop knows of the visitor's currency, as far as `usePriceTokens` asks. */
interface ShopperCurrency {
  active: Readonly<Ref<string | undefined>>;
  offered: Readonly<Ref<readonly string[]>>;
}

/** The currency the visitor shops in: none, this theme has no shop. */
export const useShopperCurrency = (): ShopperCurrency | null => null;
