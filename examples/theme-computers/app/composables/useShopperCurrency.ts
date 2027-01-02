import { inject } from 'vue';
import { STOREFRONT_KEY } from '../storefront/types';

/**
 * The currency the visitor shops in and the ones the store offers, or `null` outside a storefront. A
 * theme without a shop has its own version of this file, which is always `null`.
 */
export const useShopperCurrency = () => inject(STOREFRONT_KEY, null)?.currency ?? null;
