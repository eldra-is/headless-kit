import { useI18n } from 'vue-i18n';

/** What a full search answer says of its number: one below what it holds, as there may be more than that.
 *  Below 2 no number is said. In Icelandic 21 and 31 count like 1, and 11 does not. */
export function useResultsMore(): (held: number) => string {
  const { t, locale } = useI18n();
  return (held) => {
    const count = held - 1;
    if (count < 2) return t('search.seeAllMore');
    const isOne = locale.value.startsWith('is') && count % 10 === 1 && count % 100 !== 11;
    return isOne ? t('search.resultsMoreOne', { count }) : t('search.resultsMore', { count });
  };
}
