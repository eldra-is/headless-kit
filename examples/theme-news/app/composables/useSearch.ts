import { computed, toValue, type MaybeRefOrGetter } from 'vue';
import { useI18n } from 'vue-i18n';
import { findStories } from '../news/search';
import { isSingular } from '../news/plural';
import { useSectionName, useStories } from './useNews';

/** How far back the search reads: the newest articles, found by headline, standfirst, section and author. */
export const SEARCHED = 300;

/** The site's articles with every word of `query` in them, newest first. */
export function useSearch(query: MaybeRefOrGetter<string>) {
  const { t, locale } = useI18n();
  const sectionName = useSectionName();
  const { stories, total, pending } = useStories({ limit: SEARCHED });
  const found = computed(() =>
    findStories(stories.value, toValue(query), ({ section }) => sectionName(section))
  );
  /** There are articles older than those the search reads. */
  const hasOlder = computed(() => total.value > SEARCHED);
  return {
    stories,
    found,
    pending,
    hasOlder,
    countText: computed(() => countOf(found.value.length)),
    countOf,
  };

  /** Of a site with older articles the number is not the whole: those are found by their title only. */
  function countOf(count: number): string {
    if (hasOlder.value) {
      const less = count - 1;
      if (less < 2) return t('search.allResults');
      return t(isSingular(less, locale.value) ? 'search.moreThanOne' : 'search.moreThan', {
        count: less,
      });
    }
    return t(isSingular(count, locale.value) ? 'search.one' : 'search.many', { count });
  }
}
