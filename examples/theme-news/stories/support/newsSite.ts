import type { EntryDoc } from '@eldrajs/theme-core';
import type { PageFixture } from './pageBlocks';
import { newData, newPage } from '../../app/newSite';
import articles from './articles.json';

const LOCALES = ['en-US', 'is-IS'];

/** What the platform answers for a value a seed wrote once per language: that of the one asked for. */
export function inLocale<T>(value: T, locale: string): T {
  if (Array.isArray(value)) return value.map((member) => inLocale(member, locale)) as T;
  if (typeof value !== 'object' || value === null) return value;
  const byLocale = value as Record<string, unknown>;
  if (LOCALES.every((tag) => tag in byLocale)) return inLocale(byLocale[locale], locale) as T;
  return Object.fromEntries(
    Object.entries(byLocale).map(([key, member]) => [key, inLocale(member, locale)])
  ) as T;
}

export const fixtures = Object.values(
  (
    import.meta as unknown as {
      glob: (path: string, options: object) => Record<string, PageFixture>;
    }
  ).glob('../../pages/*.page.json', { eager: true, import: 'default' })
);

const samplePage = (
  { page, title, publishedAt, blocks }: PageFixture,
  locale: string
): EntryDoc => ({
  id: page!.slug,
  publishedAt,
  data: {
    title,
    slug: page!.slug,
    blocks: blocks.map(({ id, apiId, data }) => ({
      id,
      schemaApiId: apiId,
      data: inLocale(data, locale),
    })),
  },
});

/** The published pages of the sample site: its own pages, and an archive of headlines. */
export function newsSite(locale: string): EntryDoc[] {
  const archive = articles.map(({ slug, publishedAt, picture, ...data }) => ({
    id: slug,
    publishedAt,
    data: {
      title: data.headline['is-IS'],
      slug,
      blocks: [
        {
          id: `${slug}-article`,
          schemaApiId: 'article',
          data: {
            ...inLocale(data, locale),
            ...(picture === undefined
              ? {}
              : { image: { assetId: `demo-${picture}`, url: `/images/${picture}.webp` } }),
          },
        },
      ],
    },
  }));
  return [
    ...fixtures
      .filter(({ page }) => page !== undefined)
      .map((fixture) => samplePage(fixture, locale)),
    ...archive,
  ];
}

/** A new site, as the seeds make it: the pages with no pictures, and none of the archive. */
export function newSite(locale: string): EntryDoc[] {
  return fixtures
    .filter(({ page }) => page !== undefined && page.slug !== 'property-tax-in-three-steps')
    .map((fixture) => {
      const { slug } = fixture.page!;
      const { slug: newSlug, title } = newPage(slug, fixture.title);
      const blocks = fixture.blocks.map(withoutPicture).map((block) => ({
        ...block,
        data: newData(slug, block.apiId, block.data),
      }));
      return samplePage({ ...fixture, page: { slug: newSlug }, title, blocks }, locale);
    });
}

const withoutPicture = <T extends { data: Record<string, unknown> }>(block: T): T => {
  const { image: _image, ...data } = block.data;
  return { ...block, data };
};
