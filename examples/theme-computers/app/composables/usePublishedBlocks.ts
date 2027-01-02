import {
  usePublishedPages,
  type PublishedPage,
  type PublishedPagesQuery,
} from '@eldrajs/theme-vue';
import { computed, type ComputedRef } from 'vue';
import { resolveBlockTokens, useCurrencySentences, usePriceTokenOptions } from './usePriceTokens';

/** The published pages that hold a block, its price tokens written out as `useBlockData` does. */
export function usePublishedBlocks<K extends keyof EldraBlockData>(
  query: PublishedPagesQuery & { block: K }
): ComputedRef<PublishedPage<Partial<EldraBlockData[K]>>[]> {
  const tokens = usePriceTokenOptions();
  const sentences = useCurrencySentences();
  const { items } = usePublishedPages<Partial<EldraBlockData[K]>>(query);
  return computed(() =>
    items.value.map((page) => ({
      ...page,
      data: resolveBlockTokens(page.data, tokens.value, sentences),
    }))
  );
}
