import type { DeclaredSeed } from '@eldrajs/vite-plugin-theme';
import { newData, newPage, NEW_SITE_ROLES, withoutEmpty } from './newSite.ts';
import { themeSeeds } from './seeds.ts';

/**
 * What a new site on this theme starts with, made from the sample pages in `pages/`: the route
 * templates, and the pages with the block each is for, which an author cannot delete. How a sample page
 * becomes a seed is `app/seeds.ts`, and what a new site says instead of the sample newspaper's own words
 * is `app/newSite.ts`. Read when the theme is built, never in a browser.
 */
const seeds = themeSeeds({
  templates: [{ fixture: 'home', routePattern: '/', schemaApiId: 'home', title: 'Forsíða' }],
  pages: [
    { fixture: 'news', required: 'story-list' },
    { fixture: 'town', required: 'story-list' },
    { fixture: 'harbour', required: 'story-list' },
    { fixture: 'schools', required: 'story-list' },
    { fixture: 'culture', required: 'story-list' },
    { fixture: 'sport', required: 'story-list' },
    { fixture: 'opinion', required: 'story-list' },
    { fixture: 'people', required: 'story-list' },
    { fixture: 'newsroom', required: 'contact-panel' },
    { fixture: 'tips', required: 'tip-form' },
    { fixture: 'search', required: 'search' },
    { fixture: 'privacy' },
    { fixture: 'school-starts-at-nine', required: 'article' },
    { fixture: 'the-horse-that-goes-shopping', required: 'article' },
    { fixture: 'benches-facing-the-sea', required: 'article' },
  ],
});

export const starterTemplates = seeds.templates;
export const starterPages: typeof seeds.pages = () =>
  seeds.pages().map((seed) => {
    const { slug, title } = newPage(seed.page.slug, seed.title);
    return {
      ...seed,
      page: { slug },
      title,
      blocks: seed.blocks.map((block) =>
        'role' in block
          ? block
          : { ...block, data: newData(seed.page.slug, block.apiId, block.data) }
      ),
    };
  });
export const starterTemplateRoles: typeof seeds.roles = () => {
  const { header, footer } = seeds.roles();
  return {
    header: { ...header!, data: withoutEmpty({ ...header!.data, ...NEW_SITE_ROLES.header }) },
    footer: { ...footer!, data: withoutEmpty({ ...footer!.data, ...NEW_SITE_ROLES.footer }) },
  };
};

/** Every seed `eldra.templates` carries: the route templates, then the pages. */
export function starterSeeds(): DeclaredSeed[] {
  return [...starterTemplates(), ...starterPages()];
}
