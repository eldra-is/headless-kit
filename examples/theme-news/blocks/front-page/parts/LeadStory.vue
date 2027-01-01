<script setup lang="ts">
/** The first story of the front page: a very large picture, or a pale panel with very large words. */
import StoryLink from '../../../app/components/news/StoryLink.vue';
import StoryMeta from '../../../app/components/news/StoryMeta.vue';
import StoryPicture from '../../../app/components/news/StoryPicture.vue';
import type { Story } from '../../../app/news/story';

defineProps<{ story: Story }>();
</script>

<template>
  <article v-if="story.image" class="lead-story relative">
    <StoryPicture
      :image="story.image"
      priority
      sizes="(min-width: 1280px) 1200px, 100vw"
      class="mid:mx-0 mid:aspect-auto mid:h-140 mid:rounded-lg -mx-5 aspect-6/5 rounded-none"
    />
    <div
      class="lead-words mid:mt-7 mid:grid-cols-[minmax(0,7fr)_minmax(0,4fr)] mid:items-start mid:gap-x-22 mt-5 grid grid-cols-1 gap-3.5"
    >
      <h2 class="type-title">
        <StoryLink :to="story.path">{{ story.headline }}</StoryLink>
      </h2>
      <div class="mid:pt-2.25">
        <StoryMeta :story="story" />
        <p v-if="story.standfirst" class="mid:text-[1.1875rem] mt-2 text-lg">
          {{ story.standfirst }}
        </p>
      </div>
    </div>
  </article>
  <article
    v-else
    class="lead-panel bg-surface mid:min-h-130 mid:p-14 relative flex min-h-100 flex-col justify-end rounded-lg px-6 py-7"
  >
    <StoryMeta :story="story" class="text-[1.0625rem]!" />
    <h2 class="type-opener mt-2 max-w-[10em]">
      <StoryLink :to="story.path">{{ story.headline }}</StoryLink>
    </h2>
    <p v-if="story.standfirst" class="text-stand mid:mt-5 mt-3 max-w-[28em]">
      {{ story.standfirst }}
    </p>
  </article>
</template>
