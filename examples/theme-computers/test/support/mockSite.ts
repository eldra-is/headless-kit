import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import settings from '../../theme-shared.json';
import { starterPages } from '../../app/templates';

/** What the site of the mock gateway (`./mockGateway.ts`) holds beside this theme's own seeds. */
export interface MockSite {
  name: string;
  /** Whether the organisation has a shop; without one every commerce read is refused. */
  shop: boolean;
  /** The header's data as the merchant left it, on a page (`null`) or a route template. */
  headerData(data: Record<string, unknown>, schemaApiId: string | null): Record<string, unknown>;
  /** Blocks a merchant added to a route template. */
  extraBlocks(schemaApiId: string): MockBlock[];
  /** Pages the merchant wrote, which no seed made. */
  pages(): Array<{ slug: string; title: string; publishedAt?: string; blocks: MockBlock[] }>;
}

export interface MockBlock {
  id: string;
  apiId: string;
  data: Record<string, unknown>;
}

interface SamplePage {
  page?: { slug: string };
  title: string;
  publishedAt?: string;
  blocks: MockBlock[];
}

const pagesDir = new URL('../../pages/', import.meta.url);

/** The theme's own site: its seeds, and its sample pages that say when they were published. */
export const mockSite: MockSite = {
  name: 'Sample site',
  shop: settings.shop,
  headerData: (data) => data,
  extraBlocks: () => [],
  pages() {
    const seeded = new Set(starterPages().map(({ page }) => page.slug));
    return readdirSync(fileURLToPath(pagesDir))
      .filter((file) => file.endsWith('.page.json'))
      .map((file) => JSON.parse(readFileSync(new URL(file, pagesDir), 'utf8')) as SamplePage)
      .flatMap(({ page, title, publishedAt, blocks }) =>
        page === undefined || publishedAt === undefined || seeded.has(page.slug)
          ? []
          : [{ slug: page.slug, title, publishedAt, blocks }]
      );
  },
};
