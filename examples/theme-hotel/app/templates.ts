import type {
  DeclaredPageSeed,
  DeclaredSeed,
  DeclaredTemplateSeed,
  ManifestTemplateRoles,
} from '@eldrajs/vite-plugin-theme';
import { inBothLanguages } from './seedLanguages.ts';
import { NEW_SITE } from './newSite.ts';
import { themeSeeds } from './seeds.ts';

/**
 * What a new site on this theme starts with: the sample pages in `pages/`, with neutral words where
 * they speak as one hotel, in Icelandic and English. Each room page and the page of places hold the
 * block they are for, which an author cannot delete: the front page reads them. How a sample page
 * becomes a seed is `app/seeds.ts`. Read when the theme is built, never in a browser.
 */
const seeds = themeSeeds({
  templates: [{ fixture: 'home', routePattern: '/', schemaApiId: 'home', title: 'Forsíða' }],
  pages: [
    { fixture: 'herbergi' },
    { fixture: 'litid-herbergi', required: 'room' },
    { fixture: 'stort-herbergi', required: 'room' },
    { fixture: 'svita', required: 'room' },
    { fixture: 'matur' },
    { fixture: 'nagrennid', required: 'places' },
    { fixture: 'spyrja' },
    { fixture: 'hafa-samband', required: 'stay-facts' },
    { fixture: 'personuvernd' },
  ],
});

function seeded<T extends { apiId: string; data: Record<string, unknown> }>(
  page: string,
  block: T
): T {
  const data = { ...block.data, ...NEW_SITE[page]?.[block.apiId] };
  return { ...block, data: inBothLanguages(block.apiId, data) };
}

export const starterTemplates = (): DeclaredTemplateSeed[] =>
  seeds.templates().map((template) => ({
    ...template,
    blocks: template.blocks.map((block) => seeded('home', block)),
  }));

export const starterPages = (): DeclaredPageSeed[] =>
  seeds.pages().map((page) => ({
    ...page,
    blocks: page.blocks.map((block) => ('role' in block ? block : seeded(page.page.slug, block))),
  }));

export const starterTemplateRoles = (): ManifestTemplateRoles => {
  const { header, footer } = seeds.roles();
  return { header: seeded('site', header!), footer: seeded('site', footer!) };
};

/** Every seed `eldra.templates` carries: the route templates, then the pages. */
export function starterSeeds(): DeclaredSeed[] {
  return [...starterTemplates(), ...starterPages()];
}
