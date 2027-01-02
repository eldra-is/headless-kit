<script setup lang="ts">
/** A story in a long list: the headline, and a small picture at its end. */
import { useSlots } from 'vue';
import type { Story } from '../../news/story';
import StoryLink from './StoryLink.vue';
import StoryMeta from './StoryMeta.vue';
import StoryPicture from './StoryPicture.vue';

withDefaults(defineProps<{ story: Story; level: 'h2' | 'h3'; when?: 'day' | 'time' }>(), {
  when: 'day',
});
const slots = useSlots();
</script>

<template>
  <li
    class="story-row border-border mid:items-center mid:gap-x-10 mid:py-6 relative grid items-start gap-4 py-5 not-first:border-t"
    :class="
      story.image
        ? 'mid:grid-cols-[minmax(0,1fr)_210px] grid-cols-[minmax(0,1fr)_112px]'
        : 'grid-cols-1'
    "
  >
    <div>
      <StoryMeta :story="story" :when="when" />
      <component :is="level" class="type-row mt-1 max-w-[19em]">
        <StoryLink :to="story.path"
          ><slot v-if="slots.default" /><template v-else>{{ story.headline }}</template></StoryLink
        >
      </component>
    </div>
    <StoryPicture
      v-if="story.image"
      :image="story.image"
      class="mid:aspect-3/2 aspect-square"
      sizes="(min-width: 801px) 210px, 112px"
    />
  </li>
</template>
