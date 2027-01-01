import { usePublishedPages } from '@eldrajs/theme-vue';
import type { PublishedPagesQuery } from '@eldrajs/theme-core';
import { computed, inject, toValue, type ComputedRef, type MaybeRefOrGetter } from 'vue';
import { useI18n } from 'vue-i18n';
import { PAGE_KEY, type ThisPage } from '../news/keys';
import { toSection, type Section } from '../news/sections';
import { resolveBlockTokens, usePriceTokenOptions } from './usePriceTokens';
import { STORY_FIELDS, toStory, type Story } from '../news/story';

/** The site's own articles, newest first, with each price in a headline or a standfirst written out. */
export function useStories(
  query: MaybeRefOrGetter<Omit<PublishedPagesQuery, 'block' | 'fields'>>
): {
  stories: ComputedRef<Story[]>;
  total: ComputedRef<number>;
  pending: ComputedRef<boolean>;
} {
  const prices = usePriceTokenOptions();
  const { items, total, pending } = usePublishedPages(() => ({
    block: 'article',
    fields: STORY_FIELDS,
    ...toValue(query),
  }));
  return {
    stories: computed(() =>
      items.value.map((page) => toStory(resolveBlockTokens(page, prices.value)))
    ),
    total,
    pending,
  };
}

/** A section's name, in the language of the page. */
export function useSectionName(): (section: Section | null) => string {
  const { t } = useI18n();
  return (section) => (section === null ? '' : t(`section.${section}`));
}

/**
 * Where the lists are: the editor owns the pages and their addresses, so a link goes to the page that
 * has the list, and there is none when no page does.
 */
export function useListPages() {
  const { items } = usePublishedPages<{ section?: unknown }>({
    block: 'story-list',
    fields: ['section'],
  });
  const search = usePublishedPages({ block: 'search', fields: [], limit: 1 });
  const listOf = (section: Section | null): string | null =>
    items.value.find(({ data }) => toSection(data.section) === section)?.path ?? null;
  return {
    ofSection: (section: Section | null) => (section === null ? null : listOf(section)),
    allNews: computed(() => listOf(null)),
    search: computed(() => search.items.value[0]?.path ?? null),
  };
}

const NO_PAGE: ThisPage = {
  siteName: '',
  title: '',
  publishedAt: null,
  path: '',
  section: null,
  query: '',
};

export const useThisPage = (): Readonly<ThisPage> => inject(PAGE_KEY, NO_PAGE);
