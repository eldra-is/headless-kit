import { defineNuxtPlugin, useRuntimeConfig } from 'nuxt/app';
import { createEldraClient, type EldraRetryOptions } from '@eldrajs/sdk';
import type { CategoryRow } from '../storefront/categories';
import { createShopReads, SHOP_READS_KEY } from '../storefront/shopReads';

interface Availability {
  items?: Array<{
    variantId?: string;
    available?: boolean;
    tracked?: boolean;
    allLocations?: {
      locations?: Array<{
        locationId?: string;
        name?: string;
        isDefault?: boolean;
        availableQuantity?: number;
      }> | null;
    };
  }> | null;
}

/** Gives the blocks the stock of each place and the categories, which `useStorefront()` does not have. */
export default defineNuxtPlugin({
  name: 'eldra-shop-reads',
  setup(nuxtApp) {
    const { eldra } = useRuntimeConfig().public as unknown as {
      eldra?: { orgId?: string; siteId?: string; retry?: EldraRetryOptions | null };
    };
    const locale = useEldraLocale();
    const client = createEldraClient({
      apiBaseUrl: useEldraApiBase().apiBase || undefined,
      orgId: eldra?.orgId || undefined,
      siteId: eldra?.siteId || undefined,
      retry: eldra?.retry ?? undefined,
    });
    const reads = createShopReads({
      async stock(variantIds) {
        const answer = await client.request<Availability>({
          method: 'POST',
          path: '/inventory/v1/stock/availability',
          body: {
            items: variantIds.map((variantId) => ({ variantId })),
            includeAllLocations: true,
          },
        });
        return (answer.items ?? []).flatMap(({ variantId, available, tracked, allLocations }) =>
          variantId === undefined
            ? []
            : [
                {
                  variantId,
                  available: available !== false,
                  places:
                    tracked === false
                      ? []
                      : (allLocations?.locations ?? []).map((place) => ({
                          id: place.locationId ?? '',
                          name: place.name ?? '',
                          isDefault: place.isDefault === true,
                          quantity: Math.max(place.availableQuantity ?? 0, 0),
                        })),
                },
              ]
        );
      },
      categories: () =>
        client.request<CategoryRow[] | null>({
          method: 'GET',
          path: '/catalog/v1/categories',
          query: { locale: locale.active },
        }),
      async categoryOf(handle) {
        const product = await client.request<{ primaryCategoryId?: string; categoryId?: string }>({
          method: 'GET',
          path: `/catalog/v1/products/${encodeURIComponent(handle)}`,
        });
        return product.primaryCategoryId ?? product.categoryId ?? null;
      },
    });
    nuxtApp.vueApp.provide(SHOP_READS_KEY, reads);
  },
});
