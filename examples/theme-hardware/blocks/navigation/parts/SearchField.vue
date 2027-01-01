<script setup lang="ts">
/** The search field of the header, always open: products and departments come up while the visitor types. */
import { computed, onScopeDispose, ref, watch } from 'vue';
import { Button, SearchBar, type SearchBarPart, type SearchResults } from '@eldrajs/ui';
import { useEldraLocale } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import { iconComponent } from '../../../app/composables/iconComponent';
import { useProductCount } from '../../../app/composables/useProductCount';
import { useProductTiles } from '../../../app/composables/useProductTiles';
import { useStorefront } from '../../../app/composables/useStorefront';
import { useMoney } from '../../../app/storefront/money';
import { SUGGESTION_LIMIT } from '../../../app/storefront/types';
import type { ThemeLink } from '../../../app/composables/useThemeLinks';
import { safeHref, SEARCH_PATH } from '../../../app/utils/links';

const MIN_LETTERS = 2;
const WAIT_MS = 250;
const MAX_PRODUCTS = 5;
const MAX_DEPARTMENTS = 3;

const props = defineProps<{ departments: ThemeLink[] }>();
const { t, locale } = useI18n();
const storefront = useStorefront();
const activeLocale = useEldraLocale();
const money = useMoney();

const text = ref(
  storefront.route.path?.endsWith(SEARCH_PATH) ? (storefront.route.query ?? '') : ''
);
const query = ref('');
// The word a results page opens with is not asked for again until it is changed.
const typed = ref(false);
let timer: ReturnType<typeof setTimeout> | undefined;
watch(text, (value) => {
  typed.value = true;
  clearTimeout(timer);
  const wanted = value.trim();
  if (wanted.length < MIN_LETTERS) query.value = '';
  else timer = setTimeout(() => (query.value = wanted), WAIT_MS);
});
onScopeDispose(() => clearTimeout(timer));

const answer = storefront.search.run(query, SUGGESTION_LIMIT);
const plain = (value: string): string => value.toLocaleLowerCase(locale.value);
const departments = computed(() =>
  props.departments
    .filter(({ label }) => plain(label).includes(plain(query.value)))
    .slice(0, MAX_DEPARTMENTS)
);
const asked = computed(() => typed.value && text.value.trim().length >= MIN_LETTERS);
const settled = computed(
  () => query.value === text.value.trim() && answer.data.value?.query === query.value
);
const results = computed<SearchResults | undefined>(() => {
  if (!asked.value || !settled.value) return undefined;
  const found = answer.data.value!.products;
  return {
    products: found.slice(0, MAX_PRODUCTS).flatMap((product) => {
      const href = safeHref(product.url);
      if (href === null) return [];
      return [
        {
          id: product.handle,
          title: product.title,
          href: activeLocale.path(href),
          image: product.featuredImage?.src,
          price:
            product.price === null || product.price.soldInCurrency === false
              ? undefined
              : money.format(product.price.amount, product.price.currency),
        },
      ];
    }),
    collections: departments.value.map(({ href, label }) => ({ id: href, title: label, href })),
    articles: [],
    pages: [],
    total: found.length,
  };
});

const countText = useProductCount();
const hasMore = computed(() => answer.data.value?.more === true);
const listed = useProductTiles(() => answer.data.value?.products);
/** What the row leads to, with the number of products that page lists when it is known. */
const seeAll = computed(() => {
  const count = listed.value.length;
  if (hasMore.value || count !== answer.data.value?.products.length)
    return t('searchBar.allOfThem');
  return count === 1 ? t('searchBar.one') : t('searchBar.all', { count });
});

const root = ref<HTMLElement | null>(null);
function submit(): void {
  root.value?.querySelector('form')?.requestSubmit();
}

const CLASSES: Partial<Record<SearchBarPart, string>> = {
  leadingIcon: 'hidden',
  field:
    'compact:h-11 h-13 bg-surface border-border-strong ps-6 pe-26 placeholder-shown:pe-16 text-[1.0625rem] font-body placeholder:text-muted',
  clearButton: 'end-14 size-9',
  busy: 'end-15',
  panel:
    'rounded-lg border-border-strong p-3 [&_mark]:no-underline [&_[data-part=itemImage]:not(:has(img))]:hidden [--eldra-select-panel-active:var(--color-surface)]',
  sectionHeading: 'sr-only',
  item: 'gap-4 rounded-md px-3 text-base font-bold',
  itemImage: 'size-18 rounded-[10px] bg-surface p-2 [&_img]:object-contain',
  itemMeta: 'text-price text-text text-xl',
  viewAll:
    'see-all bg-primary text-primary-contrast mt-2.5 min-h-12 justify-center rounded-(--eldra-button-radius) text-center [&_[data-part=itemArrow]]:hidden',
};
</script>

<template>
  <div ref="root" class="search-field relative">
    <SearchBar
      v-model="text"
      pill
      size="lg"
      :action="activeLocale.path(SEARCH_PATH)"
      :label="t('searchBar.label')"
      :placeholder="t('searchBar.placeholder')"
      :results="results"
      :loading="asked && !settled"
      :shortcut="false"
      :show-recent="false"
      :result-types="['products', 'collections']"
      :messages="{
        searchCollections: t('nav.departments'),
        searchAdvice: t('searchBar.noneText'),
        noResultsFor: () => t('searchBar.none'),
        ...(hasMore && { resultsCount: (count: number) => countText(count, true) }),
        viewAllResults: () => seeAll,
      }"
      :classes="CLASSES"
    />
    <Button
      type="button"
      variant="primary"
      icon-only
      size="sm"
      :icon="iconComponent('search')"
      :label="t('searchBar.submit')"
      class="search-go bg-signal text-signal-contrast hover:bg-signal compact:top-1 compact:size-9 absolute end-1 top-1"
      @click="submit"
    />
  </div>
</template>
