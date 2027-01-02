<script setup lang="ts">
/** Products in one row that is swiped sideways: a collection, or what belongs with the product on the page. */
import { computed } from 'vue';
import { Carousel, Container, EditorPlaceholder, Link, Section, VisuallyHidden } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import EldraIcon from '../../app/components/EldraIcon.vue';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import ProductTile from '../../app/components/ProductTile.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useProductTiles } from '../../app/composables/useProductTiles';
import { useQuickAdd } from '../../app/composables/useQuickAdd';
import { useRevalidating } from '../../app/composables/useRevalidating';
import { useStorefront } from '../../app/composables/useStorefront';
import { useUiId } from '../../app/composables/useUiId';
import { collectionSelector, selectorSlug } from '../../app/storefront/collectionSelector';
import { authorText } from '../../app/utils/authorText';
import { longWord } from '../../app/utils/longWord';

/** With fewer products of the same department than this, the row shows the collection instead. */
const ENOUGH = 4;
const DEFAULT_LIMIT = 12;

const props = defineProps<{ entry: EldraBlockEntry<'product-carousel'> }>();
const { data } = useBlockData(props, 'product-carousel');
const { t } = useI18n();
const editing = useEditing();
const headingId = `product-row-${useUiId()}`;
const { catalog, route, currency } = useStorefront();
const quickAdd = useQuickAdd();

const isRelated = computed(() => data.value.source === 'related');
const limit = computed(() => data.value.limit ?? DEFAULT_LIMIT);
const collection = computed(() => collectionSelector(data.value.collection));
const collectionSlug = computed(() => selectorSlug(collection.value));
const handle = computed(() => (isRelated.value ? route.productHandle : null));

const related = catalog.related(handle, limit.value);
const collected = catalog.collectionProducts(
  collection,
  computed(() => ({ page: 1, pageSize: limit.value }))
);
const info = catalog.collection(computed(() => (isRelated.value ? null : collectionSlug.value)));

const others = computed(() =>
  (related.data.value ?? []).filter((item) => item.handle !== handle.value)
);
const fromCollection = computed(() =>
  (collected.data.value?.items ?? []).filter((item) => item.handle !== handle.value)
);
const items = computed(() =>
  isRelated.value && others.value.length >= Math.min(ENOUGH, fromCollection.value.length)
    ? others.value
    : fromCollection.value
);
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
const moreHref = computed(() =>
  authorText(data.value.linkLabel) === '' || collectionSlug.value === null
    ? null
    : `/collections/${collectionSlug.value}`
);
const MORE =
  'min-h-11 items-center font-semibold decoration-current underline-offset-4 mid:whitespace-nowrap max-w-full';
</script>

<template>
  <Section v-if="tiles.length > 0 && heading" as="section" :labelled-by="headingId">
    <Container width="wide">
      <VisuallyHidden as="p" role="status">{{
        revalidating ? t('storefront.updatingValues') : ''
      }}</VisuallyHidden>
      <Carousel
        :ariaLabel="t('productCarousel.carouselLabel', { heading })"
        :per-view="{ base: 1.6, md: 3.3, lg: 4.5 }"
        class="product-row gap-7 [--eldra-carousel-gap:0.5rem]"
        :classes="{
          header: 'flex-wrap gap-4',
          track:
            'gap-2 [--eldra-carousel-bleed:var(--eldra-gutter-mobile)] mid:[--eldra-carousel-bleed:0px] ' +
            'tiny:[--eldra-carousel-per-view-base:1.15]!',
        }"
      >
        <template #header>
          <h2
            :id="headingId"
            class="text-h2 word-room min-w-0 grow basis-[min(100%,calc(var(--letters)*0.56em))] break-words"
            :style="longWord(heading)"
          >
            <span>{{ heading }}</span>
          </h2>
          <Link
            v-if="moreHref"
            :href="moreHref"
            :as="EldraRouterLink"
            class="mid:mr-2 mid:inline-flex hidden"
            :class="MORE"
            :classes="{ label: 'inline-flex items-center gap-2' }"
            >{{ data.linkLabel }}<EldraIcon name="arrow-right" size="lg"
          /></Link>
        </template>
        <div v-for="entry in tiles" :key="entry.item.handle" class="h-full">
          <ProductTile :entry="entry" @quick-add="quickAdd.add(entry.item)" />
        </div>
      </Carousel>
      <Link
        v-if="moreHref"
        :href="moreHref"
        :as="EldraRouterLink"
        class="mid:hidden mt-4 inline-flex"
        :class="MORE"
        :classes="{ label: 'inline-flex items-center gap-2' }"
        >{{ data.linkLabel }}<EldraIcon name="arrow-right" size="lg"
      /></Link>
    </Container>
  </Section>
  <EditorPlaceholder
    v-else-if="editing"
    :label="t('grid.noCollectionLabel')"
    :help="t('storefront.unresolvedCollectionHelp')"
  />
</template>
