<script setup lang="ts">
import type { Component } from 'vue';
import { Price } from '@eldrajs/ui';
import type { ProductCardEntry } from '../../../app/storefront/toProductCard';

defineProps<{ entry: ProductCardEntry; linkAs: Component }>();
</script>

<template>
  <component
    :is="entry.internal ? linkAs : 'a'"
    v-bind="entry.internal ? { to: entry.product.url } : { href: entry.product.url }"
    class="bg-background text-text eldra-focus group absolute right-5 bottom-5 block rounded-[10px] px-[18px] pt-3 pb-[13px] leading-[1.2]"
  >
    <span
      class="block text-[0.9375rem] font-medium decoration-2 underline-offset-4 group-hover:underline"
      >{{ entry.product.title }}</span
    >
    <Price
      :amount="entry.product.price.amount"
      :compare-at="entry.product.price.compareAt"
      :list-price="entry.product.price.listPrice"
      :from="entry.product.price.from"
      :currency="entry.currency"
      :announce="false"
      :live-id="entry.product.liveId"
      :classes="{
        current: [
          'text-price leading-[1.2] text-[1.75rem]',
          entry.product.price.compareAt ? 'text-accent' : 'text-text',
        ].join(' '),
        compareAt: 'sr-only',
      }"
    />
  </component>
</template>
