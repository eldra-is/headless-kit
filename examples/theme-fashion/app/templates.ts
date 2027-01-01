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

const text = (english: string, icelandic: string) => ({ 'en-US': english, 'is-IS': icelandic });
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
    { fixture: 'vetur' },
    { fixture: 'verslun', required: 'shop-info' },
    { fixture: 'cart', required: 'cart' },
    { fixture: 'search', required: 'search' },
    { fixture: 'wishlist', required: 'wishlist' },
    { fixture: 'help' },
    { fixture: 'terms' },
    { fixture: 'sign-in', required: 'account-sign-in' },
    { fixture: 'account', required: 'account-profile', audience: SIGNED_IN },
    { fixture: 'account-orders', required: 'account-orders', audience: SIGNED_IN },
    { fixture: 'account-order', required: 'account-order', audience: SIGNED_IN },
    { fixture: 'account-addresses', required: 'account-addresses', audience: SIGNED_IN },
    { fixture: 'account-data', required: 'account-data', audience: SIGNED_IN },
  ],
  // A sample page names a product or a collection; a template shows the one of its own address.
  catalogShape: {
    'product-detail': { strip: ['productHandle'] },
    'product-carousel': { strip: ['collection'] },
    'collection-header': { strip: ['collection'] },
    'collection-grid': { strip: ['collection'] },
  },
  homeData: {
    'home-hero': { heading: text('The new line', 'Nýja línan'), buttons: tiles('/products') },
    'home-departments': { tiles: tiles('/products', '/vetur') },
    'home-accessories': { heading: '', tiles: tiles('/products', '/wishlist', '/help') },
  },
});

/** The sample pages show the demo shop's own collections, address and words, which a new site does not have. */
const NEW_SITE_DATA: Readonly<Record<string, Record<string, unknown>>> = {
  'product-carousel': NO_COLLECTION,
  outfit: { heading: text('The whole outfit', 'Allt dressið'), items: [] },
  'shop-banner': { address: '', hours: [] },
  'collection-grid': { tile: undefined },
  'product-detail': {
    delivery: undefined,
    sizeGuideColumns: [],
    sizeGuideRows: [],
    sizeGuideText: undefined,
  },
  statement: {
    text: text(
      'One sentence about the clothes of this season.',
      'Ein setning um föt þessarar árstíðar.'
    ),
  },
  lookbook: {
    rows: [{ layout: 'large-left' }, { layout: 'one-wide' }, { layout: 'large-right' }],
  },
  buttons: { buttons: tiles('/products') },
  'shop-info': {
    address: '',
    mapLink: '',
    hours: [
      { days: text('Weekdays', 'Virka daga'), time: text('11:00 - 18:00', '11:00 - 18:00') },
      { days: text('Saturdays', 'Laugardaga'), time: text('11:00 - 16:00', '11:00 - 16:00') },
      { days: text('Sundays', 'Sunnudaga') },
    ],
    phone: '',
    email: '',
  },
};
/** What a page says before the merchant has written it. The name of the page is the theme's own. */
const NEW_SITE_PAGES: Readonly<Record<string, Record<string, Record<string, unknown>>>> = {
  vetur: { hero: { heading: '' } },
  verslun: { hero: { heading: '' } },
  help: { 'page-title': { heading: '' }, 'rich-text': { heading: '', body: undefined } },
  terms: { 'page-title': { heading: '' }, 'rich-text': { heading: '', body: undefined } },
};
/** A block as a new site has it. An empty field is left out of a seed altogether. */
function asNew<T extends object>(block: T, page = ''): T {
  if (!('apiId' in block && 'data' in block)) return block;
  const apiId = String(block.apiId);
  const data = {
    ...(block.data as object),
    ...NEW_SITE_DATA[apiId],
    ...NEW_SITE_PAGES[page]?.[apiId],
  };
  return {
    ...block,
    data: Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined)),
  };
}
export const starterTemplates: typeof seeds.templates = () =>
  seeds.templates().map((seed) => ({ ...seed, blocks: seed.blocks.map((block) => asNew(block)) }));
export const starterPages: typeof seeds.pages = () =>
  seeds.pages().map((seed) => ({
    ...seed,
    blocks: seed.blocks.map((block) => asNew(block, seed.page.slug)),
  }));

const NEW_SITE_HEADER = {
  menuItems: tiles('/products', '/vetur', '/verslun'),
  menuLinks: links('/wishlist', '/account', '/verslun'),
  searchLinks: [],
};
const NEW_SITE_FOOTER = {
  columns: [
    { links: links('/products', '/vetur', '/wishlist') },
    { links: links('/help#staerdir', '/help#afhending', '/help#skil') },
    { links: links('/verslun') },
  ],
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
