<script setup lang="ts">
/** The line over a headline: the section of a story, and when it was published. */
import { computed } from 'vue';
import { useSectionName } from '../../composables/useNews';
import { useNewsDate } from '../../composables/useNewsDate';
import type { Story } from '../../news/story';

const props = withDefaults(
  defineProps<{
    story: Story;
    section?: boolean;
    /** The day, the time of day, or the time only for a story from today. */
    when?: 'day' | 'time' | 'recent';
  }>(),
  { section: true, when: 'day' }
);

const sectionName = useSectionName();
const date = useNewsDate();
const name = computed(() => (props.section ? sectionName(props.story.section) : ''));
const published = computed(() =>
  props.story.publishedAt === null ? '' : date[props.when](props.story.publishedAt)
);
</script>

<template>
  <p v-if="name || published" class="text-muted text-meta flex flex-wrap gap-x-3">
    <span v-if="name" class="text-accent font-semibold">{{ name }}</span>
    <time v-if="published" :datetime="story.publishedAt!">{{ published }}</time>
  </p>
</template>
