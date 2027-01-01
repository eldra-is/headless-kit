import {
  selectPublishedPages,
  type EntryDoc,
  type PublishedPage,
  type PublishedPagesAnswer,
  type PublishedPagesQuery,
} from '@eldrajs/theme-core';
import {
  computed,
  inject,
  toValue,
  type ComputedRef,
  type InjectionKey,
  type MaybeRefOrGetter,
} from 'vue';

/** One list as it is being read: `answer` is `null` until there is one. */
export interface PublishedPagesRead {
  answer: Readonly<{ value: PublishedPagesAnswer | null }>;
  pending: Readonly<{ value: boolean }>;
}

/** Who reads the site's published pages for its blocks: the site itself, or fixtures in a story. */
export interface PublishedPagesSource {
  read(query: () => PublishedPagesQuery): PublishedPagesRead;
}

export const PUBLISHED_PAGES_KEY: InjectionKey<PublishedPagesSource> = Symbol.for(
  'eldra.published-pages'
) as InjectionKey<PublishedPagesSource>;

/**
 * The site's published pages that hold a block, newest first, with that block's own fields:
 *
 * ```ts
 * const { items } = usePublishedPages<{ section?: string }>(() => ({ block: 'article', limit: 6 }));
 * ```
 *
 * On a built site the list is read at build and is in the page, so it changes when the site is built
 * again, which publishing a page starts. Ask for everything the block may show and page through
 * `items`: another query in a visitor's browser reads the pages over the network. Nothing provided
 * (a block mounted alone) is an empty list.
 */
export function usePublishedPages<T = Record<string, unknown>>(
  query: MaybeRefOrGetter<PublishedPagesQuery>
): {
  items: ComputedRef<PublishedPage<T>[]>;
  /** How many pages match, before `limit` and `offset`. */
  total: ComputedRef<number>;
  /** Nothing to show yet. Always false on a page the build answered. */
  pending: ComputedRef<boolean>;
} {
  const read = inject(PUBLISHED_PAGES_KEY, null)?.read(() => toValue(query));
  return {
    items: computed(() => (read?.answer.value?.items ?? []) as PublishedPage<T>[]),
    total: computed(() => read?.answer.value?.total ?? 0),
    pending: computed(() => read?.pending.value ?? false),
  };
}

/** A source over pages held in memory, for stories and tests: the rules are the built site's. */
export function createStaticPublishedPages(
  pages: readonly EntryDoc[],
  currentPath?: string
): PublishedPagesSource {
  return {
    read: (query) => ({
      answer: computed(() => selectPublishedPages(pages, query(), { currentPath })),
      pending: { value: false },
    }),
  };
}
