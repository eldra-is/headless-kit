import { useI18n } from 'vue-i18n';

/** "1 product", "9 products": in Icelandic 21 and 31 count like 1, and 11 does not. */
export function useProductCount(): (count: number) => string {
  const { t, locale } = useI18n();
  return (count) => {
    const isOne = locale.value.startsWith('is')
      ? count % 10 === 1 && count % 100 !== 11
      : count === 1;
    return isOne ? t('results.countOne', { count }) : t('results.countMany', { count });
  };
}
