import type { EntryDoc } from '@eldrajs/theme-core';
import { computed, type Ref } from 'vue';
import { useEldraLocale } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import { useMoney } from '../storefront/money';
import { seoInput, type SeoInputParts } from '../utils/seoInput';

/** What `useEldraPage()` resolved for the route, and whether the theme shows its not-found shell. */
export interface PageSeoInput {
  page: Ref<SeoInputParts['page']>;
  template: Ref<SeoInputParts['template']>;
  entry: Ref<SeoInputParts['entry']>;
  catalog: Ref<{ kind: 'product' | 'collection' | 'category'; slug: string; path?: string } | null>;
  isNotFound: Ref<boolean>;
  /** The page's blocks, for what one of them says of the page: an article. */
  blocks?: Ref<readonly EntryDoc[]>;
}

/**
 * Everything a page says in its `<head>`. The title, description, canonical, Open Graph and robots
 * tags come from the platform's SEO settings (Studio, Website and theme) and the route's own `seo`
 * field, resolved by the one resolver Studio's previews share. A catalog route is named by the object
 * it shows (the shared route template's own title names the template, "Product" on every product
 * page), and the not-found shell names itself and is never indexed. See `docs/theme-seo.md`.
 *
 * Called from `app/pages/[...slug].vue` only, so Nuxt's auto-imports are there. A theme without a shop
 * has its own version of this file, with the same signature.
 */
export function usePageSeo({
  page,
  template,
  entry,
  catalog,
  isNotFound,
  blocks,
}: PageSeoInput): void {
  const { t } = useI18n();
  const route = useRoute();
  const money = useMoney();
  const { supported } = useEldraLocale();
  // The product's category name for `product.category`: the deepest level of the trail the product
  // page draws (same cache key as the blocks and `usePageStructuredData`, so no extra read).
  const seoProduct = useStorefront().catalog.product(
    computed(() => (catalog.value?.kind === 'product' ? catalog.value.slug : null))
  ).data;
  const seo = computed(() =>
    seoInput({
      productCategory: seoProduct.value?.categoryTrail.at(-1)?.label ?? null,
      isNotFound: isNotFound.value,
      notFoundTitle: t('notFound.title'),
      catalog: catalog.value,
      entry: entry.value,
      page: page.value,
      template: template.value,
      path: route.path,
      locales: supported,
      formatPrice: money.format,
    })
  );
  const resolvedSeo = useEldraSeo(
    () => seo.value.context,
    () => seo.value.data,
    () => seo.value.options
  );
  // The schema.org JSON-LD (`Product`, `BreadcrumbList`, `ItemList`, `Organization`, `WebSite`), from
  // the same product, price and stock the page renders; a `noindex` page carries none. See
  // `app/composables/usePageStructuredData.ts` and `docs/theme-seo.md`.
  usePageStructuredData({
    page,
    blocks,
    catalog,
    isNotFound,
    isHome: computed(() => seo.value.context === 'home'),
    seo: resolvedSeo,
    title: computed(() => String(seo.value.data['page.title'] ?? '')),
    path: computed(() => route.path),
  });
}
