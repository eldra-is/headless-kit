import { inject, shallowRef, type InjectionKey, type Ref } from 'vue';
import type { ThemeLink } from './useThemeLinks';

/** One category of the header's menu, for a page with nothing on it to show the way on. */
export interface ShopCategory {
  link: ThemeLink;
  picture: string | undefined;
}
/** What the menu of the header holds: the header fills it in. */
export type ShopMenu = Ref<readonly ShopCategory[]>;
export const SHOP_MENU_KEY: InjectionKey<ShopMenu> = Symbol.for('computers.shop-menu');

export const useShopMenu = (): ShopMenu =>
  inject(SHOP_MENU_KEY, () => shallowRef<readonly ShopCategory[]>([]), true);
