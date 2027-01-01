import type { DeclaredSeed } from '@eldrajs/vite-plugin-theme';
// With its extension: `templates/northwind/demo-content.mjs` loads this file in Node itself.
import { themeSeeds, type CatalogSeedShape, type SeedDeclaration } from './seeds.ts';

/**
 * The default pages and route templates this theme seeds a site with on its
 * first deploy, built from the sample pages in `pages/*.page.json` so there is
 * exactly one copy of the starter's product, collection, category, home, cart,
 * wishlist and search page — the one Storybook renders
 * (`stories/pages/*.stories.ts`), the one `test/pages/*.spec.ts` exercises, and
 * the one a merchant lands in the page builder with.
 *
 * Read at config time only: `nuxt.config.ts` passes the result to
 * `eldra.templates` / `eldra.templateRoles`, which
 * `@eldrajs/vite-plugin-theme` validates and writes into
 * `.eldra/manifest.json`; Core seeds from that on deploy. Nothing here ships
 * in the browser bundle: only `nuxt.config.ts` and the starter's own tests
 * import this module. How a sample page becomes a seed is `app/seeds.ts`, the
 * same for every theme; what this theme seeds is here.
 *
 * Three shapes leave this file:
 *
 * - `starterTemplates()` — one seed per template. Its `blocks` are the
 *   fixture's blocks **minus** the ones about things a new site does not have
 *   (`SEED_DROPPED_BLOCKS`) and minus `navigation` and `footer`: those two travel
 *   separately as roles (below) and the scanner's `header`/`footer` switches
 *   (default true) place them around every seed, so Core resolves them to the
 *   site's own reusable components rather than seeding a second copy per page.
 *   A catalog seed also drops everything that names the fixture's own product or
 *   collection (`CATALOG_SEED_SHAPE`, `CATALOG_SEED_DROPPED_ITEMS`), binding the
 *   fields the routed object carries itself, so each page renders the object its
 *   route resolved.
 * - `starterPages()` — one **page** seed per fixture that declares
 *   `page: { slug }` rather than backing a route template: `/cart`,
 *   `/wishlist` and `/search`, which used to be code routes under `app/pages/`
 *   and are now documents a merchant composes. Their blocks are the fixture's
 *   minus the same two roles, and the one block the page exists for carries
 *   `required: true`, so Core creates its layout node locked and an author can
 *   reorder it and edit its copy but never delete it.
 * - `starterTemplateRoles()` — the `navigation` and `footer` block data behind
 *   those roles, taken from the home page fixture (every fixture carries the
 *   same header and footer).
 *
 * `starterSeeds()` is the two seed halves in one list, which is what
 * `eldra.templates` takes (`nuxt.config.ts` and `.storybook/main.ts` both pass
 * it, so the `.eldra/manifest.json` the two builds write is the same file).
 *
 * Both run their block data through `stripSeedMedia`, because a seed is the
 * write Core makes on deploy and the CMS only accepts `{ assetId: <uuid> }`
 * for a media field — exactly the rule `mock.json` obeys. The sample pages
 * carry demo imagery (`{ assetId: "demo-hero", url, altText, … }`) for
 * Storybook and the page specs, and that cannot be seeded.
 */

/**
 * How a **catalog** seed differs from the sample page it is built from, per
 * block.
 *
 * A sample page names one product and one collection — that is what makes it a
 * realistic page — and a route template must name none: it renders whatever
 * object its `:slug` resolved to. Every field below either says which object to
 * show (a product handle, a collection reference), or repeats the fixture's own
 * copy for it (a title, a description, a trail, a link into its category), so a
 * seed drops it and, where the routed object carries the same thing, binds the
 * field to it instead:
 *
 * - `strip` — dropped outright, as is a link to a page a new site does not have
 *   (`product-detail`'s `sizeGuideHref`). The commerce blocks read the route when their
 *   own field is empty (`storefront.route.productHandle` /
 *   `collectionHandle`, the "field wins, route is the fallback" contract each
 *   block's own `helpText` describes), and the editorial fields fall back to the
 *   storefront object the same way.
 * - `emptyLists` — emptied rather than dropped, for a list whose items are the
 *   fixture's own levels or links and where an empty list is a shape the block
 *   already renders (`breadcrumbs`' `trail`, which still shows the Home crumb
 *   from `showHome`; `collection-header`'s `subcollections`).
 * - `templates` — the text templates the seed's layout node carries, so the
 *   block shows the routed object's own value (`{{ title }}` resolves against
 *   the catalog projection `@eldrajs/theme-nuxt` binds a catalog route to).
 *
 * `product-carousel` appears here for the **product** seed only — its `related`
 * variant reads the route — while the home seed keeps its `sourceCollection`,
 * because `/` has no route context to fall back to and the carousel has no route
 * fallback at all. That seed names the collection by slug
 * (`{ "_type": "collection", "slug": "the-winter-edit" }`), the only form a
 * theme can ship: Core resolves it against the organisation's own catalog on
 * deploy, and leaves the field empty when nothing matches.
 *
 * Two fields are stripped without a binding on purpose. `collection-header`'s
 * `description` is rich text and a text template renders a string, so there is
 * nothing to bind it to; the block already falls back to the collection's own
 * description, which is the same value. `product-carousel`'s `viewAllHref`
 * points at the fixture product's category, and no projection path holds the
 * routed product's category URL.
 *
 * The **category** seed needs no shape of its own: it reuses the same three
 * entries (`breadcrumbs`, `collection-header`, `collection-grid`), and every one
 * of them says the same thing about a category as about a collection — drop the
 * fixture's own object and bind the routed one's `{{ title }}`. The category's
 * own ancestors, children and products are read from the route rather than
 * bound, so there is nothing more for a seed to say.
 */
const CATALOG_SEED_SHAPE: Readonly<Record<string, CatalogSeedShape>> = {
  breadcrumbs: {
    strip: ['currentTitle'],
    emptyLists: ['trail'],
    templates: { currentTitle: '{{ title }}' },
  },
  'product-detail': { strip: ['productHandle', 'sizeGuideHref'] },
  'product-carousel': { strip: ['viewAllHref'] },
  'collection-header': {
    strip: ['collection', 'title', 'description'],
    emptyLists: ['trail', 'subcollections'],
    templates: { title: '{{ title }}' },
  },
  'collection-grid': { strip: ['collection'] },
};

/**
 * List items a catalog seed drops, named by the item field a reader recognises
 * them by. One case today: `product-detail`'s "Details" tab is the fixture
 * product's own description ("extra-fine Merino…, 17.5 micron, model is 180 cm")
 * — copy about one product, in a tab every product would show. The block has no
 * other place for a product description, so the seeded template keeps only the
 * store-wide tabs (Shipping, Returns). Binding `tabs.0.body` to the routed
 * product's `description` was the alternative and was not taken: a binding into
 * a list index fails the whole layout render once an editor reorders or removes
 * that tab, which is not a failure mode to seed a merchant's product page with.
 */
const CATALOG_SEED_DROPPED_ITEMS: Readonly<
  Record<string, { list: string; itemField: string; values: readonly string[] }>
> = {
  'product-detail': { list: 'tabs', itemField: 'label', values: ['Details'] },
};

/**
 * Blocks a sample page shows and its seed leaves out, by the fixture block's `id`: each is about
 * categories, collections, articles, pages or a product a new site does not have, so every link in
 * it would lead to "Page not found". A merchant adds the block once there is something to show.
 * `test/seedLinks.spec.ts` follows every link the seeds carry.
 */
const SEED_DROPPED_BLOCKS: ReadonlySet<string> = new Set([
  'home-categories',
  'home-split-content',
  'home-article-list',
  'collection-cta',
]);

/**
 * What a home seed's blocks say instead of the sample page's own words, by the fixture block's
 * `id`: the same block, leading only to pages the theme seeds. The carousel keeps its collection,
 * which Core leaves empty where the shop has none by that slug, and an empty carousel draws nothing.
 */
const HOME_SEED_DATA: Readonly<Record<string, Readonly<Record<string, unknown>>>> = {
  'home-hero': {
    primaryCtaLabel: 'Shop all products',
    primaryCtaHref: '/products',
    secondaryCtaLabel: 'Search the shop',
    secondaryCtaHref: '/search',
  },
  'home-product-carousel': { filters: [] },
  'home-newsletter': {
    consent: {
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Unsubscribe at any time.' }] },
      ],
    },
  },
};

/**
 * Title is the *template's* name in Studio's template list, not the sample
 * page's own title — `pages/collection.page.json` is titled "The winter edit",
 * which names one collection rather than the template every collection renders
 * through.
 */
const SEEDS: SeedDeclaration['templates'] = [
  {
    fixture: 'product',
    routePattern: '/products/:slug',
    schemaApiId: 'catalog:product',
    title: 'Product',
  },
  {
    fixture: 'collection',
    routePattern: '/collections/:slug',
    schemaApiId: 'catalog:collection',
    title: 'Collection',
  },
  // A category is addressed by its **canonical path** — the slugs of its ancestors, root first,
  // then its own — so its pattern's trailing parameter is the catch-all `:path*` rather than
  // `:slug`, and the route resolves `/categories/billinn/bilstolar` and nothing else for it
  // (canonical only, no redirects).
  {
    fixture: 'category',
    routePattern: '/categories/:path*',
    schemaApiId: 'catalog:category',
    title: 'Category',
  },
  { fixture: 'home', routePattern: '/', schemaApiId: 'home', title: 'Home' },
];

/**
 * The fixtures that seed a **page** rather than a route template, and — for
 * each — the one block the page exists for, whose node Core creates locked.
 *
 * Naming the block rather than reading a flag out of the fixture keeps the
 * fixture a plain page document: `pages/cart.page.json` is the same shape a CMS
 * page has, and "this one cannot be deleted" is a fact about the seed, not
 * about the page a merchant ends up editing.
 */
const SIGNED_IN = { audience: 'SIGNED_IN' } as const;

const PAGE_SEEDS: SeedDeclaration['pages'] = [
  { fixture: 'cart', required: 'cart' },
  { fixture: 'wishlist', required: 'wishlist' },
  { fixture: 'search', required: 'search' },
  // `/products` — the catalogue. A **page**, not a route template, which is also what keeps it from
  // colliding with the product template's `/products/:slug`: `resolveRoute` matches an exact static
  // page before it tries any pattern (`@eldrajs/theme-core`'s `dynamicRoute.ts`), so the two coexist
  // and the page wins its own path. Its grid is the required block: a catalogue page without the
  // catalogue is not a page a merchant should be able to empty by accident.
  { fixture: 'products', required: 'collection-grid' },
  // My account (docs/my-account.md): sign in and the four account pages, plus one order. There is
  // no register page: a first sign-in with an emailed code creates a personal account.
  // Core page slugs are one path segment, so the account's own pages are `account-…` rather than
  // `/account/orders`, and an order is `/account-order?id=…` (one prerendered file for every order).
  // The account pages are for signed-in visitors (docs/theme-reference.md, "Pages only some
  // visitors may see"): the site router sends a signed-out visitor straight to the shop's sign-in
  // and back, so the header's Account button needs no sign-in page in between. `/sign-in` stays
  // for everyone.
  { fixture: 'sign-in', required: 'account-sign-in' },
  { fixture: 'account', required: 'account-profile', audience: SIGNED_IN },
  { fixture: 'account-orders', required: 'account-orders', audience: SIGNED_IN },
  { fixture: 'account-order', required: 'account-order', audience: SIGNED_IN },
  { fixture: 'account-addresses', required: 'account-addresses', audience: SIGNED_IN },
  { fixture: 'account-data', required: 'account-data', audience: SIGNED_IN },
];

const seeds = themeSeeds({
  templates: SEEDS,
  pages: PAGE_SEEDS,
  catalogShape: CATALOG_SEED_SHAPE,
  catalogDroppedItems: CATALOG_SEED_DROPPED_ITEMS,
  droppedBlocks: SEED_DROPPED_BLOCKS,
  homeData: HOME_SEED_DATA,
});

export const starterTemplates = seeds.templates;
export const starterPages = seeds.pages;
export const starterTemplateRoles = seeds.roles;

/** Every seed `eldra.templates` carries: the route templates, then the pages. */
export function starterSeeds(): DeclaredSeed[] {
  return [...starterTemplates(), ...starterPages()];
}
