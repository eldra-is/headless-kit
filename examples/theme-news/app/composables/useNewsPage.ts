import { imageUrl } from '@eldrajs/sdk';
import type { EntryDoc } from '@eldrajs/theme-core';
import { getBlockSchemaApiId, useEldraLocale } from '@eldrajs/theme-vue';
import { computed, provide, reactive, type Ref } from 'vue';
import textFont from '../assets/fonts/figtree-latin.woff2?url';
import headingFont from '../assets/fonts/familjen-grotesk-latin.woff2?url';
import { PAGE_KEY } from '../news/keys';
import { toSection } from '../news/sections';
import { authorText } from '../utils/authorText';
import { resolveBlockTokens, usePriceTokenOptions } from './usePriceTokens';

/**
 * Tells the blocks of a page which page they stand on (`PAGE_KEY`), and answers that page with what
 * its blocks say of it for search engines: an article's headline, standfirst and picture wherever its
 * own SEO fields are empty, and that the search results are not to be indexed.
 *
 * Called from `app/pages/[...slug].vue` only, so Nuxt's auto-imports are there.
 */
export function useNewsPage(
  page: Ref<EntryDoc | null>,
  blocks: Ref<EntryDoc[]>
): Ref<EntryDoc | null> {
  const route = useRoute();
  const locale = useEldraLocale();
  const profile = useSiteProfile();

  const blockData = (apiId: string) =>
    blocks.value.find((block) => getBlockSchemaApiId(block) === apiId)?.data;
  const prices = usePriceTokenOptions();
  const article = computed(
    () =>
      resolveBlockTokens(blockData('article'), prices.value) as
        | Partial<EldraBlockData['article']>
        | undefined
  );
  const path = computed(() => {
    const home = locale.path('/');
    const own = home === '/' ? route.path : route.path.slice(home.replace(/\/$/, '').length);
    return own.replace(/\/+$/, '') || '/';
  });
  const publishedAt = computed(() => {
    const at = page.value?.publishedAt;
    return typeof at === 'string' ? at : null;
  });

  provide(
    PAGE_KEY,
    reactive({
      siteName: computed(() => profile.name ?? ''),
      title: computed(() => authorText(page.value?.data.title as string | undefined)),
      publishedAt,
      path,
      section: computed(() => toSection(article.value?.section)),
      query: computed(() => String([route.query.q ?? ''].flat()[0] ?? '')),
    })
  );

  useHead({
    link: [headingFont, textFont].map((href) => ({
      rel: 'preload',
      as: 'font',
      type: 'font/woff2',
      crossorigin: '',
      href,
    })),
  });

  return computed(() => {
    if (page.value === null) return null;
    const own = (page.value.data.seo ?? {}) as Record<string, unknown>;
    const { headline, standfirst, image } = article.value ?? {};
    return {
      ...page.value,
      data: {
        ...page.value.data,
        title: authorText(headline) || page.value.data.title,
        seo: {
          ...own,
          description: own.description || authorText(standfirst) || undefined,
          imageUrl: own.imageUrl || (image?.url ? imageUrl(image.url, 'lg') : undefined),
          noindex: own.noindex === true || blockData('search') !== undefined,
        },
      },
    };
  });
}
