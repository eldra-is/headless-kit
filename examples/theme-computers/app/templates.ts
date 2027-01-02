import type { DeclaredSeed } from '@eldrajs/vite-plugin-theme';
// With its extension: a template's `demo-content.mjs` loads this file in Node itself.
import { themeSeeds } from './seeds.ts';

/**
 * What a new site on this theme starts with, made from the sample pages in `pages/`: the route
 * templates, and the pages with the block each is for, which an author cannot delete. How a sample page
 * becomes a seed is `app/seeds.ts`. Read when the theme is built, never in a browser.
 */
const SIGNED_IN = { audience: 'SIGNED_IN' } as const;
/** A link to one of the theme's own pages is named in the visitor's language. */
const links = (...urls: string[]) => urls.map((url) => ({ kind: 'url', url }));
const tiles = (...urls: string[]) => links(...urls).map((link) => ({ link }));

/** A row of products is left out of the site until it has a collection, and says so in Studio. */
const NO_COLLECTION = { heading: '', linkLabel: '', collection: undefined };

const seeds = themeSeeds({
  templates: [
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
    {
      fixture: 'category',
      routePattern: '/categories/:path*',
      schemaApiId: 'catalog:category',
      title: 'Category',
    },
    { fixture: 'home', routePattern: '/', schemaApiId: 'home', title: 'Front page' },
  ],
  pages: [
    { fixture: 'products', required: 'collection-grid' },
    { fixture: 'compare', required: 'compare' },
    { fixture: 'search', required: 'search' },
    { fixture: 'cart', required: 'cart' },
    { fixture: 'shops', required: 'shop-hours' },
    { fixture: 'help', required: 'rich-text' },
    { fixture: 'terms', required: 'rich-text' },
    { fixture: 'privacy', required: 'rich-text' },
    { fixture: 'wishlist', required: 'wishlist' },
    { fixture: 'sign-in', required: 'account-sign-in' },
    { fixture: 'account', required: 'account-profile', audience: SIGNED_IN },
    { fixture: 'account-orders', required: 'account-orders', audience: SIGNED_IN },
    { fixture: 'account-order', required: 'account-order', audience: SIGNED_IN },
    { fixture: 'account-addresses', required: 'account-addresses', audience: SIGNED_IN },
    { fixture: 'account-data', required: 'account-data', audience: SIGNED_IN },
  ],
  // A sample page names a product or a collection; a template shows the one of its own address.
  catalogShape: {
    breadcrumbs: { strip: ['currentTitle'], templates: { currentTitle: '{{ title }}' } },
    'product-detail': { strip: ['productHandle'] },
    'product-specs': { strip: ['productHandle'] },
    'product-carousel': { strip: ['collection'] },
    'collection-header': { strip: ['collection'] },
    'collection-grid': { strip: ['collection'] },
  },
  homeData: {
    // The heading is the block's own words, which every language has.
    'home-hero': {
      heading: '',
      text: '',
      buttons: tiles('/products', '/compare'),
      picture: undefined,
      sides: tiles('/shops', '/help'),
    },
    'home-category-tiles': {
      items: tiles('/products', '/compare', '/wishlist', '/shops', '/help', '/sign-in'),
    },
    'home-picture-tiles': { items: tiles('/products', '/shops', '/help') },
  },
});

/** The sample pages show the demo shop's own shops, collections and texts, which a new site does not have:
 *  its shops and their opening hours are left out of the site until the merchant has written them. */
const NEW_SITE_DATA: Readonly<Record<string, Record<string, unknown>>> = {
  'shop-hours': { shops: [] },
  'page-top': { heading: '', pictures: [] },
  'product-carousel': NO_COLLECTION,
  'rich-text': { body: undefined, askLink: links('/shops')[0] },
};
/** A block as a new site has it. An empty field is left out of a seed altogether. */
function asNew<T extends object>(block: T): T {
  if (!('apiId' in block && 'data' in block)) return block;
  const data = { ...(block.data as object), ...NEW_SITE_DATA[String(block.apiId)] };
  return {
    ...block,
    data: Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined)),
  };
}
export const starterTemplates: typeof seeds.templates = () =>
  seeds.templates().map((seed) => ({ ...seed, blocks: seed.blocks.map(asNew) }));
export const starterPages: typeof seeds.pages = () =>
  seeds.pages().map((seed) => ({ ...seed, blocks: seed.blocks.map(asNew) }));

const NAME = { 'en-US': 'Your shop', 'is-IS': 'Verslunin þín' };
const NEW_SITE_HEADER = {
  brandText: NAME,
  menuItems: [],
  menuLinks: links('/products', '/shops', '/help'),
};
const NEW_SITE_FOOTER = {
  brandText: NAME,
  columns: [
    { links: links('/products', '/wishlist', '/account-orders') },
    { links: links('/help#delivery', '/help#returns', '/help#warranty') },
    { links: links('/shops') },
  ],
  note: '',
};
export const starterTemplateRoles: typeof seeds.roles = () => {
  const { header, footer } = seeds.roles();
  return {
    header: { ...header!, data: { ...header!.data, ...NEW_SITE_HEADER } },
    footer: { ...footer!, data: { ...footer!.data, ...NEW_SITE_FOOTER } },
  };
};

/** Every seed `eldra.templates` carries: the route templates, then the pages. */
export function starterSeeds(): DeclaredSeed[] {
  return [...starterTemplates(), ...starterPages()];
}
