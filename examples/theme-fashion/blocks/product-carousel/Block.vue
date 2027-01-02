<script setup lang="ts">
/** Products in one row that is swiped sideways: a collection, or what goes with the product on the page. */
import { computed } from 'vue';
import { Carousel, EditorPlaceholder, Link, Section, VisuallyHidden } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import ProductTile from '../../app/components/ProductTile.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useProductTiles } from '../../app/composables/useProductTiles';
import { useRevalidating } from '../../app/composables/useRevalidating';
import { useStorefront } from '../../app/composables/useStorefront';
import { collectionSelector, selectorSlug } from '../../app/storefront/collectionSelector';
import { authorText } from '../../app/utils/authorText';
import { wideInRow } from '../../app/utils/wideTiles';
import { longWord } from '../../app/utils/longWord';

/** A row beside a product has this many, filled from the collection when its category has fewer. */
const RELATED = 8;
const DEFAULT_LIMIT = 12;

const props = defineProps<{ entry: EldraBlockEntry<'product-carousel'> }>();
const { data } = useBlockData(props, 'product-carousel');
const { t } = useI18n();
const editing = useEditing();
const { catalog, route, currency } = useStorefront();

const isRelated = computed(() => data.value.source === 'related');
const limit = computed(() => (isRelated.value ? RELATED : (data.value.limit ?? DEFAULT_LIMIT)));
const collection = computed(() => collectionSelector(data.value.collection));
const collectionSlug = computed(() => selectorSlug(collection.value));
const handle = computed(() => (isRelated.value ? route.productHandle : null));

const related = catalog.related(handle, RELATED);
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
const wide = computed(() =>
  data.value.widePictures === false ? [] : wideInRow(tiles.value.map(({ item }) => item))
);

const heading = computed(
  () =>
    data.value.heading || (isRelated.value ? t('product.related') : (info.data.value?.title ?? ''))
);
const more = computed(() => {
  const label = authorText(data.value.linkLabel);
  if (label === '' || collectionSlug.value === null) return null;
  return { href: `/collections/${collectionSlug.value}`, label };
});
</script>

<template>
  <Section v-if="tiles.length > 0 && heading" spacing="none" class="part">
    <VisuallyHidden as="p" role="status">{{
      revalidating ? t('storefront.updatingValues') : ''
    }}</VisuallyHidden>
    <Carousel
      :ariaLabel="authorText(heading)"
      :per-view="{ base: 1.38, md: 2.4, lg: 3.35 }"
      class="gap-5"
      :classes="{
        header: 'flex-wrap items-center gap-x-4 px-[var(--gut)]',
        track: 'product-row mx-[var(--edge)] px-0 scroll-px-0',
        prev: 'size-11 border-0 bg-transparent tiny:hidden',
        next: 'row-end size-11 border-0 bg-transparent tiny:hidden',
      }"
    >
      <template #header>
        <h2
          class="text-h2 word-room min-w-0 grow basis-[min(100%,calc(var(--letters)*0.56em))]"
          :style="longWord(heading)"
        >
          <span>{{ heading }}</span>
        </h2>
        <Link
          v-if="more"
          :href="more.href"
          :as="EldraRouterLink"
          class="underline-hover inline-flex min-h-11 items-center"
          >{{ more.label }}</Link
        >
      </template>
      <div
        v-for="(entry, index) in tiles"
        :key="entry.item.handle"
        :class="wide[index] && 'wide-slide'"
      >
        <ProductTile :entry="entry" :place="index" />
      </div>
    </Carousel>
  </Section>
  <EditorPlaceholder
    v-else-if="editing"
    :label="t('grid.noCollectionLabel')"
    :help="t('storefront.unresolvedCollectionHelp')"
  />
</template>

<style>
/* The arrow's tip stands on the page's edge, and the button around it reaches into the margin as far as
   there is one. */
.row-end {
  margin-right: max(-1.140625rem, 0.25rem - var(--gut));
}
.product-row {
  --eldra-carousel-gap: var(--seam);
  --photo: var(--photo-row);
  gap: var(--seam);
}
.product-row > .wide-slide {
  --eldra-carousel-per-view: 1.085;
}
@media (width > 800px) {
  .product-row > .wide-slide {
    --eldra-carousel-per-view: 1.4;
  }
}
@media (width > 1023px) {
  .product-row > .wide-slide {
    --eldra-carousel-per-view: 1.885;
  }
}
</style>
