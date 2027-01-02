<script setup lang="ts">
/** Product tiles in columns, as on the search page and the wishlist. */
import type { ProductCardEntry } from '../storefront/toProductCard';
import ProductTile from './ProductTile.vue';
import { useQuickAdd } from '../composables/useQuickAdd';

withDefaults(
  defineProps<{
    entries: ProductCardEntry[];
    label: string;
    headingLevel?: 2 | 3;
    columns?: 3 | 4;
  }>(),
  { headingLevel: 2, columns: 4 }
);
defineSlots<{ over?(props: { entry: ProductCardEntry; index: number }): unknown }>();
const quickAdd = useQuickAdd();
</script>

<template>
  <ul
    :aria-label="label"
    :class="[
      'product-grid tiny:grid-cols-1 mid:grid-cols-3 mid:gap-y-11 grid grid-cols-2 gap-x-2 gap-y-7',
      columns === 4 ? 'wide:grid-cols-4' : 'roomy:grid-cols-4',
    ]"
  >
    <li v-for="(entry, index) in entries" :key="entry.item.handle" class="relative">
      <ProductTile
        :entry="entry"
        :heading-level="headingLevel"
        @quick-add="quickAdd.add(entry.item)"
      />
      <slot name="over" :entry="entry" :index="index" />
    </li>
  </ul>
</template>
