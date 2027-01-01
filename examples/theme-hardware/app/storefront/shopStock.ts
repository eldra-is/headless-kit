import type { InjectionKey } from 'vue';

/** How many of one variant a shop has. */
export interface ShopStock {
  name: string;
  quantity: number;
}
/** Reads what every shop has of a variant; an empty list when that cannot be told. */
export type ShopStockReader = (variantId: string) => Promise<ShopStock[]>;

export const SHOP_STOCK_KEY: InjectionKey<ShopStockReader> = Symbol.for('hardware.shop-stock');
