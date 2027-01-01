import type { DeclaredSeed } from '@eldrajs/vite-plugin-theme';
import { themeSeeds } from './seeds.ts';

/**
 * What a new site on this theme starts with, made from the sample pages in `pages/`: the route
 * templates, and the pages with the block each is for, which an author cannot delete. How a sample page
 * becomes a seed is `app/seeds.ts`. Read when the theme is built, never in a browser.
 */
const seeds = themeSeeds({
  templates: [{ fixture: 'home', routePattern: '/', schemaApiId: 'home', title: 'Home' }],
  pages: [],
});

export const starterTemplates = seeds.templates;
export const starterPages = seeds.pages;
export const starterTemplateRoles = seeds.roles;

/** Every seed `eldra.templates` carries: the route templates, then the pages. */
export function starterSeeds(): DeclaredSeed[] {
  return [...starterTemplates(), ...starterPages()];
}
