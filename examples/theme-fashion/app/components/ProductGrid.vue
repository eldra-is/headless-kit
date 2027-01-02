<script setup lang="ts">
/** Products in columns with the seam of a picture between them: a category, a search, the wishlist. */
import { computed } from 'vue';
import type { ProductCardEntry } from '../storefront/toProductCard';
import { wideInGrid } from '../utils/wideTiles';
import ProductTile from './ProductTile.vue';

const props = withDefaults(
  defineProps<{
    entries: ProductCardEntry[];
    label: string;
    headingLevel?: 2 | 3;
    /** Wide photos take two columns. */
    wide?: boolean;
    /** Every product is here, so the last line can be filled. */
    complete?: boolean;
  }>(),
  { headingLevel: 2, wide: false, complete: true }
);
const slots = defineSlots<{ tile?: () => unknown }>();

const placed = computed(() =>
  props.wide
    ? wideInGrid(
        props.entries.map(({ item }) => item),
        { complete: props.complete, tile: slots.tile !== undefined }
      )
    : { wide: props.entries.map(() => false), tile: 0 }
);
</script>

<template>
  <div class="@container mx-[var(--edge)]">
    <ul :aria-label="label" class="product-grid">
      <li
        v-for="(entry, index) in entries"
        :key="entry.item.handle"
        :class="placed.wide[index] && 'two'"
      >
        <ProductTile
          :entry="entry"
          :place="index"
          :heading-level="headingLevel"
          :compact="!placed.wide[index]"
        />
      </li>
      <li
        v-if="placed.tile > 0"
        class="tile"
        :class="[undefined, undefined, 'two', 'three'][placed.tile]"
      >
        <slot name="tile" />
      </li>
    </ul>
  </div>
</template>

<style>
.product-grid {
  --tile-gut: var(--under-small);
  --photo: calc((100cqw - var(--seam)) / 2 * 1.42);
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-auto-flow: dense;
  gap: 2rem var(--seam);
}
.product-grid > :is(.two, .tile) {
  --photo: 100cqw;
  grid-column: span 2;
}
@media (width <= 340px) {
  .product-grid {
    --photo: 100cqw;
    grid-template-columns: minmax(0, 1fr);
  }
  .product-grid > :is(.two, .tile) {
    grid-column: auto;
  }
}
@media (width > 800px) {
  .product-grid {
    row-gap: 2.75rem;
  }
}
@media (width > 1000px) {
  .product-grid,
  .product-grid > :is(.two, .tile) {
    --photo: calc((100cqw - 3 * var(--seam)) / 4 * 1.42);
  }
  .product-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  .product-grid > .tile:not(.two) {
    grid-column: auto;
  }
  .product-grid > .tile.three {
    grid-column: span 3;
  }
}
</style>
