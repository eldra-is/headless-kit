<script setup lang="ts">
import TagPrice from '../../../app/components/TagPrice.vue';
import type { ProductCardEntry } from '../../../app/storefront/toProductCard';

defineProps<{ entry: ProductCardEntry; card?: boolean }>();
</script>

<template>
  <TagPrice
    :entry="entry"
    :current="`text-price leading-[1.2] whitespace-nowrap block ${
      card ? 'text-xl mid:text-2xl' : 'text-[1.0625rem] mid:text-xl'
    }`"
  />
</template>
