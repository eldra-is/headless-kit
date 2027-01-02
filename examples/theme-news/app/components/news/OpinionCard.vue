<script setup lang="ts">
/** An opinion piece: words only, and who wrote them. */
import { useNewsDate } from '../../composables/useNewsDate';
import type { Story } from '../../news/story';
import StoryLink from './StoryLink.vue';

defineProps<{ story: Story; level: 'h2' | 'h3'; dark?: boolean }>();
const { day } = useNewsDate();
</script>

<template>
  <article
    class="opinion-card mid:gap-12 mid:p-11 relative flex flex-col justify-between gap-8 rounded-lg px-6 py-7"
    :class="dark ? 'bg-primary text-primary-contrast' : 'bg-surface'"
  >
    <div>
      <component :is="level" class="type-view max-w-[11em]">
        <StoryLink :to="story.path">{{ story.headline }}</StoryLink>
      </component>
      <p v-if="story.standfirst" class="mid:mt-4 mid:text-[1.1875rem] mt-3 max-w-[26em]">
        {{ story.standfirst }}
      </p>
    </div>
    <p v-if="story.author || story.publishedAt" class="flex flex-wrap gap-x-3">
      <span v-if="story.author" class="font-semibold">{{ story.author }}</span>
      <time v-if="story.publishedAt" :datetime="story.publishedAt">{{
        day(story.publishedAt)
      }}</time>
    </p>
  </article>
</template>
