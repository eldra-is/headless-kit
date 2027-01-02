<script setup lang="ts">
/** Products in columns: a category, a search, the wishlist. */
import type { ProductCardEntry } from '../storefront/toProductCard';
import ProductTile from './ProductTile.vue';

withDefaults(
  defineProps<{
    entries: ProductCardEntry[];
    label: string;
    options?: readonly string[];
    compare?: boolean;
    headingLevel?: 2 | 3;
    columns?: 3 | 4;
  }>(),
  { options: () => [], compare: false, headingLevel: 2, columns: 4 }
);
</script>

<template>
  <ul
    :aria-label="label"
    :class="[
      'product-grid mid:grid-cols-3 mid:gap-x-4 mid:gap-y-10 tiny:grid-cols-1 grid grid-cols-2 gap-x-3 gap-y-8 [--photo:176px]',
      columns === 4 ? 'wide:grid-cols-4' : 'roomy:grid-cols-4',
    ]"
  >
    <li v-for="entry in entries" :key="entry.item.handle">
      <ProductTile
        :entry="entry"
        :options="options"
        :compare="compare"
        :heading-level="headingLevel"
      />
    </li>
  </ul>
</template>
