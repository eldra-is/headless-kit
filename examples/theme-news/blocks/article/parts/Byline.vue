<script setup lang="ts">
/** Who wrote an article, and when it was published. */
import { useNewsDate } from '../../../app/composables/useNewsDate';

defineProps<{ name?: string; at: string | null; dayOnly?: boolean }>();
const date = useNewsDate();
</script>

<template>
  <p v-if="name || at" class="text-muted flex flex-wrap gap-x-3">
    <span v-if="name" class="text-text font-semibold">{{ name }}</span>
    <time v-if="at" :datetime="at">{{ dayOnly ? date.day(at) : date.dayAndTime(at) }}</time>
  </p>
</template>
