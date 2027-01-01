<script setup lang="ts">
/** What a search found. The field is the header's own, so the page begins with the word searched for. */
import { computed, ref } from 'vue';
import { Button, Container, Link, Section, Select } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import ProductGrid from '../../app/components/ProductGrid.vue';
import SilhouetteBand from '../../app/components/SilhouetteBand.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useProductCount } from '../../app/composables/useProductCount';
import { useProductTiles } from '../../app/composables/useProductTiles';
import { useRevalidating } from '../../app/composables/useRevalidating';
import { useStorefront } from '../../app/composables/useStorefront';
import { useThemeLinks } from '../../app/composables/useThemeLinks';
import { useUiId } from '../../app/composables/useUiId';
import { authorText } from '../../app/utils/authorText';
import { searchQueryHref } from '../../app/utils/links';
import { byPrice } from '../../app/utils/searchResults';

const MAX_WORDS = 6;
const MAX_DEPARTMENTS = 8;

const props = defineProps<{ entry: EldraBlockEntry<'search'> }>();
const { data } = useBlockData(props, 'search');
const { t } = useI18n();
const headingId = `search-${useUiId()}`;
const { route, search } = useStorefront();
const { themeLinks } = useThemeLinks();

const query = computed(() => (route.query ?? '').trim());
const result = search.run(query);
const answer = computed(() =>
  result.data.value?.query === query.value ? result.data.value : null
);
const settled = computed(
  () => query.value !== '' && answer.value !== null && !result.loading.value
);

const sort = ref('best');
const sorts = computed(() => [
  { value: 'best', label: t('results.sortBest') },
  { value: 'low', label: t('results.sortLow') },
  { value: 'high', label: t('results.sortHigh') },
]);
const found = computed(() => {
  const products = answer.value?.products ?? [];
  return sort.value === 'low' || sort.value === 'high' ? byPrice(products, sort.value) : products;
});
/** The answer was full, so there may be more than it holds. */
const hasMore = computed(() => answer.value?.more === true);
const { any: revalidating } = useRevalidating({ keys: () => result.revalidating.value });
const entries = useProductTiles(
  () => found.value,
  () => revalidating.value
);
const countText = useProductCount();
const status = computed(() => {
  if (query.value === '') return '';
  if (result.error.value !== null) return t('storefront.error');
  return settled.value ? countText(entries.value.length, hasMore.value) : t('results.searching');
});
const suggestion = computed(() => answer.value?.suggestion ?? null);
const words = computed(() =>
  (data.value.popularSearches ?? []).map(authorText).filter(Boolean).slice(0, MAX_WORDS)
);
const departments = computed(() => themeLinks(data.value.departments).slice(0, MAX_DEPARTMENTS));
</script>

<template>
  <div>
    <Section
      as="section"
      spacing="none"
      :labelled-by="headingId"
      class="pt-7 pb-[var(--eldra-section-md)]"
    >
      <Container width="wide">
        <h1 :id="headingId" class="text-h1 break-words">
          {{ query === '' ? t('results.idle') : t('results.heading', { query }) }}
        </h1>
        <div
          v-if="query !== ''"
          :class="settled && entries.length === 0 ? 'sr-only' : 'mt-7 mb-6'"
          class="flex flex-wrap items-center gap-2"
        >
          <p role="status" class="mid:mr-3 mid:order-none mid:w-auto order-1 w-full font-bold">
            {{ status }}
          </p>
          <Select
            v-if="entries.length > 1"
            v-model="sort"
            :options="sorts"
            size="sm"
            :aria-label="t('results.sortBy')"
            class="mid:ml-auto mid:w-56 w-full"
            :classes="{ trigger: 'rounded-(--eldra-button-radius) px-5 font-semibold' }"
          />
        </div>
        <h2 v-if="entries.length > 0" class="sr-only">{{ t('results.products') }}</h2>
        <ProductGrid
          v-if="entries.length > 0"
          :entries="entries"
          :label="t('results.products')"
          :heading-level="3"
        />
        <SilhouetteBand
          v-else-if="settled"
          :title="t('results.none')"
          :text="t('results.noneText')"
          tools="measures"
          class="mt-7"
        >
          <div class="flex flex-wrap items-center gap-x-6 gap-y-3">
            <Button variant="primary" size="lg" href="/products" :as="EldraRouterLink">{{
              t('results.button')
            }}</Button>
            <Link v-if="suggestion" :href="searchQueryHref(suggestion)" :as="EldraRouterLink">{{
              t('results.didYouMean', { suggestion })
            }}</Link>
          </div>
        </SilhouetteBand>
        <ul v-if="query === '' && words.length > 0" class="mt-7 flex flex-wrap gap-2">
          <li v-for="(word, nth) in words" :key="nth">
            <Link :href="searchQueryHref(word)" :as="EldraRouterLink" class="pill">{{ word }}</Link>
          </li>
        </ul>
      </Container>
    </Section>
    <Section v-if="departments.length > 0" as="section" :labelled-by="`${headingId}-departments`">
      <Container width="wide">
        <h2 :id="`${headingId}-departments`" class="text-h2 mb-7">
          {{ data.departmentsHeading || t('results.departments') }}
        </h2>
        <ul class="flex flex-wrap gap-2">
          <li v-for="(link, nth) in departments" :key="nth">
            <Link :href="link.href" :as="link.as" class="pill">{{ link.label }}</Link>
          </li>
        </ul>
      </Container>
    </Section>
  </div>
</template>
