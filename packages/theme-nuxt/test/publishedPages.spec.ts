import { EldraClientError, type EldraClient, type EntryDoc } from '@eldrajs/theme-core';
import { ref } from 'vue';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createPublishedPagesSource, readPagesWithBlocks } from '../src/runtime/publishedPages';

/** What `useAsyncData` was last given: the spec runs the load itself. */
const asked = vi.hoisted(() => ({ key: { value: '' }, load: async (): Promise<unknown> => null }));
vi.mock('nuxt/app', () => ({
  useAsyncData: (key: { value: string }, load: () => Promise<unknown>) => {
    Object.assign(asked, { key, load });
    return { data: ref(null), status: ref('idle'), execute: vi.fn(), refresh: vi.fn() };
  },
}));
vi.mock('vue', async (original) => ({
  ...(await original<typeof import('vue')>()),
  onMounted: () => {},
}));

const article = (slug: string): EntryDoc => ({
  id: slug,
  data: { slug, blocks: [{ id: 'b', schemaApiId: 'news:article', data: {} }] },
});

function site(pages: EntryDoc[], options: { failWith?: number } = {}) {
  const reads: Array<Record<string, unknown>> = [];
  const client = {
    async getEntries(_schema: string, query: { page: number; pageSize: number; depth: number }) {
      reads.push(query);
      if (options.failWith !== undefined && query.depth > 0) {
        throw new EldraClientError(options.failWith, 'x', '/cms');
      }
      const end = query.page * query.pageSize;
      return {
        data: pages.slice(end - query.pageSize, end),
        meta: { hasNext: end < pages.length },
      };
    },
  } as unknown as EldraClient;
  const warn = vi.fn();
  const source = createPublishedPagesSource(
    {
      context: { client, preview: { active: false, refreshRevision: 0 } } as never,
      pageSchema: 'page',
      gatewayUrl: 'https://gateway.example',
      orgId: 'org',
      themeId: 'news',
      current: () => ({ path: '/p-1', locale: 'is-IS' }),
    },
    warn
  );
  return { client, reads, source, warn };
}
const hundreds = Array.from({ length: 120 }, (_, index) => article(`p-${index}`));

describe('the pages a built site lists', () => {
  beforeEach(() => vi.clearAllMocks());

  it('reads every page with its blocks, fifty at a time, in the language of the page', async () => {
    const { client, reads } = site(hundreds);
    expect(await readPagesWithBlocks(client, 'page', 'is-IS')).toHaveLength(120);
    expect(reads.map(({ page }) => page)).toEqual([1, 2, 3]);
    expect(reads[0]).toEqual({
      page: 1,
      pageSize: 50,
      depth: 2,
      sort: ['-publishedAt'],
      locale: 'is-IS',
    });
  });

  it('puts only what the list asks for in the page, and reads the pages once for every list', async () => {
    const { reads, source } = site(hundreds);
    source.read(() => ({ block: 'article', limit: 2 }));
    expect(await asked.load()).toMatchObject({ total: 120, items: [{ id: 'p-0' }, { id: 'p-1' }] });
    const before = reads.length;
    source.read(() => ({ block: 'article', limit: 1, excludeCurrent: true }));
    expect(asked.key.value).toContain('is-IS:/p-1:');
    expect(await asked.load()).toMatchObject({ total: 119 });
    expect(reads).toHaveLength(before);
  });

  it('is left without an answer when the read fails, and says so once', async () => {
    const { source, warn } = site(hundreds, { failWith: 503 });
    source.read(() => ({ block: 'article' }));
    expect(await asked.load()).toBeNull();
    expect(await asked.load()).toBeNull();
    expect(warn.mock.calls).toEqual([[expect.stringContaining('the gateway answered 503')]]);
  });
});
