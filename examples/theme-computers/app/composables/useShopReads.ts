import { inject, shallowRef } from 'vue';
import { SHOP_READS_KEY, type ShopReads } from '../storefront/shopReads';

const nothing = (): ShopReads => ({
  menu: shallowRef([]),
  stock: () => Promise.resolve([]),
  categories: () => Promise.resolve([]),
  department: () => Promise.resolve(null),
});
export const useShopReads = (): ShopReads => inject(SHOP_READS_KEY, nothing, true);
