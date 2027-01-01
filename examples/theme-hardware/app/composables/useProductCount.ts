import { useI18n } from 'vue-i18n';

/** "1 product", "9 products": in Icelandic 21 and 31 count like 1, and 11 does not. With `hasMore` there are
 *  more than those counted, and the number of them is not known: "More than 8 products", and no number below 2. */
export function useProductCount(): (count: number, hasMore?: boolean) => string {
  const { t, locale } = useI18n();
  return (count, hasMore = false) => {
    const isOne = (many: number): boolean =>
      locale.value.startsWith('is') ? many % 10 === 1 && many % 100 !== 11 : many === 1;
    if (hasMore) {
      const less = count - 1;
      if (less < 2) return t('results.countAll');
      return isOne(less)
        ? t('results.countMoreOne', { count: less })
        : t('results.countMore', { count: less });
    }
    return isOne(count) ? t('results.countOne', { count }) : t('results.countMany', { count });
  };
}
