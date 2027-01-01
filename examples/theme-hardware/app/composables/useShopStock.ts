import { inject, onMounted, ref, watch, type Ref } from 'vue';
import { SHOP_STOCK_KEY, type ShopStock } from '../storefront/shopStock';

/** Stock in one place says nothing a shopper does not see on the button. */
const MIN_SHOPS = 2;

/**
 * What each shop has of the chosen variant. Read in the browser, because a built page would show the
 * stock of the day it was built; empty while it is read, when it fails and with one shop only.
 */
export function useShopStock(variantId: () => string): Ref<ShopStock[]> {
  const read = inject(SHOP_STOCK_KEY, null);
  const shops = ref<ShopStock[]>([]);
  let latest = '';
  async function load(id: string): Promise<void> {
    latest = id;
    shops.value = [];
    if (read === null || id === '') return;
    const answer = await read(id).catch(() => []);
    if (latest === id && answer.length >= MIN_SHOPS) shops.value = answer;
  }
  onMounted(() => watch(variantId, load, { immediate: true }));
  return shops;
}
