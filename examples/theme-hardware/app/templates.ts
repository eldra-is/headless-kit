import type { DeclaredSeed } from '@eldrajs/vite-plugin-theme';
// With its extension: a template's `demo-content.mjs` loads this file in Node itself.
import { themeSeeds } from './seeds.ts';

/**
 * What a new site on this theme starts with, made from the sample pages in `pages/`: the route
 * templates, and the pages with the block each is for, which an author cannot delete. How a sample page
 * becomes a seed is `app/seeds.ts`. Read when the theme is built, never in a browser.
 */
const SIGNED_IN = { audience: 'SIGNED_IN' } as const;
const link = (url: string) => ({ kind: 'url', url });

const WEEKDAY = '08:00 - 18:00';
/** One shop without a name: its opening hours are there to be corrected. */
const NEW_SITE_SHOPS = [
  {
    hours: {
      monday: WEEKDAY,
      tuesday: WEEKDAY,
      wednesday: WEEKDAY,
      thursday: WEEKDAY,
      friday: WEEKDAY,
      saturday: '10:00 - 16:00',
      sunday: '12:00 - 16:00',
    },
  },
];

/** A new shop has no departments, no offers and no products: the front page leads to its pages instead,
 *  with the links right under the banner. */
const NEW_SITE_HOME = [
  {
    id: 'home-hero',
    data: {
      buttons: [{ link: link('/products') }, { link: link('/contact') }],
      sides: [{ link: link('/shops') }, { link: link('/delivery') }],
    },
  },
  {
    id: 'home-departments',
    data: {
      items: ['/products', '/shops', '/delivery', '/contact'].map((url) => ({ link: link(url) })),
    },
  },
  { id: 'home-campaign', data: { buttonLink: link('/shops') } },
  { id: 'home-shops', data: { variant: 'strip', items: NEW_SITE_SHOPS } },
];

const NEW_SITE_HEADER = {
  links: [link('/products'), link('/shops'), link('/contact')],
  departments: [],
  moreLinks: [],
};
const NEW_SITE_FOOTER = {
  columns: [
    ['/contact', '/delivery', '/order-status'],
    ['/sign-in', '/account-orders', '/wishlist'],
    ['/shops', '/products'],
  ].map((urls) => ({ links: urls.map(link) })),
};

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
      title: 'Department',
    },
    { fixture: 'home', routePattern: '/', schemaApiId: 'home', title: 'Front page' },
  ],
  pages: [
    { fixture: 'products', required: 'collection-grid' },
    { fixture: 'shops', required: 'shops' },
    { fixture: 'contact', required: 'page-text' },
    { fixture: 'delivery', required: 'page-text' },
    { fixture: 'terms', required: 'page-text' },
    { fixture: 'privacy', required: 'page-text' },
    { fixture: 'order-status', required: 'page-text' },
    { fixture: 'cart', required: 'cart' },
    { fixture: 'search', required: 'search' },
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
    'product-carousel': { strip: ['collection'] },
    'collection-header': { strip: ['collection', 'title'] },
    'collection-grid': { strip: ['collection'] },
  },
});

/** The sample pages show the demo shop's shops and departments, which a new site does not have. */
const NEW_SITE_DATA: Readonly<Record<string, Record<string, unknown>>> = {
  shops: { items: NEW_SITE_SHOPS },
  search: { departments: [] },
};

export const starterTemplates: typeof seeds.templates = () =>
  seeds.templates().map((template) =>
    template.routePattern === '/'
      ? {
          ...template,
          blocks: NEW_SITE_HOME.map(({ id, data }) => ({
            ...template.blocks.find((block) => block.id === id)!,
            data,
          })),
        }
      : template
  );
export const starterPages: typeof seeds.pages = () =>
  seeds.pages().map((page) => ({
    ...page,
    blocks: page.blocks.map((block) =>
      'apiId' in block && block.apiId in NEW_SITE_DATA
        ? { ...block, data: { ...block.data, ...NEW_SITE_DATA[block.apiId] } }
        : block
    ),
  }));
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
