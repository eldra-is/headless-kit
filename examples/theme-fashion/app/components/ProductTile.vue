<script setup lang="ts">
/** One product: its photo from edge to edge, then its name and price on one line and its colours. */
import { computed, inject, toValue } from 'vue';
import { Button, CURRENCY_KEY, LOCALE_KEY, ProductCard, type ProductCardPart } from '@eldrajs/ui';
import { useI18n } from 'vue-i18n';
import { useHeart } from '../composables/useHeart';
import { useProductCardCurrencies } from '../storefront/productCardLook';
import type { ProductCardEntry } from '../storefront/toProductCard';
import EldraIcon from './EldraIcon.vue';
import EldraRouterLink from './EldraRouterLink.vue';
import UiImageSlot from './UiImageSlot.vue';
import { longWord } from '../utils/longWord';

/** An empty photo shows a quarter of the shop's name. */
const SHARE = 4;

const props = withDefaults(
  defineProps<{
    entry: ProductCardEntry;
    /** Its place in the row, which says which part of the name an empty photo shows. */
    place?: number;
    headingLevel?: 2 | 3;
    /** In a grid of two on a phone the heart is smaller and the price is under the name. */
    compact?: boolean;
  }>(),
  { place: 0, headingLevel: 3, compact: false }
);

const { t } = useI18n();
const currencies = useProductCardCurrencies();
const currency = inject(CURRENCY_KEY, undefined);
const locale = inject(LOCALE_KEY, undefined);
const item = computed(() => props.entry.item);
const heart = useHeart(() => item.value);

/** Beside the price on a phone there is room for a word of this many letters, and beside two prices for none. */
const BESIDE = 13;
const isStacked = computed(
  () =>
    props.compact ||
    Boolean(props.entry.product.price.compareAt) ||
    longWord(item.value.title)['--letters'] > BESIDE
);
const soldOut = computed(() => !item.value.available);
const product = computed(() => {
  const { vendor: _vendor, featuredImage, ...card } = props.entry.product;
  return {
    ...card,
    featuredImage: featuredImage ? { ...featuredImage, alt: '' } : null,
    // "Sold out" stands where the price would, in the card's second line of text.
    ...(soldOut.value ? { vendor: t('product.soldOut') } : {}),
  };
});

const BODY =
  'tile-body mt-0 flex-none grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-0 px-[var(--tile-gut,var(--under))] pt-3.5';
const classes = computed<Partial<Record<ProductCardPart, string>>>(() => ({
  media:
    'h-[var(--photo)] overflow-hidden bg-surface [&>:has([data-part=frame])]:h-full ' +
    '**:data-[part=frame]:aspect-auto! **:data-[part=frame]:h-full **:data-[part=frame]:bg-transparent **:data-[part=placeholder]:hidden',
  badges: 'hidden',
  body: isStacked.value ? `${BODY} max-mid:grid-cols-1` : BODY,
  title: 'word-room text-body font-medium line-clamp-none [overflow-wrap:anywhere]',
  link: 'no-underline group-hover:underline group-hover:underline-offset-[0.35em] after:z-[1]',
  vendor: 'text-body text-text',
  price: [
    'text-body [&_[data-part=root]]:gap-x-[0.35rem] [&_[data-part=current]]:text-body [&_[data-part=current]]:font-normal [&_[data-part=current]]:text-text!',
    '[&_[data-part=compareAt]]:text-body [&_[data-part=compareAt]]:text-muted',
    soldOut.value ? 'hidden' : '',
  ].join(' '),
  swatches: 'col-span-full gap-1.5 pt-2.5',
  swatch: 'size-[0.8rem] border-text/35',
}));
</script>

<template>
  <div class="grows group relative h-full" :style="longWord(item.title)">
    <ProductCard
      :product="product"
      class="h-auto min-w-0"
      :classes="classes"
      :show-vendor="soldOut"
      vendor-placement="below"
      :show-rating="false"
      :max-swatches="6"
      :quick-add="false"
      :heading-level="headingLevel"
      :revalidating="entry.revalidating"
      :announce="false"
      :link-as="entry.internal ? EldraRouterLink : undefined"
      :currency="entry.currency ?? toValue(currency)"
      :locale="toValue(locale)"
      :currencies="currencies.currencies"
      :shopper-currency="currencies.shopperCurrency"
    />
    <div
      v-if="!product.featuredImage"
      class="pointer-events-none absolute inset-x-0 top-0 h-[var(--photo)]"
    >
      <UiImageSlot :index="place" :share="SHARE" />
    </div>
    <Button
      type="button"
      variant="ghost"
      size="sm"
      icon-only
      :pressed="heart.saved.value"
      :label="heart.label.value"
      class="heart absolute z-10 size-11"
      :class="
        compact
          ? 'mid:top-2 mid:right-2 mid:bg-background top-0 right-0 bg-transparent'
          : 'bg-background top-2 right-2'
      "
      @click="heart.toggle()"
    >
      <template #leadingIcon
        ><EldraIcon
          name="heart"
          size="lg"
          :class="[
            heart.saved.value && 'text-accent [&_path+path]:fill-current',
            compact &&
              'max-mid:bg-background max-mid:absolute max-mid:top-0 max-mid:right-0 max-mid:box-content max-mid:size-5! max-mid:p-[0.45rem]',
          ]"
      /></template>
    </Button>
  </div>
</template>
