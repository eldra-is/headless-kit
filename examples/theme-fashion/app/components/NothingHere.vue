<script setup lang="ts">
/** What a page says when it has nothing to show, and the way on from there. */
defineProps<{ text?: string }>();
</script>

<template>
  <div class="grid grid-cols-[minmax(0,1fr)] justify-items-start gap-6">
    <p v-if="text" class="max-w-136 text-xl leading-[1.4]">{{ text }}</p>
    <div class="max-mid:w-full max-mid:*:flex-1 flex flex-wrap gap-2 *:max-w-full"><slot /></div>
  </div>
</template>
