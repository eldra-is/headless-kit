<script setup lang="ts">
/** Stories under the day they were published. */
import { computed } from 'vue';
import StoryRow from '../../../app/components/news/StoryRow.vue';
import { useNewsDate } from '../../../app/composables/useNewsDate';
import { useUiId } from '../../../app/composables/useUiId';
import type { Story } from '../../../app/news/story';

const props = defineProps<{ stories: readonly Story[] }>();
const { weekday } = useNewsDate();
const uid = useUiId();

const days = computed(() => {
  const found = new Map<string, { label: string; stories: Story[] }>();
  for (const story of props.stories) {
    const { key, label } = weekday(story.publishedAt ?? '');
    const day = found.get(key) ?? { label, stories: [] };
    day.stories.push(story);
    found.set(key, day);
  }
  return [...found].map(([key, day]) => ({ key, ...day }));
});
</script>

<template>
  <section
    v-for="day in days"
    :key="day.key"
    :aria-labelledby="day.label ? `day-${uid}-${day.key}` : undefined"
    class="mid:not-first:mt-18 not-first:mt-13"
  >
    <h2 v-if="day.label" :id="`day-${uid}-${day.key}`" class="type-tile pb-2">{{ day.label }}</h2>
    <ul>
      <StoryRow
        v-for="story in day.stories"
        :key="story.id"
        :story="story"
        :level="day.label ? 'h3' : 'h2'"
        when="time"
        data-story
      />
    </ul>
  </section>
</template>
