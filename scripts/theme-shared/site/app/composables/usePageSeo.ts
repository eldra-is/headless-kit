import {
  buildBreadcrumbLd,
  buildOrganizationLd,
  buildWebSiteLd,
  siteOrigin,
  type EntryDoc,
  type StructuredDataEntry,
} from '@eldrajs/theme-core';
import { useEldraLocale } from '@eldrajs/theme-vue';
import { computed, type Ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { SEEDED_PAGE_SLUGS } from '../seededPages';
import { seoInput, type SeoInputParts } from '../utils/seoInput';
import { usePageArticleLd } from './usePageArticleLd';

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
 * Everything a page says in its `<head>`: the title, description, canonical, Open Graph and robots
 * tags from the platform's SEO settings and the page's own `seo` field (`docs/theme-seo.md`), and the
 * schema.org `Organization` and `WebSite` on the front page and a `BreadcrumbList` on every other.
 *
 * Called from `app/pages/[...slug].vue` only, so Nuxt's auto-imports are there.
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
  const locale = useEldraLocale();
  const profile = useSiteProfile();
  const input = computed(() =>
    seoInput({
      isNotFound: isNotFound.value,
      notFoundTitle: t('notFound.title'),
      catalog: catalog.value,
      entry: entry.value,
      page: page.value,
      template: template.value,
      path: route.path,
      locales: locale.supported,
      formatPrice: String,
    })
  );
  const seo = useEldraSeo(
    () => input.value.context,
    () => input.value.data,
    () => input.value.options
  );

  const origin = siteOrigin(profile.siteUrl);
  const url = (path: string): string => `${origin ?? ''}${locale.path(path)}`;

  const article = usePageArticleLd({
    page,
    blocks,
    parts: () =>
      origin === null
        ? null
        : {
            url: seo.value.canonical ?? url(route.path),
            publisher: { name: profile.name, url: url('/'), logo: profile.logoUrl },
          },
  });

  useStructuredData(
    (): StructuredDataEntry[] => {
      if (isNotFound.value) return [];
      if (input.value.context !== 'home') {
        return [
          {
            type: 'breadcrumb',
            node: buildBreadcrumbLd([
              { name: t('breadcrumbs.home'), url: url('/') },
              {
                name: String(input.value.data['page.title'] ?? ''),
                url: seo.value.canonical ?? url(route.path),
              },
            ]),
          },
          ...article.value,
        ];
      }
      // Both need an absolute URL and say nothing useful without one.
      if (origin === null) return [];
      const { name, logoUrl, sameAs, contact, legal } = profile;
      return [
        {
          type: 'organization',
          node: buildOrganizationLd({
            name,
            url: url('/'),
            logo: logoUrl,
            sameAs,
            contact,
            legalName: legal?.name,
            taxID: legal?.kennitala,
            address: legal && {
              streetAddress: legal.streetAddress,
              postalCode: legal.postalCode,
              addressLocality: legal.city,
              addressCountry: legal.countryCode,
            },
          }),
        },
        {
          type: 'website',
          node: buildWebSiteLd({
            name,
            url: url('/'),
            // Only when the theme seeds the page: a search into a page that is not there is no use.
            searchPath: SEEDED_PAGE_SLUGS.includes('search') ? '/search' : null,
          }),
        },
      ];
    },
    { enabled: () => !seo.value.noindex }
  );
}
