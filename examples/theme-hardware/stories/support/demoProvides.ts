import type { StoreAmounts } from '@eldrajs/sdk/tokens';
import type { StoryContext } from '@storybook/vue3-vite';
import {
  createDemoStorefront,
  DEMO_CART_LINES,
  DEMO_STORE_AMOUNTS,
  type DemoStorefrontOptions,
} from '../../app/storefront/demo';
import { DEMO_STORE } from '../../app/storefront/demoData';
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
  options: DemoStorefrontOptions & { storeAmounts?: StoreAmounts | null } = {}
): DemoProvides {
  const { storeAmounts = DEMO_STORE_AMOUNTS, ...demo } = options;
  const storefront = createDemoStorefront(demo);
  return {
    provide: { [STORE_AMOUNTS_KEY]: storeAmounts, [STOREFRONT_KEY]: storefront },
    currency: storefront.commerce?.currency,
  };
}

const CART_STORY_TITLE = 'Blocks/cart';
const ACCOUNT_ORDER_STORY_TITLES = ['Blocks/account-order', 'Pages/Account order'];
// A signed-in visitor sees only a link on these, so their stories (and the builder's preview tile)
// show the sign-in a visitor who is signed out gets.
const SIGNED_OUT_STORY_TITLES = ['Blocks/account-sign-in', 'Pages/Sign in'];

/**
 * The category sample page's own story, and the one place the demo route is a **category** page.
 *
 * Scoped by title for the same reason the cart seed is: a route that resolves a category is not
 * inert anywhere near a commerce block — `breadcrumbs` would append the category's ancestors to
 * every one of its own stories, and `collection-grid`/`collection-header` would read it the moment
 * an author's scope said so. The path is the demo tree's own nested one (`Homeware › Ceramics`), so
 * the page shows a real trail and a real strip of sibling categories.
 */
const CATEGORY_PAGE_STORY_TITLE = 'Pages/Category';

/**
 * The generated `scope: "category"` story of any block that declares that option — the story id is
 * the kebab-cased export name, which `scripts/generate-stories.mjs` takes from the option itself
 * (`collection-grid`'s and `collection-header`'s `ScopeCategory`). Without the route those two
 * stories would draw nothing at all: both blocks read the page's category and neither has anything
 * to fall back to.
 */
const CATEGORY_SCOPE_STORY_SUFFIX = '--scope-category';

/** What a story says of itself: its name, and in `parameters` the page or the template it shows. */
type Story = Pick<StoryContext, 'title' | 'id'> & Partial<Pick<StoryContext, 'parameters'>>;

/** The address of a page's story; a block on its own is at no page in particular. */
function pathOf({ parameters }: Story): string | undefined {
  if (parameters?.template === 'category') return categoryHref(DEMO_STORE.categoryPath);
  if (parameters?.template === 'collection') return `/collections/${DEMO_STORE.collectionHandle}`;
  if (parameters?.template === 'product') return `/products/${DEMO_STORE.productHandle}`;
  return parameters?.path;
}

/**
 * What one story provides: the Northwind demo storefront (`app/storefront/demo.ts`) under `STOREFRONT_KEY` —
 * the same wiring `app/plugins/eldra-storefront.ts` does on a real page — so a commerce block
 * story (and the Playwright preview screenshot taken from it) renders real-looking catalogue,
 * cart and order data with no gateway, exactly like `test/support/mountBlock.ts` does for specs.
 *
 * `query: 'linen'` seeds `route.query` with the design spec's own example search (spec
 * `02-blocks.md` "Search results page" → "Default content"), so the `search` block's own
 * `results-page` story renders its heading as "Results for “linen”" rather than an empty pair of
 * quotes — the only block that reads `route.query` today, so this is inert for every other one.
 *
 * The cart seed is **not** inert, so unlike the query it is scoped to one block's stories: a cart
 * with items changes the header's bag badge and its accessible name (`blocks/navigation/Block.vue`
 * renders the badge under `v-if="cartCount > 0"`), which would quietly change every other block's
 * story and screenshot. `CART_STORY_TITLE` is the title `scripts/generate-stories.mjs` gives the
 * cart block's generated file, and Storybook hands every decorator the story's own context
 * (`storyContext` — its `story` is that context), so the seed applies there and
 * nowhere else.
 */
export function storyProvides(story: Story): DemoProvides {
  // The demo cart starts empty (a real shopper's first visit), which would leave the `cart`
  // block's own stories showing only its empty state — and its `drawer` story showing nothing at
  // all, since a closed `<dialog>` draws nothing. Seeding the spec's own cart content and opening
  // the drawer is what makes both stories (and the screenshots taken from them) show the real
  // thing; every other story keeps the empty cart it had before, badge and all. The demo search
  // query is global by contrast — see the comment above.
  const isCartStory = story.title === CART_STORY_TITLE;
  const isCategoryPageStory =
    story.title === CATEGORY_PAGE_STORY_TITLE || story.id.endsWith(CATEGORY_SCOPE_STORY_SUFFIX);
  const demo = demoProvides({
    path: pathOf(story),
    query: DEMO_STORE.searchQuery,
    account: SIGNED_OUT_STORY_TITLES.includes(story.title) ? 'signed-out' : undefined,
    // An order page reads its order from `?id=`; Storybook has no query, so the demo names one.
    filters: ACCOUNT_ORDER_STORY_TITLES.includes(story.title) ? { id: ['order-10482'] } : undefined,
    cartLines: isCartStory ? DEMO_CART_LINES : undefined,
    categoryPath: isCategoryPageStory ? DEMO_STORE.categoryPath : undefined,
  });
  if (isCartStory) (demo.provide[STOREFRONT_KEY] as StorefrontSource).cart.drawerOpen.value = true;
  return demo;
}
