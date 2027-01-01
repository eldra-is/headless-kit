<script setup lang="ts">
/** What a search found. The word is the heading of the page, in the field where it can be changed. */
import { computed, ref, watch } from 'vue';
import { Link, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import BigSearch from '../../app/components/BigSearch.vue';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import ProductGrid from '../../app/components/ProductGrid.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useProductCount } from '../../app/composables/useProductCount';
import { useProductTiles } from '../../app/composables/useProductTiles';
import { useRevalidating } from '../../app/composables/useRevalidating';
import { useStorefront } from '../../app/composables/useStorefront';
import { useUiId } from '../../app/composables/useUiId';
import { authorText } from '../../app/utils/authorText';
import { safeHref, searchQueryHref } from '../../app/utils/links';
import { productsFound } from '../../app/utils/searchResults';

const props = defineProps<{ entry: EldraBlockEntry<'search'> }>();
const { data } = useBlockData(props, 'search');
const { t } = useI18n();
const headingId = `search-${useUiId()}`;
const { route, search } = useStorefront();
const countOf = useProductCount();

const query = computed(() => (route.query ?? '').trim());
const result = search.run(query);
const answer = computed(() =>
  result.data.value?.query === query.value ? result.data.value : null
);
const settled = computed(
  () => query.value !== '' && answer.value !== null && !result.loading.value
);
const { any: revalidating } = useRevalidating({ keys: () => result.revalidating.value });
const products = useProductTiles(
  () => answer.value?.products,
  () => revalidating.value
);
const pages = computed(() =>
  [...(answer.value?.pages ?? []), ...(answer.value?.articles ?? [])].flatMap(({ title, href }) => {
    const safe = safeHref(href);
    return safe === null ? [] : [{ title, href: safe }];
  })
);
const nothing = computed(() => settled.value && products.value.length + pages.value.length === 0);
const suggestion = computed(() => answer.value?.suggestion ?? null);
const status = computed(() => {
  if (query.value === '') return '';
  if (result.error.value !== null) return t('storefront.error');
  return settled.value ? countOf(productsFound(answer.value!)) : t('results.searching');
});

const text = ref(query.value);
watch(query, (word) => (text.value = word));
</script>

<template>
  <Section as="section" spacing="none" :labelled-by="headingId" class="pb-[var(--part)]">
    <h1 :id="headingId" class="sr-only">
      {{ query === '' ? t('pages.search') : t('results.for', { query }) }}
    </h1>
    <div class="page-head list-head">
      <BigSearch v-model="text" />
      <div v-if="nothing" class="grid justify-items-start gap-2 pt-10">
        <p class="max-w-136 text-xl leading-[1.4]">
          {{ authorText(data.emptyText) || t('searchBar.none') }}
        </p>
        <Link
          v-if="suggestion"
          :href="searchQueryHref(suggestion)"
          :as="EldraRouterLink"
          class="underlined inline-flex min-h-11 items-center text-xl"
          >{{ t('results.didYouMean', { suggestion }) }}</Link
        >
      </div>
    </div>
    <div class="list-bar">
      <p role="status" class="text-muted flex min-h-11 items-center" :class="nothing && 'sr-only'">
        {{ status }}
      </p>
    </div>
    <template v-if="products.length > 0">
      <h2 class="sr-only">{{ t('grid.products') }}</h2>
      <ProductGrid :entries="products" :label="t('grid.products')" :heading-level="3" />
    </template>
    <section v-if="pages.length > 0" class="px-[var(--gut)] pt-[var(--part)]">
      <h2 class="text-h2 mb-2">{{ t('results.pages') }}</h2>
      <ul>
        <li v-for="page in pages" :key="page.href">
          <Link
            :href="page.href"
            :as="EldraRouterLink"
            class="underlined inline-flex min-h-12 items-center text-xl"
            >{{ page.title }}</Link
          >
        </li>
      </ul>
    </section>
  </Section>
</template>
