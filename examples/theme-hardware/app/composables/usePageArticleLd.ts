import type { EntryDoc, StructuredDataEntry } from '@eldrajs/theme-core';
import { getBlockSchemaApiId } from '@eldrajs/theme-vue';
import { computed, type ComputedRef, type Ref } from 'vue';
import { articleLd, type ArticleLdParts } from '../utils/articleLd';
import { resolveBlockTokens, usePriceTokenOptions } from './usePriceTokens';

/** The `NewsArticle` of a page that holds an `article` block. Called by `usePageSeo`. */
export function usePageArticleLd(input: {
  page: Readonly<Ref<{ data?: Record<string, unknown> } | null | undefined>>;
  blocks: Readonly<Ref<readonly EntryDoc[]>> | undefined;
  /** `null` while the site's own address is not known: then there is no article to point at. */
  parts: () => Pick<ArticleLdParts, 'url' | 'publisher' | 'sectionName'> | null;
}): ComputedRef<StructuredDataEntry[]> {
  const prices = usePriceTokenOptions();
  return computed(() => {
    const parts = input.parts();
    const block = input.blocks?.value.find((entry) => getBlockSchemaApiId(entry) === 'article');
    if (parts === null || block === undefined) return [];
    const page = input.page.value as Partial<EntryDoc> | null | undefined;
    return articleLd({
      article: resolveBlockTokens(block.data, prices.value) as Record<string, unknown>,
      publishedAt: page?.publishedAt,
      updatedAt: page?.updatedAt,
      ...parts,
    });
  });
}
