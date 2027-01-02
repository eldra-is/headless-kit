<script setup lang="ts">
/** The heading of a part of a page, with the way to the rest of it at the end of the line. */
import MoreLink from './MoreLink.vue';

defineProps<{ id: string; heading: string; moreLabel?: string; moreHref?: string | null }>();
</script>

<template>
  <div
    class="section-bar mid:mb-8 mb-5.5 flex flex-wrap items-center justify-between gap-x-6 gap-y-1"
  >
    <h2 :id="id" class="type-section">{{ heading }}</h2>
    <MoreLink v-if="moreHref && moreLabel" :href="moreHref">{{ moreLabel }}</MoreLink>
  </div>
</template>
