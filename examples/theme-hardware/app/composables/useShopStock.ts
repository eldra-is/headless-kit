import { onMounted, ref, watch, type Ref } from 'vue';
import { useStorefront } from './useStorefront';
import type { StorefrontShopStock } from '../storefront/types';

/**
 * What each of the shop's places has of a variant, in the order the platform names them. Read in the
 * browser, because a built page would show the stock of the day it was built; `[]` while it is read,
 * when it cannot be told and for a variant the store does not count.
 */
export function useShopStock(
  variantId: () => string | null | undefined
): Ref<StorefrontShopStock[]> {
  const { shops } = useStorefront();
  const stock = ref<StorefrontShopStock[]>([]);
  let latest: string | null = null;
  onMounted(() =>
    watch(
      variantId,
      async (id) => {
        latest = id || null;
        stock.value = [];
        if (!id) return;
        const [answer] = await shops.stock([id]).catch(() => []);
        if (latest === id) stock.value = answer?.places ?? [];
      },
      { immediate: true }
    )
  );
  return stock;
}
