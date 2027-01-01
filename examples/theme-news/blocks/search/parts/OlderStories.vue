<script setup lang="ts">
/** Pages the platform found by their title, older than the articles this page knows: the title is all there is. */
import StoryLink from '../../../app/components/news/StoryLink.vue';
import MarkedText from '../../../app/components/news/MarkedText.vue';

defineProps<{ pages: ReadonlyArray<{ title: string; path: string }>; query: string }>();
</script>

<template>
  <ul class="border-border border-t">
    <li
      v-for="page in pages"
      :key="page.path"
      class="border-border mid:py-6 relative py-5 not-first:border-t"
    >
      <h2 class="type-row max-w-[19em]">
        <StoryLink :to="page.path"><MarkedText :text="page.title" :query="query" /></StoryLink>
      </h2>
    </li>
  </ul>
</template>
