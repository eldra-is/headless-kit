import { DEMO_CATEGORIES, placesOf, PRODUCT_DEFS } from './demoData';
import { createShopReads, type ShopReads } from './shopReads';

/** The stock and the categories of the demo shop, for stories and tests. */
export const createDemoShopReads = (): ShopReads =>
  createShopReads({
    stock: (variantIds) =>
      Promise.resolve(
        variantIds.map((variantId) => {
          const places = placesOf(variantId);
          return { variantId, places, available: places[0]!.quantity > 0 };
        })
      ),
    categories: () => Promise.resolve(DEMO_CATEGORIES),
    categoryOf: (handle) =>
      Promise.resolve(PRODUCT_DEFS.find((def) => def.handle === handle)?.category ?? null),
  });
