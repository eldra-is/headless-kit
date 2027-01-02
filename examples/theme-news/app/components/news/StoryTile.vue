<script setup lang="ts">
/** A story in a row of two or three: its picture over the headline, or a pale panel with no picture. */
import type { Story } from '../../news/story';
import StoryLink from './StoryLink.vue';
import StoryMeta from './StoryMeta.vue';
import StoryPicture from './StoryPicture.vue';

withDefaults(
  defineProps<{
    story: Story;
    level?: 'h2' | 'h3';
    section?: boolean;
    /** Two in a row: a wider picture, a larger headline and the standfirst. */
    large?: boolean;
    /** A line around it in place of the pale ground, when it has no picture. */
    outlined?: boolean;
  }>(),
  { level: 'h2', section: true, large: false, outlined: false }
);
</script>

<template>
  <article
    class="story-tile relative"
    :class="[
      story.image && 'picture-tile',
      large && 'large-tile',
      !story.image && 'flex flex-col rounded-lg',
      !story.image && (outlined ? 'border-border mid:p-10 border px-6 py-7' : 'bg-surface p-8'),
      !story.image && !outlined && 'mid:min-h-60 justify-end',
    ]"
  >
    <StoryPicture
      v-if="story.image"
      :image="story.image"
      class="mid:mb-4.5 mb-3.5"
      :class="large ? 'aspect-16/10' : 'aspect-3/2'"
      :sizes="large ? '(min-width: 801px) 588px, 100vw' : '(min-width: 801px) 384px, 100vw'"
    />
    <StoryMeta :story="story" :section="section" />
    <component :is="level" class="mt-1.25" :class="large ? 'type-double' : 'type-tile'">
      <StoryLink :to="story.path">{{ story.headline }}</StoryLink>
    </component>
    <p v-if="large && story.standfirst" class="mt-2.5 max-w-[30em]">{{ story.standfirst }}</p>
  </article>
</template>
