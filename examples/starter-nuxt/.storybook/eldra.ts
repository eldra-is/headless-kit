import type { Decorator } from '@storybook/vue3-vite';
import { provide } from 'vue';
import { createEldraClient } from '@eldrajs/theme-core';
import { flattenMessages } from '@eldrajs/theme-core/i18n';
import { provideEldra } from '@eldrajs/theme-vue';
import {
  enUS as uiEnUS,
  provideEldraUiCurrency,
  provideEldraUiLocale,
  provideEldraUiMessages,
} from '@eldrajs/ui';
import { createDemoStorefront, DEMO_CART_LINES, DEMO_STORE_AMOUNTS } from '../app/storefront/demo';
import { STORE_AMOUNTS_KEY } from '../app/composables/usePriceTokens';
import { STOREFRONT_KEY } from '../app/storefront/types';
import { storybookI18n } from './i18n';
import enUSMessages from '../i18n/en-US.json';
import isISMessages from '../i18n/is-IS.json';

/**
 * Provides the same `EldraContext` a real page gets from
 * `@eldrajs/theme-nuxt`'s runtime plugin, so a block rendered as a story
 * sees exactly what it sees in production: a client (never called —
 * stories pass `entry` data directly via args, no block here fetches), read
 * mode (`preview.active` stays `false`, its `createEldraPreviewState()`
 * default — there is no Studio bridge in Storybook), and a fixed content
 * locale. `provideEldra` builds the rest of the context
 * (`@eldrajs/theme-vue`'s own `EldraContext`) with its own safe defaults,
 * which is all a block needs: none of the 33 starter blocks read
 * `designTokens` directly, only the CSS custom properties
 * `virtual:eldra/tokens.css` sets (imported once in `preview.ts`).
 *
 * Also provides the Northwind demo storefront (`app/storefront/demo.ts`) under `STOREFRONT_KEY` —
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
 * (`storyContext` — the local `context` below is the Eldra one), so the seed applies there and
 * nowhere else.
 */
const CART_STORY_TITLE = 'Blocks/cart';
const ACCOUNT_ORDER_STORY_TITLES = ['Blocks/account-order', 'Pages/Account order'];
// A signed-in visitor sees only a link on these, so their stories (and the builder's preview tile)
// show the form a visitor who is signed out gets.
const SIGNED_OUT_STORY_TITLES = [
  'Blocks/account-sign-in',
  'Blocks/account-register',
  'Pages/Sign in',
  'Pages/Create account',
];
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
const DEMO_CATEGORY_PATH = 'home/ceramics';

export const withEldraContext: Decorator = (story, storyContext) => ({
  components: { story },
  setup() {
    const context = provideEldra({
      client: createEldraClient({
        gatewayUrl: 'https://storybook.invalid',
        orgId: 'storybook',
      }),
      // The same catalogue `storybookI18n` (`./i18n.ts`) installs — nothing in Storybook reads
      // `context.messages` directly today, but the shape should match a real page's (the merged/
      // resolved `virtual:eldra/messages`) rather than the empty fallback `provideEldra` otherwise
      // defaults to.
      messages: {
        defaultLocale: 'en-US',
        locales: {
          'en-US': flattenMessages(enUSMessages),
          'is-IS': flattenMessages(isISMessages),
        },
      },
    });
    context.preview.locale = 'en-US';
    // No story here switches language (see the module doc comment on `storybookI18n`), so
    // `storybookI18n.global.locale.value` only ever needs setting to confirm it, not to follow a
    // switch — unlike `app/plugins/eldra-i18n.ts`'s real watcher. Cast: `context.preview.locale` is
    // a plain `string | null` (`EldraContext`'s own shape), narrower than what this file actually
    // ever assigns it (the literal above).
    storybookI18n.global.locale.value = context.preview.locale as 'en-US' | 'is-IS';
    // The same wiring `app/plugins/eldra-ui-messages.ts` does on a real page:
    // `@eldrajs/ui`'s own strings and number locale follow the story's content
    // locale, and its store currency comes from the storefront rather than the
    // locale — on a real page the platform publishes it, here the demo source
    // declares it (`DEMO_COMMERCE`, US dollars, the currency every Northwind
    // amount in the fixtures is quoted in). `uiEnUS` directly: every story here renders `en-US`.
    provideEldraUiMessages(uiEnUS);
    provideEldraUiLocale(context.preview.locale);
    // The demo cart starts empty (a real shopper's first visit), which would leave the `cart`
    // block's own stories showing only its empty state — and its `drawer` story showing nothing at
    // all, since a closed `<dialog>` draws nothing. Seeding the spec's own cart content and opening
    // the drawer is what makes both stories (and the screenshots taken from them) show the real
    // thing; every other story keeps the empty cart it had before, badge and all. The demo search
    // query is global by contrast — see the comment above.
    const isCartStory = storyContext.title === CART_STORY_TITLE;
    const isCategoryPageStory =
      storyContext.title === CATEGORY_PAGE_STORY_TITLE ||
      storyContext.id.endsWith(CATEGORY_SCOPE_STORY_SUFFIX);
    // An order page reads its order from `?id=`; Storybook has no query, so the demo names one.
    const isAccountOrderStory = ACCOUNT_ORDER_STORY_TITLES.includes(storyContext.title);
    const storefront = createDemoStorefront({
      query: 'linen',
      account: SIGNED_OUT_STORY_TITLES.includes(storyContext.title) ? 'signed-out' : undefined,
      filters: isAccountOrderStory ? { id: ['order-10482'] } : undefined,
      cartLines: isCartStory ? DEMO_CART_LINES : undefined,
      categoryPath: isCategoryPageStory ? DEMO_CATEGORY_PATH : undefined,
    });
    if (isCartStory) storefront.cart.drawerOpen.value = true;
    provideEldraUiCurrency(storefront.commerce?.currency);
    provide(STORE_AMOUNTS_KEY, DEMO_STORE_AMOUNTS);
    provide(STOREFRONT_KEY, storefront);
    return {};
  },
  template: '<story />',
});
