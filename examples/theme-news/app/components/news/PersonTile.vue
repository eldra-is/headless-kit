<script setup lang="ts">
/** An interview: an upright picture and the headline, or a panel for it with no picture. */
import type { Story } from '../../news/story';
import StoryLink from './StoryLink.vue';
import StoryPicture from './StoryPicture.vue';

defineProps<{ story: Story; level: 'h2' | 'h3'; large?: boolean }>();
</script>

<template>
  <article
    class="person-tile relative"
    :class="
      !story.image &&
      'bg-surface-strong mid:min-h-80 mid:p-8 flex min-h-48 flex-col justify-end rounded-lg p-5'
    "
  >
    <StoryPicture
      v-if="story.image"
      :image="story.image"
      class="mid:mb-4.5 mb-3 aspect-3/4"
      :class="!large && 'mid:aspect-4/5 broad:aspect-2/3'"
      :sizes="large ? '(min-width: 801px) 384px, 50vw' : '(min-width: 1101px) 282px, 50vw'"
    />
    <component
      :is="level"
      :class="
        large ? 'mid:text-[1.875rem] mid:leading-[1.12] text-xl leading-[1.16]' : 'type-person'
      "
    >
      <StoryLink :to="story.path">{{ story.headline }}</StoryLink>
    </component>
  </article>
</template>
