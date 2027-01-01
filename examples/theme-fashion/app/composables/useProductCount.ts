import { useI18n } from 'vue-i18n';

/** "1 product", "9 products": in Icelandic 21 and 31 count like 1, and 11 does not. With `hasMore` there are
 *  more than those counted, and the number of them is not known: "More than 8 products". */
export function useProductCount(): (count: number, hasMore?: boolean) => string {
  const { t, locale } = useI18n();
  return (count, hasMore = false) => {
    if (hasMore && count > 0)
      return count === 1 ? '' : t('results.countMore', { count: count - 1 });
    const isOne = locale.value.startsWith('is')
      ? count % 10 === 1 && count % 100 !== 11
      : count === 1;
    return isOne ? t('results.countOne', { count }) : t('results.countMany', { count });
  };
}
