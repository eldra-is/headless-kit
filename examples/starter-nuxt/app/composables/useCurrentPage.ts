import type { EntryDoc } from '@eldrajs/theme-core';
import { stripStega } from '@eldrajs/theme-core/stega';
import { computed, inject, provide, reactive, type InjectionKey, type Ref } from 'vue';

/** The page a block stands on, which a block cannot read for itself. */
export interface CurrentPage {
  /** What the page is called: of the product, collection or entry it shows, else its own title. */
  title: string;
  /** Its address without the language's prefix, `/` for the front page. */
  path: string;
  /** When it was first published, or `null` for a page that is not. */
  publishedAt: string | null;
  /** The query of its address (`?room=sea`), which a link within the page may change. */
  search: string;
}

export const CURRENT_PAGE_KEY: InjectionKey<Readonly<CurrentPage>> = Symbol('current-page');

const NONE: Readonly<CurrentPage> = { title: '', path: '/', publishedAt: null, search: '' };

/** The page this block stands on; in a story or a test that provides none, an empty one. */
export const useCurrentPage = (): Readonly<CurrentPage> => inject(CURRENT_PAGE_KEY, NONE);

const text = (value: unknown): string =>
  typeof value === 'string' ? stripStega(value).trim() : '';

/** Called once, by `app/pages/[...slug].vue`, with what the route resolved to. */
export function provideCurrentPage(source: {
  page: Readonly<Ref<EntryDoc | null>>;
  entry: Readonly<Ref<{ data?: Record<string, unknown> } | null | undefined>>;
  path: () => string;
  /** The front page's address in this language: `/`, or `/is-IS`. */
  home: () => string;
  search?: () => string;
}): void {
  provide(
    CURRENT_PAGE_KEY,
    reactive({
      title: computed(
        () => text(source.entry.value?.data?.title) || text(source.page.value?.data.title)
      ),
      path: computed(() => {
        const home = source.home().replace(/\/+$/, '');
        const path = source.path();
        const own = path === home || path.startsWith(`${home}/`) ? path.slice(home.length) : path;
        return own.replace(/\/+$/, '') || '/';
      }),
      publishedAt: computed(() => text(source.page.value?.publishedAt) || null),
      search: computed(() => source.search?.() ?? ''),
    })
  );
}
