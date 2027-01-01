import {
  EldraClientError,
  selectPublishedPages,
  type EldraClient,
  type EntryDoc,
  type PublishedPagesAnswer,
} from '@eldrajs/theme-core';
import type { EldraContext, PublishedPagesSource } from '@eldrajs/theme-vue';
import { useAsyncData } from 'nuxt/app';
import { computed, onMounted, watch } from 'vue';
import { localeQuery } from './locale';
import { memoizeForPrerender, prerenderMemoScope } from './prerenderMemo';
import { listAllEntries } from './resolveRoute';

/** A page comes with its blocks, an article's whole text among them, so a response holds fewer. */
const PAGES_PER_READ = 50;
/** How long a browser (the builder's canvas, `nuxi dev`) keeps the pages it read. */
const LIVE_READ_MS = 30_000;

/** Every published page with its blocks (`depth: 2`: the blocks, and what a block refers to). */
export async function readPagesWithBlocks(
  client: EldraClient,
  pageSchema: string,
  locale?: string
): Promise<EntryDoc[]> {
  const pages: EntryDoc[] = [];
  for (let page = 1; ; page += 1) {
    const list = await client.getEntries(pageSchema, {
      page,
      pageSize: PAGES_PER_READ,
      depth: 2,
      sort: ['-publishedAt'],
      ...localeQuery(locale),
    });
    pages.push(...list.data);
    if (list.meta.hasNext !== true || list.data.length === 0) return pages;
  }
}

export interface PublishedPagesSourceOptions {
  context: EldraContext;
  pageSchema: string;
  gatewayUrl: string;
  orgId: string;
  themeId: string;
  /** The path of the page being drawn, without its language prefix, and the locale its reads carry. */
  current: () => { path: string; locale: string | undefined };
}

/**
 * What a built site answers `usePublishedPages` from. The pages are read once per build and language,
 * however many pages and blocks list them, and a page carries only what its own lists ask for.
 *
 * A read that fails does not fail the build: the list is left without an answer, the build log says so
 * once, and the visitor's browser reads it again.
 */
export function createPublishedPagesSource(
  options: PublishedPagesSourceOptions,
  warn: (message: string) => void = (message) => console.warn(message)
): PublishedPagesSource {
  const { context, pageSchema, gatewayUrl, orgId, themeId, current } = options;
  const live = new Map<string, { at: number; pages: Promise<[EntryDoc[], EntryDoc[]]> }>();

  const load = (locale: string | undefined): Promise<[EntryDoc[], EntryDoc[]]> => {
    const scope = prerenderMemoScope(gatewayUrl, orgId, locale);
    return Promise.all([
      memoizeForPrerender(scope, `pages-with-blocks:${pageSchema}`, () =>
        readPagesWithBlocks(context.client, pageSchema, locale)
      ),
      memoizeForPrerender(scope, `entries:${pageSchema}`, () =>
        listAllEntries(context.client, pageSchema, locale)
      ),
    ]);
  };
  const pagesIn = (locale: string | undefined): Promise<[EntryDoc[], EntryDoc[]]> => {
    if (import.meta.server) return load(locale);
    const key = `${locale ?? ''}|${context.preview.refreshRevision}`;
    const kept = live.get(key);
    if (kept !== undefined && Date.now() - kept.at < LIVE_READ_MS) return kept.pages;
    const pages = load(locale);
    live.clear();
    live.set(key, { at: Date.now(), pages });
    pages.catch(() => live.delete(key));
    return pages;
  };

  return {
    read(query) {
      // The page this list stands on, kept: the route has moved on before the page is taken down.
      const here = current();
      const { path } = here;
      const localeNow = () => (context.preview.active ? current().locale : here.locale);
      const key = computed(() => {
        const locale = localeNow();
        const asked = query();
        return `eldra-pages:${locale ?? ''}:${asked.excludeCurrent === true ? path : ''}:${JSON.stringify(asked)}`;
      });
      const { data, status, execute, refresh } = useAsyncData<PublishedPagesAnswer | null>(
        key,
        async () => {
          try {
            const [entries, allPages] = await pagesIn(localeNow());
            return selectPublishedPages(entries, query(), { allPages, themeId, currentPath: path });
          } catch (cause) {
            warnOnce(warn, cause);
            return null;
          }
        }
      );
      onMounted(() => {
        if (data.value === null && status.value === 'success') void execute();
      });
      watch(
        () => [context.preview.active, context.preview.refreshRevision],
        () => {
          if (context.preview.active) void refresh();
        }
      );
      return {
        answer: computed(() => data.value ?? null),
        pending: computed(
          () => (data.value ?? null) === null && ['idle', 'pending'].includes(status.value)
        ),
      };
    },
  };
}

let warned = false;

function warnOnce(warn: (message: string) => void, cause: unknown): void {
  if (warned) return;
  warned = true;
  const why =
    cause instanceof EldraClientError
      ? `the gateway answered ${cause.status}`
      : cause instanceof Error
        ? cause.message
        : String(cause);
  warn(`[eldra] the site's published pages could not be read for its lists: ${why}`);
}
