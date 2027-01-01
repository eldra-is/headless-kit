<script setup lang="ts">
/** A picture over two columns and, in the third, words at the foot of a panel. */
const PICTURE_BOX =
  'aspect-3/2 @mid:col-span-2 @mid:aspect-auto @mid:min-h-[400px] @big:min-h-[480px]';
</script>

<template>
  <div class="@mid:grid-cols-3 grid grid-cols-1 gap-2">
    <slot name="picture" :box="PICTURE_BOX" sizes="(min-width: 43.8125rem) 66vw, 100vw" />
    <div
      class="bg-surface @mid:min-h-[400px] @mid:p-6 @big:min-h-[480px] @big:p-10 flex flex-col justify-end rounded-md px-5 py-6"
    >
      <slot />
    </div>
  </div>
</template>
