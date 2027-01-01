<script setup lang="ts">
/**
 * The products of the page's collection or category, or all of them, a page at a time. Filters and a
 * sort order are in `examples/starter-nuxt/blocks/collection-grid`.
 */
import { computed, ref } from 'vue';
import { Container, Pagination, ProductCard, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useQuickAdd } from '../../app/composables/useQuickAdd';
import { useStorefront } from '../../app/composables/useStorefront';
import { useUiId } from '../../app/composables/useUiId';
import { useMoney } from '../../app/storefront/money';
import { toProductCardEntries } from '../../app/storefront/toProductCard';

const PAGE_SIZE = 24;

const props = defineProps<{ entry: EldraBlockEntry<'products'> }>();
const { data } = useBlockData(props, 'products');
const { t } = useI18n();
const headingId = `products-heading-${useUiId()}`;

const { catalog, route } = useStorefront();
const money = useMoney();
const { add } = useQuickAdd();

// What the page is about is decided once: a page that is left is another page.
const collection = route.collectionHandle;
const categoryPath = route.categoryPath;
const page = ref(route.page);
const options = computed(() => ({
  page: page.value,
  pageSize: PAGE_SIZE,
  facets: false,
  ...(categoryPath === null ? {} : { categoryPath }),
}));
const result =
  collection === null
    ? catalog.products(options)
    : catalog.collectionProducts(ref({ slug: collection }), options);
const name =
  collection === null ? catalog.category(ref(categoryPath)) : catalog.collection(ref(collection));

const title = computed(() => data.value.title || name.data.value?.title || t('grid.products'));
const cards = computed(() =>
  toProductCardEntries(result.data.value?.items, { minorUnits: money.minor })
);
const pages = computed(() => Math.ceil((result.data.value?.total ?? 0) / PAGE_SIZE));
const heading = ref<HTMLElement | null>(null);

function turnTo(next: number): void {
  page.value = next;
  route.setQuery({ page: next === 1 ? null : String(next) });
  heading.value?.focus();
}
</script>

<template>
  <Section spacing="md" :labelled-by="headingId">
    <Container width="wide" class="flex flex-col gap-8">
      <h1 :id="headingId" ref="heading" tabindex="-1" class="text-h1">{{ title }}</h1>
      <ul
        v-if="cards.length > 0"
        class="@tablet:grid-cols-4 grid grid-cols-1 gap-6 @min-[32rem]:grid-cols-2"
      >
        <li v-for="card in cards" :key="card.product.url">
          <ProductCard
            :product="card.product"
            ratio="1x1"
            :heading-level="2"
            :currency="card.currency"
            :revalidating="card.revalidating"
            :link-as="card.internal ? EldraRouterLink : undefined"
            @quick-add="'handle' in card.item && add(card.item)"
          />
        </li>
      </ul>
      <p v-else :aria-busy="result.pending.value">
        {{ result.pending.value ? t('loading') : t('products.empty') }}
      </p>
      <Pagination :page="page" :total-pages="pages" @update:page="turnTo" />
    </Container>
  </Section>
</template>
