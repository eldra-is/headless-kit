import type { EntryDoc } from '@eldrajs/theme-core';
import type { PageFixture } from './pageBlocks';

const pages = (
  import.meta as unknown as {
    glob: (path: string, options: object) => Record<string, PageFixture>;
  }
).glob('../../pages/*.page.json', { eager: true, import: 'default' });

/**
 * The published pages `usePublishedPages` lists in stories and tests: every sample page that says when
 * it was published (`"publishedAt"` in `pages/<name>.page.json`), in the shape the platform serves one.
 */
export const demoPages: EntryDoc[] = Object.entries(pages)
  .filter(([, page]) => page.publishedAt !== undefined)
  .map(([path, page]) => ({
    id: path,
    publishedAt: page.publishedAt,
    data: {
      title: page.title,
      slug: page.page?.slug,
      blocks: page.blocks.map(({ id, apiId, data }) => ({ id, schemaApiId: apiId, data })),
    },
  }));
