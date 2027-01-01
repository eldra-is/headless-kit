<script setup lang="ts">
/** The large story over a list: a wide picture with the words beside it, or an upright one. */
import StoryLink from '../../../app/components/news/StoryLink.vue';
import StoryMeta from '../../../app/components/news/StoryMeta.vue';
import StoryPicture from '../../../app/components/news/StoryPicture.vue';
import type { Story } from '../../../app/news/story';

defineProps<{ story: Story; upright: boolean }>();
</script>

<template>
  <article
    class="first-story relative grid grid-cols-1"
    :class="
      upright
        ? 'mid:grid-cols-2 mid:items-center mid:gap-x-10 broad:gap-x-18 gap-6'
        : 'mid:mb-18 mid:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] mid:items-center mid:gap-x-12 mid:gap-y-6 mb-11 gap-4'
    "
  >
    <StoryPicture
      :image="story.image!"
      priority
      :class="upright ? 'aspect-4/5' : 'aspect-3/2'"
      :sizes="upright ? '(min-width: 801px) 564px, 100vw' : '(min-width: 801px) 768px, 100vw'"
    />
    <div>
      <StoryMeta v-if="!upright" :story="story" :section="false" />
      <h2 :class="upright ? 'type-beside' : 'type-large mt-1.5'">
        <StoryLink :to="story.path">{{ story.headline }}</StoryLink>
      </h2>
      <p
        v-if="story.standfirst"
        :class="upright ? 'text-stand mid:mt-4.5 mt-3' : 'mid:mt-4 mid:text-[1.1875rem] mt-2.5'"
      >
        {{ story.standfirst }}
      </p>
    </div>
  </article>
</template>
