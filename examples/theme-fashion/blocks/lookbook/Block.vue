<script setup lang="ts">
/** Large pictures from edge to edge, one or two in a row, and the clothes in them under each. */
import { computed } from 'vue';
import { EditorPlaceholder, Link, Section } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import EldraRouterLink from '../../app/components/EldraRouterLink.vue';
import UiImageSlot from '../../app/components/UiImageSlot.vue';
import { useBlockData } from '../../app/composables/useBlockData';
import { useEditing } from '../../app/composables/useEditing';
import { useProductTiles } from '../../app/composables/useProductTiles';
import { useStorefront } from '../../app/composables/useStorefront';
import { useMoney } from '../../app/storefront/money';
import { productReferenceSlug } from '../../app/storefront/productReference';
import type { ProductCardEntry } from '../../app/storefront/toProductCard';

const MAX_ROWS = 8;
const MAX_PRODUCTS = 4;

const props = defineProps<{ entry: EldraBlockEntry<'lookbook'> }>();
const { data } = useBlockData(props, 'lookbook');
const { t } = useI18n();
const editing = useEditing();
const money = useMoney();

/** A group of fields has no type of its own in the theme's block types. */
interface LookPicture {
  image?: EldraMedia;
  alt?: string;
  products?: unknown[];
}
const rows = computed(() =>
  (data.value.rows ?? []).slice(0, MAX_ROWS).map(({ layout, first, second }) => ({
    layout: layout ?? 'large-left',
    pictures: (layout === 'one-wide' ? [first] : [first, second]).map(
      (picture: LookPicture | undefined) => ({
        ...picture,
        slugs: (picture?.products ?? [])
          .slice(0, MAX_PRODUCTS)
          .flatMap((product) => productReferenceSlug(product) ?? []),
      })
    ),
  }))
);
const handles = computed(() => [
  ...new Set(rows.value.flatMap(({ pictures }) => pictures.flatMap(({ slugs }) => slugs))),
]);
const result = useStorefront().catalog.byHandles(handles);
const entries = useProductTiles(() => result.data.value ?? undefined);
const productsOf = (slugs: string[]): ProductCardEntry[] =>
  slugs.flatMap((slug) => entries.value.find(({ item }) => item.handle === slug) ?? []);
const priceOf = ({ item: { price, available } }: ProductCardEntry): string => {
  if (!available) return t('product.soldOut');
  return price === null || price.soldInCurrency === false
    ? ''
    : money.format(price.amount, price.currency);
};

const COLUMNS = {
  'large-left': 'mid:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]',
  'large-right': 'mid:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]',
  'one-wide': '',
};
</script>

<template>
  <Section v-if="rows.length > 0" spacing="none" :aria-label="t('lookbook.label')">
    <div class="mid:gap-16 grid gap-10">
      <div
        v-for="(row, at) in rows"
        :key="at"
        class="max-mid:gap-10 grid gap-[var(--seam)]"
        :class="row.pictures.length > 1 && COLUMNS[row.layout]"
      >
        <figure v-for="(picture, index) in row.pictures" :key="index">
          <div
            class="relative overflow-hidden"
            :class="
              row.pictures.length > 1
                ? 'mid:h-[min(56rem,68vw)] h-[125vw]'
                : 'mid:h-[min(60rem,62vw)] h-[100vw]'
            "
          >
            <UiImageSlot
              :picture="picture.image"
              :alt="picture.alt || picture.image?.altText"
              :sizes="row.pictures.length > 1 ? '(min-width: 801px) 58vw, 100vw' : '100vw'"
            />
          </div>
          <figcaption v-if="productsOf(picture.slugs).length > 0" class="px-[var(--gut)] pt-2.5">
            <ul>
              <li v-for="entry in productsOf(picture.slugs)" :key="entry.item.handle">
                <Link
                  :href="entry.item.url"
                  :as="entry.internal ? EldraRouterLink : undefined"
                  :underline="false"
                  class="group flex min-h-8 max-w-96 items-center no-underline"
                  :classes="{ label: 'flex grow flex-wrap justify-between gap-x-4' }"
                >
                  <span class="group-hover:underlined font-medium">{{ entry.item.title }}</span>
                  <span>{{ priceOf(entry) }}</span>
                </Link>
              </li>
            </ul>
          </figcaption>
        </figure>
      </div>
    </div>
  </Section>
  <EditorPlaceholder
    v-else-if="editing"
    :label="t('lookbook.hintLabel')"
    :help="t('lookbook.hintHelp')"
  />
</template>
