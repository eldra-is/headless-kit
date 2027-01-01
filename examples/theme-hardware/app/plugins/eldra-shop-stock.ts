import { defineNuxtPlugin, useRuntimeConfig } from 'nuxt/app';
import { createEldraClient, type EldraRetryOptions } from '@eldrajs/sdk';
import { SHOP_STOCK_KEY, type ShopStock } from '../storefront/shopStock';

interface Availability {
  items?: Array<{
    allLocations?: {
      locations?: Array<{ name?: string; availableQuantity?: number }>;
    };
  }>;
}

/** Answers what every shop has of a variant from the platform's stock read, for the product page. */
export default defineNuxtPlugin({
  name: 'eldra-shop-stock',
  setup(nuxtApp) {
    const { eldra } = useRuntimeConfig().public as unknown as {
      eldra?: { orgId?: string; siteId?: string; retry?: EldraRetryOptions | null };
    };
    const client = createEldraClient({
      apiBaseUrl: useEldraApiBase().apiBase || undefined,
      orgId: eldra?.orgId || undefined,
      siteId: eldra?.siteId || undefined,
      retry: eldra?.retry ?? undefined,
    });
    nuxtApp.vueApp.provide(SHOP_STOCK_KEY, async (variantId): Promise<ShopStock[]> => {
      const answer = await client.request<Availability>({
        method: 'POST',
        path: '/inventory/v1/stock/availability',
        body: { items: [{ variantId }], includeAllLocations: true },
      });
      return (answer.items?.[0]?.allLocations?.locations ?? []).flatMap(
        ({ name, availableQuantity }) =>
          name ? [{ name, quantity: Math.max(availableQuantity ?? 0, 0) }] : []
      );
    });
  },
});
