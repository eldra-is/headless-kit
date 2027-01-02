import { useEldraUiLocale, formatNumber } from '@eldrajs/ui';
import type { StorefrontProductFact } from './types';

/** One fact as a card prints it: a number as the page writes numbers, with its unit ("13,3 kg"). */
export function factText(fact: StorefrontProductFact, locale: string): string {
  const value = fact.number === undefined ? fact.text : formatNumber(fact.number, { locale });
  return fact.unit ? `${value} ${fact.unit}` : value;
}

/** `factText` in the page's own format locale, for `toProductCardEntries`' `fact`. */
export function useFactText(): (fact: StorefrontProductFact) => string {
  const locale = useEldraUiLocale();
  return (fact) => factText(fact, locale.value);
}
