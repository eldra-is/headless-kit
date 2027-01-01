<script setup lang="ts">
/** The price on a tag or a card of the wall. An offer says what it was before in words only a screen
 *  reader reads: there is no room for two prices on a tag. */
import { Price } from '@eldrajs/ui';
import type { ProductCardEntry } from '../../../app/storefront/toProductCard';

defineProps<{ entry: ProductCardEntry; card?: boolean }>();
</script>

<template>
  <Price
    :amount="entry.product.price.amount"
    :compare-at="entry.product.price.compareAt"
    :list-price="entry.product.price.listPrice"
    :from="entry.product.price.from"
    :currency="entry.currency"
    :revalidating="entry.revalidating"
    :announce="false"
    :live-id="entry.product.liveId"
    :classes="{
      current: [
        'text-price leading-[1.2] whitespace-nowrap block',
        card ? 'text-xl mid:text-2xl' : 'text-[1.0625rem] mid:text-xl',
      ].join(' '),
      compareAt: 'sr-only',
    }"
  />
</template>
