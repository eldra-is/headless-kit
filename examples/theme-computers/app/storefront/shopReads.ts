import { shallowRef, type InjectionKey, type Ref } from 'vue';
import type { ThemeLink } from '../composables/useThemeLinks';
import {
  ancestorsOf,
  buildCategoryIndex,
  pathOf,
  type CategoryIndex,
  type CategoryRow,
} from './categories';

/** How many of one version of a product a place has. */
export interface PlaceStock {
  id: string;
  name: string;
  quantity: number;
  /** The place an order from the site is sent from. */
  isDefault: boolean;
}
/** What a place says of how many it has. */
export const stockWord = (quantity: number): MessageKey =>
  quantity === 0 ? 'product.soldOut' : quantity === 1 ? 'stock.last' : 'stock.in';

export interface VariantStock {
  variantId: string;
  /** Whether a shopper can buy it now. */
  available: boolean;
  /** Empty when the shop does not count this version. */
  places: PlaceStock[];
}
export interface FoundCategory {
  path: string;
  title: string;
}

/** One category of the header's menu, for a page with nothing on it to show the way on. */
export interface ShopCategory {
  link: ThemeLink;
  picture: string | undefined;
}

/** What this theme reads of the shop beside `useStorefront()`. Each answer is empty when it cannot be read. */
export interface ShopReads {
  stock(variantIds: readonly string[]): Promise<VariantStock[]>;
  /** The categories whose name has the word. */
  categories(word: string): Promise<FoundCategory[]>;
  /** The top category a product belongs under. */
  department(handle: string): Promise<FoundCategory | null>;
  /** What the menu of the header holds: the header fills it in. */
  menu: Ref<readonly ShopCategory[]>;
}
export const SHOP_READS_KEY: InjectionKey<ShopReads> = Symbol.for('computers.shop-reads');

/** What the reads are made of: the platform in the site, the demo shop in the stories. */
export interface ShopSources {
  stock(variantIds: readonly string[]): Promise<VariantStock[]>;
  categories(): Promise<readonly CategoryRow[] | null>;
  categoryOf(handle: string): Promise<string | null>;
}

const folded = (text: string): string =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();

export function createShopReads(sources: ShopSources): ShopReads {
  let index: Promise<CategoryIndex> | undefined;
  const categoriesOnce = (): Promise<CategoryIndex> =>
    (index ??= sources.categories().then(buildCategoryIndex));
  const placed = (all: CategoryIndex, id: string): FoundCategory[] => {
    const path = pathOf(all, id);
    const title = all.byId.get(id)?.title;
    return path === null || title === undefined ? [] : [{ path, title }];
  };

  return {
    menu: shallowRef([]),
    stock: (variantIds) =>
      variantIds.length === 0 ? Promise.resolve([]) : sources.stock(variantIds).catch(() => []),
    async categories(word) {
      const wanted = folded(word);
      if (wanted === '') return [];
      try {
        const all = await categoriesOnce();
        return [...all.byId.values()]
          .filter(({ title }) => folded(title).includes(wanted))
          .flatMap(({ id }) => placed(all, id));
      } catch {
        index = undefined;
        return [];
      }
    },
    async department(handle) {
      try {
        const [all, id] = await Promise.all([categoriesOnce(), sources.categoryOf(handle)]);
        if (id === null) return null;
        return placed(all, ancestorsOf(all, id)[0]?.id ?? id)[0] ?? null;
      } catch {
        index = undefined;
        return null;
      }
    },
  };
}
