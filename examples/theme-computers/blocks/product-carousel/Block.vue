<script setup lang="ts">
/** Products in one row that is swiped sideways: a collection, or what belongs with the product on the page. */
import { computed } from 'vue';
import { Carousel, Container, EditorPlaceholder, Link, Section, VisuallyHidden } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import ProductTile from '../../app/components/ProductTile.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useProductTiles } from '../../app/composables/useProductTiles';
import { useRevalidating } from '../../app/composables/useRevalidating';
import { useStorefront } from '../../app/composables/useStorefront';
import { useUiId } from '../../app/composables/useUiId';
import { collectionSelector, selectorSlug } from '../../app/storefront/collectionSelector';
import { authorText } from '../../app/utils/authorText';
import { longWord } from '../../app/utils/longWord';

/** A row beside a product has this many, filled from the collection when its category has fewer. */
const RELATED = 6;
const DEFAULT_LIMIT = 12;

const props = defineProps<{ entry: EldraBlockEntry<'product-carousel'> }>();
const { data } = useBlockData(props, 'product-carousel');
const { t } = useI18n();
const editing = useEditing();
const headingId = `product-row-${useUiId()}`;
const { catalog, route, currency } = useStorefront();

const isRelated = computed(() => data.value.source === 'related');
const isBand = computed(() => data.value.background === 'surface');
const limit = computed(() => (isRelated.value ? RELATED : (data.value.limit ?? DEFAULT_LIMIT)));
const collection = computed(() => collectionSelector(data.value.collection));
const collectionSlug = computed(() => selectorSlug(collection.value));
const handle = computed(() => (isRelated.value ? route.productHandle : null));

const related = catalog.related(handle, RELATED);
const product = catalog.product(handle).data;
const collected = catalog.collectionProducts(
  collection,
  // One more than is shown, for when the product of the page is among them.
  computed(() => ({ page: 1, pageSize: limit.value + 1 }))
);
const info = catalog.collection(computed(() => (isRelated.value ? null : collectionSlug.value)));

const items = computed(() => {
  const all = [
    ...(isRelated.value ? (related.data.value ?? []) : []),
    ...(collected.data.value?.items ?? []),
  ].filter((item) => item.handle !== handle.value);
  return [...new Map(all.map((item) => [item.handle, item])).values()].slice(0, limit.value);
});
const { any: revalidating } = useRevalidating({
  keys: () => new Set([...related.revalidating.value, ...collected.revalidating.value]),
  refreshing: () => currency.pending.value,
});
const tiles = useProductTiles(
  () => items.value,
  () => revalidating.value
);

const heading = computed(
  () =>
    data.value.heading || (isRelated.value ? t('product.related') : (info.data.value?.title ?? ''))
);
/** Beside a product the link leads to its category, which has a name of its own in every language. */
const more = computed(() => {
  const category = product.value?.categoryTrail?.at(-1);
  if (isRelated.value) return category ? { href: category.href, label: category.label } : null;
  const label = authorText(data.value.linkLabel);
  if (label === '' || collectionSlug.value === null) return null;
  return { href: `/collections/${collectionSlug.value}`, label };
});
const MORE = 'link-strong min-h-9 items-center';
</script>

<template>
  <Section
    v-if="tiles.length > 0 && heading"
    :background="isBand ? 'surface' : 'none'"
    :spacing="isBand ? 'none' : 'md'"
    :class="isBand && 'band mid:-mb-4 mid:py-18 -mb-2 py-12'"
  >
    <Container width="wide">
      <VisuallyHidden as="p" role="status">{{
        revalidating ? t('storefront.updatingValues') : ''
      }}</VisuallyHidden>
      <Carousel
        :ariaLabel="heading"
        :per-view="{ base: 1.8, md: 2.6, lg: 4.3 }"
        class="product-row mid:gap-7 gap-5"
        :classes="{
          header: 'flex-wrap gap-4',
          track:
            '[--eldra-carousel-bleed:var(--eldra-gutter-mobile)] ' +
            '@tablet:[--eldra-carousel-bleed:var(--eldra-gutter-tablet)] ' +
            '@content:[--eldra-carousel-bleed:var(--eldra-gutter-desktop)] ' +
            'tiny:[--eldra-carousel-per-view-base:1.35]!',
        }"
      >
        <template #header>
          <div
            class="min-w-0 grow basis-[min(100%,calc(var(--letters)*0.56*var(--eldra-text-h2-size)))]"
            :style="longWord(heading)"
          >
            <h2 :id="headingId" class="text-h2 word-room">
              <span>{{ heading }}</span>
            </h2>
            <Link
              v-if="more"
              :href="more.href"
              :as="EldraRouterLink"
              class="mid:hidden inline-flex"
              :class="MORE"
              >{{ more.label }}</Link
            >
          </div>
          <Link
            v-if="more"
            :href="more.href"
            :as="EldraRouterLink"
            class="mid:inline-flex mr-2 hidden whitespace-nowrap"
            :class="MORE"
            >{{ more.label }}</Link
          >
        </template>
        <div v-for="entry in tiles" :key="entry.item.handle" class="h-full">
          <ProductTile :entry="entry" :on-surface="isBand" />
        </div>
      </Carousel>
    </Container>
  </Section>
  <EditorPlaceholder
    v-else-if="editing"
    :label="t('grid.noCollectionLabel')"
    :help="t('storefront.unresolvedCollectionHelp')"
  />
</template>
