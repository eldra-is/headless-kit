<script setup lang="ts">
/** What a search found: products, the categories with the word in their name, and pages. */
import { computed, ref, watch } from 'vue';
import { Button, Container, Input, Link, Section, Select } from '@eldrajs/ui';
import { useEldraLocale } from '@eldrajs/theme-vue';
import { useI18n } from 'vue-i18n';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import NothingHere from '../../app/components/NothingHere.vue';
import ProductGrid from '../../app/components/ProductGrid.vue';
import { iconComponent } from '../../app/composables/iconComponent';
import { useBlockData } from '../../app/composables/useBlockData';
import { useMarkedWord } from '../../app/composables/useMarkedWord';
import { useProductCount } from '../../app/composables/useProductCount';
import { useProductTiles } from '../../app/composables/useProductTiles';
import { useRevalidating } from '../../app/composables/useRevalidating';
import { useShopReads } from '../../app/composables/useShopReads';
import { useStorefront } from '../../app/composables/useStorefront';
import { useUiId } from '../../app/composables/useUiId';
import type { FoundCategory } from '../../app/storefront/shopReads';
import { categoryHref, safeHref, SEARCH_PATH, searchQueryHref } from '../../app/utils/links';
import { authorText } from '../../app/utils/authorText';

const props = defineProps<{ entry: EldraBlockEntry<'search'> }>();
const { data } = useBlockData(props, 'search');
const { t } = useI18n();
const uid = useUiId();
const headingId = `search-${uid}`;
const { route, search } = useStorefront();
const reads = useShopReads();
const activeLocale = useEldraLocale();

const query = computed(() => (route.query ?? '').trim());
const result = search.run(query);
const answer = computed(() =>
  result.data.value?.query === query.value ? result.data.value : null
);
const categories = ref<FoundCategory[] | null>(null);
watch(
  query,
  async (word) => {
    const found = word === '' ? [] : await reads.categories(word);
    if (query.value === word) categories.value = found;
  },
  { immediate: true }
);
const settled = computed(
  () =>
    query.value !== '' &&
    answer.value !== null &&
    categories.value !== null &&
    !result.loading.value
);

const sort = ref('best');
const sorts = computed(() => [
  { value: 'best', label: t('results.sortBest') },
  { value: 'low', label: t('results.sortLow') },
  { value: 'high', label: t('results.sortHigh') },
]);
const found = computed(() => {
  const products = [...(answer.value?.products ?? [])];
  const up = sort.value === 'low' ? 1 : -1;
  return sort.value === 'best'
    ? products
    : products.sort((a, b) => up * ((a.price?.amount ?? 0) - (b.price?.amount ?? 0)));
});
const { any: revalidating } = useRevalidating({ keys: () => result.revalidating.value });
const products = useProductTiles(
  () => found.value,
  () => revalidating.value
);
const pages = computed(() =>
  [...(answer.value?.pages ?? []), ...(answer.value?.articles ?? [])].flatMap(({ title, href }) => {
    const safe = safeHref(href);
    return safe === null ? [] : [{ title, href: safe }];
  })
);

const kinds = computed(() =>
  [
    { id: `products-${uid}`, label: t('nav.products'), count: products.value.length },
    {
      id: `categories-${uid}`,
      label: t('searchBar.categories'),
      count: categories.value?.length ?? 0,
    },
    { id: `pages-${uid}`, label: t('results.pages'), count: pages.value.length },
  ].filter(({ count }) => count > 0)
);
const pressed = ref<string | null>(null);
const current = computed(() =>
  kinds.value.some(({ id }) => id === pressed.value) ? pressed.value : kinds.value[0]?.id
);

const nothing = computed(() => settled.value && kinds.value.length === 0);
const countText = useProductCount();
const status = computed(() => {
  if (query.value === '') return '';
  if (result.error.value !== null) return t('storefront.error');
  return settled.value ? countText(products.value.length) : t('results.searching');
});
const suggestion = computed(() => answer.value?.suggestion ?? null);

const list = ref<HTMLElement | null>(null);
useMarkedWord(
  list,
  () => query.value,
  () => products.value
);

const text = ref(query.value);
watch(query, (word) => (text.value = word));
</script>

<template>
  <Section as="section" spacing="none" :labelled-by="headingId">
    <Container width="wide" class="pt-3 pb-[var(--eldra-section-md)]">
      <div class="mid:pb-7 flex flex-wrap items-end justify-between gap-x-5 gap-y-4 pb-5">
        <h1 :id="headingId" class="text-h1 max-w-full break-words">
          <template v-if="query === ''">{{ t('results.idle') }}</template>
          <template v-else-if="nothing">{{ t('results.none') }}</template>
          <template v-else
            ><span class="sr-only">{{ t('results.for') }}{{ ' ' }}</span
            >{{ query }}</template
          >
        </h1>
        <Select
          v-if="products.length > 1"
          v-model="sort"
          :options="sorts"
          :aria-label="t('results.sortBy')"
          class="mid:w-[210px] w-full"
          :classes="{ trigger: 'h-12 rounded-full px-5 font-semibold' }"
        />
      </div>
      <p role="status" :class="result.error.value !== null && answer === null ? 'mb-5' : 'sr-only'">
        {{ status }}
      </p>

      <nav v-if="kinds.length > 1" :aria-label="t('results.kinds')" class="mb-5">
        <ul class="flex flex-wrap gap-2">
          <li v-for="kind in kinds" :key="kind.id">
            <Link
              :href="`#${kind.id}`"
              class="pill"
              :aria-current="kind.id === current ? 'true' : undefined"
              @click="pressed = kind.id"
              >{{ kind.label }} ({{ kind.count }})</Link
            >
          </li>
        </ul>
      </nav>

      <template v-if="query === '' || nothing">
        <NothingHere
          :text="
            query === ''
              ? t('results.idleText')
              : authorText(data.emptyText) || t('results.noneText', { query })
          "
        >
          <Link
            v-if="nothing && suggestion"
            :href="searchQueryHref(suggestion)"
            :as="EldraRouterLink"
            class="link-strong inline-flex min-h-9 items-center"
            >{{ t('results.didYouMean', { suggestion }) }}</Link
          >
          <form
            method="get"
            :action="activeLocale.path(SEARCH_PATH)"
            class="relative w-full max-w-[560px]"
          >
            <Input
              v-model="text"
              type="search"
              name="q"
              size="lg"
              :clearable="false"
              :aria-label="t('results.again')"
              :placeholder="t('searchBar.placeholder')"
              :classes="{ control: 'h-13 rounded-full ps-6 pe-14' }"
            />
            <Button
              type="submit"
              variant="ghost"
              icon-only
              size="sm"
              :icon="iconComponent('search')"
              :label="t('searchBar.submit')"
              class="text-primary absolute end-1 top-1 size-11 hover:bg-transparent"
            />
          </form>
        </NothingHere>
      </template>
      <template v-else>
        <section v-if="products.length > 0" ref="list" :id="`products-${uid}`" class="scroll-mt-4">
          <h2 class="sr-only">{{ t('nav.products') }}</h2>
          <ProductGrid :entries="products" :label="t('nav.products')" :heading-level="3" />
        </section>
        <section
          v-if="categories?.length"
          :id="`categories-${uid}`"
          :class="products.length > 0 && 'mid:mt-[104px] mt-18'"
          class="scroll-mt-4"
        >
          <h2 class="text-h2 mb-4">{{ t('searchBar.categories') }}</h2>
          <ul class="flex flex-wrap gap-2">
            <li v-for="category in categories" :key="category.path">
              <Link :href="categoryHref(category.path)" :as="EldraRouterLink" class="pill">{{
                category.title
              }}</Link>
            </li>
          </ul>
        </section>
        <section
          v-if="pages.length > 0"
          :id="`pages-${uid}`"
          :class="kinds.length > 1 && 'mid:mt-14 mt-12'"
          class="scroll-mt-4"
        >
          <h2 class="text-h2 mb-2">{{ t('results.pages') }}</h2>
          <ul>
            <li v-for="page in pages" :key="page.href">
              <Link
                :href="page.href"
                :as="EldraRouterLink"
                class="link-strong inline-flex min-h-9 items-center"
                >{{ page.title }}</Link
              >
            </li>
          </ul>
        </section>
      </template>
    </Container>
  </Section>
</template>
