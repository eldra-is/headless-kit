<script setup lang="ts">
import type { Component } from 'vue';
import TagPrice from '../../../app/components/TagPrice.vue';
import type { ProductCardEntry } from '../../../app/storefront/toProductCard';

defineProps<{ entry: ProductCardEntry; linkAs: Component }>();
</script>

<template>
  <component
    :is="entry.internal ? linkAs : 'a'"
    v-bind="entry.internal ? { to: entry.product.url } : { href: entry.product.url }"
    class="price-tag bg-background text-text eldra-focus group absolute right-5 bottom-5 block rounded-[10px] px-[18px] pt-3 pb-[13px] leading-[1.2]"
  >
    <span
      class="block text-[0.9375rem] font-medium decoration-2 underline-offset-4 group-hover:underline"
      >{{ entry.product.title }}</span
    >
    <TagPrice
      :entry="entry"
      :current="`text-price leading-[1.2] text-[1.75rem] ${
        entry.product.price.compareAt ? 'text-accent' : 'text-text'
      }`"
    />
  </component>
</template>
