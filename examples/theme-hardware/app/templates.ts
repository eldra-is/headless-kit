import type { DeclaredSeed } from '@eldrajs/vite-plugin-theme';
import { themeSeeds } from './seeds.ts';

/**
 * What a new site on this theme starts with, made from the sample pages in `pages/`: the route
 * templates, and the pages with the block each is for, which an author cannot delete. How a sample page
 * becomes a seed is `app/seeds.ts`. Read when the theme is built, never in a browser.
 */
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
    { fixture: 'home', routePattern: '/', schemaApiId: 'home', title: 'Home' },
  ],
  pages: [
    { fixture: 'products', required: 'products' },
    { fixture: 'cart', required: 'cart' },
    { fixture: 'search', required: 'search' },
    { fixture: 'sign-in', required: 'account-sign-in' },
    { fixture: 'account', required: 'account-profile', audience: { audience: 'SIGNED_IN' } },
    { fixture: 'account-orders', required: 'account-orders', audience: { audience: 'SIGNED_IN' } },
    { fixture: 'account-order', required: 'account-order', audience: { audience: 'SIGNED_IN' } },
    {
      fixture: 'account-addresses',
      required: 'account-addresses',
      audience: { audience: 'SIGNED_IN' },
    },
    { fixture: 'account-data', required: 'account-data', audience: { audience: 'SIGNED_IN' } },
  ],
  // A sample page names a product or a collection; a template shows the one of its own address.
  catalogShape: {
    product: { strip: ['productHandle'] },
    products: { strip: ['title'] },
  },
});

export const starterTemplates = seeds.templates;
export const starterPages = seeds.pages;
export const starterTemplateRoles = seeds.roles;

/** Every seed `eldra.templates` carries: the route templates, then the pages. */
export function starterSeeds(): DeclaredSeed[] {
  return [...starterTemplates(), ...starterPages()];
}
