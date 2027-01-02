<script setup lang="ts">
/** One product in a row or a list: its photo on a tinted tile, its name, a line of facts and the price. */
import { computed, inject, toValue } from 'vue';
import { Button, CURRENCY_KEY, LOCALE_KEY, ProductCard, type ProductCardPart } from '@eldrajs/ui';
import { useHeart } from '../composables/useHeart';
import { useProductCardCurrencies } from '../storefront/productCardLook';
import type { ProductCardEntry } from '../storefront/toProductCard';
import { optionLine } from '../utils/optionLine';
import CompareBox from './CompareBox.vue';
import EldraIcon from './EldraIcon.vue';
import EldraRouterLink from './EldraRouterLink.vue';
import { longWord } from '../utils/longWord';

const props = withDefaults(
  defineProps<{
    entry: ProductCardEntry;
    /** The options the line of facts names, in order; all of them when empty. */
    options?: readonly string[];
    compare?: boolean;
    /** On a tinted band the tile under the photo is white. */
    onSurface?: boolean;
    headingLevel?: 2 | 3;
  }>(),
  { options: () => [], compare: false, onSurface: false, headingLevel: 3 }
);

const currencies = useProductCardCurrencies();
const currency = inject(CURRENCY_KEY, undefined);
const locale = inject(LOCALE_KEY, undefined);
const item = computed(() => props.entry.item);
const heart = useHeart(() => item.value);

const facts = computed(() =>
  'optionValues' in item.value ? optionLine(item.value.optionValues, props.options) : ''
);
// The line of facts is the card's second line, which is where it puts a maker.
const product = computed(() => {
  const { vendor: _vendor, featuredImage, ...card } = props.entry.product;
  return {
    ...card,
    featuredImage: featuredImage ? { ...featuredImage, alt: '' } : null,
    ...(facts.value === '' ? {} : { vendor: facts.value }),
  };
});

const FRAME =
  'h-[var(--photo,190px)] mid:h-[272px] overflow-hidden rounded-lg [&>:has([data-part=frame])]:h-full **:data-[part=frame]:aspect-auto! ' +
  '**:data-[part=frame]:h-full **:data-[part=frame]:bg-transparent **:data-[part=placeholder]:hidden ' +
  '[&_img]:transform-none! [&_img]:object-contain [&_img]:p-[18px] mid:[&_img]:p-[30px]';
const classes = computed<Partial<Record<ProductCardPart, string>>>(() => ({
  media: `product-photo ${FRAME} ${props.onSurface ? 'bg-background' : 'bg-surface'}`,
  badges: 'left-2.5 top-2.5 mid:left-3.5 mid:top-3.5',
  saleBadge:
    'sale-badge border-0 bg-primary text-primary-contrast font-heading rounded-full px-[11px] py-[7px] text-[0.9375rem] leading-none font-bold',
  newBadge: 'hidden',
  soldOutBadge: 'rounded-full border-transparent bg-text text-background',
  body: 'mt-3 mid:mt-4 flex-none gap-0',
  title:
    'word-room font-heading text-[1.0625rem] leading-[1.2] font-bold mid:text-xl mid:leading-[1.2]',
  link: 'no-underline hover:underline hover:decoration-2 hover:underline-offset-4 after:rounded-lg',
  vendor: 'order-1 mt-1 text-sm leading-normal tracking-normal mid:text-[0.9375rem]',
  price:
    'order-2 mt-3 [&_[data-part=current]]:text-amount [&_[data-part=current]]:text-(--price-ink)! ' +
    '[&_[data-part=current]]:text-[1.4375rem] mid:[&_[data-part=current]]:text-[1.75rem] ' +
    '[&_[data-part=compareAt]]:text-[0.9375rem] [&_[data-part=compareAt]]:basis-full ' +
    'mid:[&_[data-part=compareAt]]:basis-auto mid:[&_[data-part=compareAt]]:ms-1.5 [&_[data-part=compareAt]]:normal-nums [&_[data-part=compareAt]]:font-medium',
}));
</script>

<template>
  <div
    class="relative flex h-full flex-col items-start"
    :style="longWord(item.title)"
    :class="onSurface && 'on-band'"
  >
    <ProductCard
      :product="product"
      ratio="1x1"
      class="relative h-auto w-full min-w-0"
      :classes="classes"
      show-vendor
      vendor-placement="below"
      :show-rating="false"
      :show-swatches="false"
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
    <span
      v-if="!product.featuredImage"
      aria-hidden="true"
      class="product-photo font-heading mid:h-[272px] pointer-events-none absolute inset-x-0 top-0 flex h-[var(--photo,190px)] items-end p-[18px] text-xl leading-[1.2] font-bold"
      >{{ product.title }}</span
    >
    <Button
      type="button"
      variant="ghost"
      size="sm"
      icon-only
      :pressed="heart.saved.value"
      :label="heart.label.value"
      class="mid:top-2.5 mid:right-2.5 absolute top-1 right-1 z-10 size-11 bg-transparent"
      :class="onSurface ? 'hover:bg-surface' : 'hover:bg-background'"
      @click="heart.toggle()"
    >
      <template #leadingIcon
        ><EldraIcon name="heart" size="lg" :class="heart.saved.value && '[&_path]:fill-current'"
      /></template>
    </Button>
    <CompareBox
      v-if="compare"
      :handle="item.handle"
      :title="item.title"
      :image="item.featuredImage?.src ?? null"
      class="relative z-10 mt-2"
    />
  </div>
</template>
