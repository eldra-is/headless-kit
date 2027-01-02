<script setup lang="ts">
/**
 * One product in a row, a list or a search: the photo on a grey square, the name, a line of facts and the
 * price, with a round button to buy it. A product that comes in several kinds leads to its page instead.
 */
import { computed, inject, toValue } from 'vue';
import { CURRENCY_KEY, Link, LOCALE_KEY, ProductCard, type ProductCardPart } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import { iconComponent } from '../composables/iconComponent';
import { useProductCardCurrencies } from '../storefront/productCardLook';
import type { ProductCardEntry } from '../storefront/toProductCard';
import EldraIcon from './EldraIcon.vue';
import { TOOL_SHAPES, type ToolShapeName } from '../toolShapes';
import EldraRouterLink from './EldraRouterLink.vue';
import ToolShape from './ToolShape.vue';
import { longWord } from '../utils/longWord';

const MAX_FACTS = 3;

const props = withDefaults(
  defineProps<{ entry: ProductCardEntry; quickAdd?: boolean; headingLevel?: 2 | 3 }>(),
  { quickAdd: true, headingLevel: 3 }
);
const emit = defineEmits<{ quickAdd: [] }>();

const { t } = useI18n();
const currencies = useProductCardCurrencies();
const currency = inject(CURRENCY_KEY, undefined);
const locale = inject(LOCALE_KEY, undefined);

const facts = computed(() => {
  const values = props.entry.item.firstOptionValues ?? [];
  const more = values.length - MAX_FACTS;
  const shown = values.slice(0, MAX_FACTS);
  return [...shown, ...(more > 0 ? [t('tile.more', { count: more })] : [])].join(', ');
});
const hasChoice = computed(() => (props.entry.item.variantCount ?? 1) > 1);
// The facts are the card's second line, which is where it puts a maker.
const product = computed(() => {
  const { vendor: _vendor, featuredImage, ...card } = props.entry.product;
  return {
    ...card,
    featuredImage: featuredImage ? { ...featuredImage, alt: '' } : null,
    ...(facts.value === '' ? {} : { vendor: facts.value }),
  };
});

// A product without a photo is one missing from the wall; the same one each time.
const SHAPES = Object.keys(TOOL_SHAPES) as ToolShapeName[];
const outline = computed(() =>
  product.value.featuredImage === null
    ? SHAPES[props.entry.item.handle.length % SHAPES.length]
    : null
);

/** The round button is beside the price where the tile has room for both, at any size of text. */
const ROUND =
  'round absolute -bottom-0.5 left-1 z-10 mid:@[12rem]/tile:right-1 mid:@[12rem]/tile:bottom-1 mid:@[12rem]/tile:left-auto inline-flex size-11 mid:size-12 ' +
  'items-center justify-center rounded-full';
const CLASSES: Partial<Record<ProductCardPart, string>> = {
  media:
    'overflow-hidden rounded-lg [&_[data-part=frame]]:bg-surface [&_img]:transform-none [&_img]:object-contain [&_img]:p-4 mid:[&_img]:p-[26px]',
  saleBadge: 'hidden',
  newBadge: 'hidden',
  soldOutBadge: 'rounded-full border-transparent bg-background text-text',
  body: 'mt-3 pb-[3.25rem] pl-1 gap-0 mid:mt-[18px] mid:@[12rem]/tile:pr-16 mid:@[12rem]/tile:pb-0 mid:pl-1.5',
  title: 'word-room font-body text-base leading-tight font-bold mid:text-lg mid:leading-tight',
  link: 'no-underline hover:underline hover:decoration-2 hover:underline-offset-4',
  vendor: 'order-1 mt-[3px] text-[0.9375rem] tracking-normal',
  price:
    'order-2 mt-3 [&_[data-part=current]]:text-price [&_[data-part=current]]:text-[1.375rem] ' +
    'mid:[&_[data-part=current]]:text-[1.625rem] [&_[data-part=compareAt]]:text-[0.9375rem] ' +
    '[&_[data-part=compareAt]]:font-medium [&_[data-part=from]]:text-[0.9375rem]',
  quickAdd:
    `${ROUND} mt-0 w-11 p-0 mid:w-12 border-0 bg-primary text-primary-contrast hover:bg-signal ` +
    'hover:text-signal-contrast disabled:hidden',
  quickAddLabel: 'hidden',
};
</script>

<template>
  <div class="product-tile @container/tile relative h-full" :style="longWord(entry.item.title)">
    <span
      v-if="outline"
      class="pegboard absolute inset-x-0 top-0 flex aspect-square items-center justify-center rounded-lg p-[14%]"
    >
      <ToolShape :name="outline" class="size-full" />
    </span>
    <ProductCard
      :product="product"
      ratio="1x1"
      class="relative h-full min-w-0"
      :class="outline && 'on-wall'"
      :classes="CLASSES"
      show-vendor
      vendor-placement="below"
      :show-rating="false"
      :show-swatches="false"
      :quick-add="quickAdd && !hasChoice"
      :quick-add-name="t('tile.add', { title: product.title })"
      :quick-add-icon="iconComponent('plus')"
      :heading-level="headingLevel"
      :revalidating="entry.revalidating"
      :announce="false"
      :link-as="entry.internal ? EldraRouterLink : undefined"
      :currency="entry.currency ?? toValue(currency)"
      :locale="toValue(locale)"
      :currencies="currencies.currencies"
      :shopper-currency="currencies.shopperCurrency"
      @quick-add="emit('quickAdd')"
    />
    <Link
      v-if="quickAdd && hasChoice && entry.item.available"
      :href="product.url"
      :as="entry.internal ? EldraRouterLink : undefined"
      :underline="false"
      :aria-label="t('tile.choose', { title: product.title })"
      :class="ROUND"
      class="bg-primary text-primary-contrast hover:bg-signal hover:text-signal-contrast"
    >
      <EldraIcon name="arrow-right" size="md" />
    </Link>
  </div>
</template>

<style scoped>
.on-wall :deep([data-part='frame']) {
  background: none;
}
.on-wall :deep([data-part='placeholder']) {
  visibility: hidden;
}
</style>
