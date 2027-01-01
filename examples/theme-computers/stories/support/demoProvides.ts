import type { StoreAmounts } from '@eldrajs/sdk/tokens';
import type { StoryContext } from '@storybook/vue3-vite';
import { shallowRef } from 'vue';
import {
  createDemoStorefront,
  DEMO_CART_LINES,
  DEMO_STORE_AMOUNTS,
  PRODUCTS,
  type DemoStorefrontOptions,
} from '../../app/storefront/demo';
import { DEMO_STORE } from '../../app/storefront/demoData';
import { SHOP_MENU_KEY } from '../../app/composables/useShopMenu';
import { COMPARED_KEY } from '../../app/composables/useCompare';
import { STORE_AMOUNTS_KEY } from '../../app/composables/usePriceTokens';
import {
  STOREFRONT_KEY,
  type StorefrontCommerce,
  type StorefrontSource,
} from '../../app/storefront/types';
import { categoryHref } from '../../app/utils/links';

/**
 * What a page provides its blocks beside the theme context, as demo data: the storefront, its currency
 * and its own amounts. Storybook (`.storybook/eldra.ts`) and the tests (`test/support/mountBlock.ts`)
 * both take it from here. A theme without a shop has its own version of this file.
 */
export interface DemoProvides {
  provide: Record<symbol, unknown>;
  /** The store's currency, for `@eldrajs/ui`. */
  currency: string | undefined;
}

export type DemoCommerce = StorefrontCommerce;
/** What a spec may put in place of the demo storefront, and the key blocks find it under. */
export type DemoSource = StorefrontSource;
export const DEMO_SOURCE_KEY = STOREFRONT_KEY;

export function demoProvides(
  options: DemoStorefrontOptions & {
    storeAmounts?: StoreAmounts | null;
  } = {}
): DemoProvides {
  const { storeAmounts = DEMO_STORE_AMOUNTS, ...demo } = options;
  const storefront = createDemoStorefront({ categoryPath: DEMO_STORE.categoryPath, ...demo });
  return {
    provide: {
      [STORE_AMOUNTS_KEY]: storeAmounts,
      [STOREFRONT_KEY]: storefront,
      [SHOP_MENU_KEY]: shallowRef([]),
    },
    currency: storefront.commerce?.currency,
  };
}

const CART_STORIES = ['Blocks/cart', 'Pages/Cart'];
const COMPARE_STORIES = ['Blocks/compare', 'Blocks/compare-bar', 'Pages/Compare'];
const ACCOUNT_ORDER_STORIES = ['Blocks/account-order', 'Pages/Account order'];
// A signed-in visitor sees only a link on these, so their stories (and the builder's preview tile)
// show the sign-in a visitor who is signed out gets.
const SIGNED_OUT_STORIES = ['Blocks/account-sign-in', 'Pages/Sign in'];
/** What a story says of itself: its name, and in `parameters` the page or the template it shows. */
type Story = Pick<StoryContext, 'title' | 'id'> & Partial<Pick<StoryContext, 'parameters'>>;

/** The address of a page's story; a block on its own is at no page in particular. */
function pathOf({ parameters }: Story): string | undefined {
  if (parameters?.template === 'category') return categoryHref(DEMO_STORE.categoryPath);
  if (parameters?.template === 'collection') return `/collections/${DEMO_STORE.collectionHandle}`;
  if (parameters?.template === 'product') return `/products/${DEMO_STORE.productHandle}`;
  return parameters?.path;
}

/** What a visitor has ticked is kept in the browser, and only the bar's own story begins with any. */
function tick(handles: readonly string[]): void {
  const products = PRODUCTS.filter(({ handle }) => handles.includes(handle));
  localStorage.setItem(
    COMPARED_KEY,
    JSON.stringify(
      products.map(({ handle, title, featuredImage }) => ({
        handle,
        title,
        image: featuredImage?.src,
      }))
    )
  );
}

/** What one story provides: the demo shop, at the address and with the cart that the story is about. */
export function storyProvides(story: Story): DemoProvides {
  tick(story.title === 'Blocks/compare-bar' ? DEMO_STORE.compared : []);
  const demo = demoProvides({
    path: pathOf(story),
    query: DEMO_STORE.searchQuery,
    account: SIGNED_OUT_STORIES.includes(story.title) ? 'signed-out' : undefined,
    filters: ACCOUNT_ORDER_STORIES.includes(story.title)
      ? { id: ['order-10482'] }
      : COMPARE_STORIES.includes(story.title)
        ? { p: [DEMO_STORE.compared.join(',')] }
        : undefined,
    cartLines: CART_STORIES.includes(story.title) ? DEMO_CART_LINES : undefined,
  });
  const isOpenDrawer = story.id === 'blocks-cart--variant-drawer';
  if (isOpenDrawer) (demo.provide[STOREFRONT_KEY] as StorefrontSource).cart.drawerOpen.value = true;
  return demo;
}
