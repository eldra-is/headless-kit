import type { InjectionKey, Ref } from 'vue';
import type { Section } from './sections';

/** What this theme tells its blocks of their page beside `useCurrentPage()`. */
export interface ThisPage {
  siteName: string;
  /** The section of the article on it. */
  section: Section | null;
}
export const PAGE_KEY: InjectionKey<Readonly<ThisPage>> = Symbol('news-page');

/**
 * The time, for what depends on it. A built page is as old as its build, so it says nothing of today
 * until it runs in a browser: `now` starts as the moment of the build, and `today` as nothing.
 */
export interface NewsClock {
  now: Readonly<Ref<string>>;
  today: Readonly<Ref<string | null>>;
}
export const CLOCK_KEY: InjectionKey<NewsClock> = Symbol('news-clock');

/** Puts what is searched for into the address of the page, in place of what stood there. */
export const ASK_KEY: InjectionKey<(query: string) => unknown> = Symbol('news-ask');

export interface NewsArchive {
  /** Reads what the search page was built with, so that the header searches without asking the site. */
  warm(searchPath: string): Promise<void>;
  /** Pages with a title like the query, for a site with more articles than the search reads. */
  older(query: string): Promise<Array<{ title: string; path: string }>>;
}
export const ARCHIVE_KEY: InjectionKey<NewsArchive> = Symbol('news-archive');
